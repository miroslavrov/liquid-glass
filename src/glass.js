import { DomLayer } from './render/domlayer.js';
import { GLRenderer } from './render/gl.js';
import { Backdrop } from './render/backdrop.js';
import { schedule } from './core/scheduler.js';
import { resolveMaterial, BLEND_MODES, ENGINE, toRGBA } from './core/presets.js';
import { sdfCorner, resolveRadius, squirclePath } from './core/shape.js';

// tone curves are given at evenly spaced inputs (5 or 9 points); the shader takes 9
const lut9 = (a) => Array.from({ length: 9 }, (_, i) => {
  const x = (i / 8) * (a.length - 1), j = Math.min(Math.floor(x), a.length - 2);
  return a[j] + (a[j + 1] - a[j]) * (x - j);
});

// Backdrop blur sigma (pt) for measured materials: grows with the shape's shorter side.
function measuredBlur(p, size) {
  const [lo, start, slope, hi] = p.measured.blurLaw;
  return Math.min(hi, Math.max(lo, lo + (size - start) * slope));
}

let renderer = null;
let rendererFailed = false;
function getRenderer() {
  if (!renderer && !rendererFailed) {
    try {
      renderer = new GLRenderer();
    } catch (e) {
      rendererFailed = true;
      console.warn(e);
    }
  }
  return renderer;
}

const instances = new Set();
const backdrops = new Map();
let defaultBackdropTarget = null;
let globalDirty = true;
let running = false;

function backdropFor(target) {
  if (!target) return null;
  let b = backdrops.get(target);
  if (!b) {
    b = new Backdrop(target, invalidateAll);
    backdrops.set(target, b);
  }
  return b;
}

// `content`: element whose subtree (text, boxes, images) lies over the backdrop and should be refracted too.
export function setBackdrop(target, { content } = {}) {
  defaultBackdropTarget = typeof target === 'string' ? document.querySelector(target) : target;
  const b = backdropFor(defaultBackdropTarget);
  const el = typeof content === 'string' ? document.querySelector(content) : content;
  if (b && (b.content?.el || null) !== (el || null)) {
    b.content?.destroy();
    b.content = el ? new DomLayer(el, invalidateAll) : null;
  }
  invalidateAll();
}

export function refreshBackdrop(target = defaultBackdropTarget) {
  backdrops.get(target)?.sync();
  invalidateAll();
}

export function invalidateAll() {
  globalDirty = true;
  ensureLoop();
}

function ensureLoop() {
  if (running) return;
  running = true;
  schedule(tick);
}

function tick(dt, now) {
  let keepAlive = false;
  const r = getRenderer();
  if (r) r.frame++;
  const dirty = globalDirty;
  const todo = new Set();
  globalDirty = false;
  for (const g of instances) {
    if (g._animators.size) {
      for (const fn of [...g._animators]) if (fn(dt, now) === false) g._animators.delete(fn);
      g._dirty = true;
      keepAlive = true;
    }
    const dyn = g._backdrop()?.dynamic;
    if (dyn) keepAlive = true;
    if (dirty || g._dirty || dyn) todo.add(g);
  }
  // glass that overlaps a redrawn one is redrawn too: the upper one refracts the lower one
  if (todo.size && todo.size < instances.size) {
    const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
    for (let grew = true; grew; ) {
      grew = false;
      for (const g of instances) {
        if (todo.has(g) || !g._scr) continue;
        for (const h of todo) if (h._scr && hit(g._scr, h._scr)) { todo.add(g); grew = true; break; }
      }
    }
  }
  for (const g of todo) g._render();
  r?.flush();
  if (!keepAlive && !globalDirty) {
    running = false;
    return false;
  }
  return true;
}

let listening = false;
function listen() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  addEventListener('scroll', invalidateAll, { passive: true, capture: true });
  addEventListener('resize', invalidateAll, { passive: true });
  matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', invalidateAll);
}

// fractional layout box: offsetWidth rounds (127.67 -> 128), and the canvas maps css px by rect / layout size
const layoutSize = new WeakMap();
const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((es) => {
  for (const e of es) { const b = e.borderBoxSize?.[0]; if (b) layoutSize.set(e.target, [b.inlineSize, b.blockSize]); }
  invalidateAll();
}) : null;
function boxSize(el) {
  const w = el.offsetWidth, h = el.offsetHeight, s = layoutSize.get(el);
  return s && Math.abs(s[0] - w) < 1 && Math.abs(s[1] - h) < 1 ? s : [w, h];
}

export class Glass {
  constructor(el, options = {}) {
    if (typeof el === 'string') el = document.querySelector(el);
    this.el = el;
    this.options = { variant: 'regular', radius: 'capsule', smoothing: 0.6, scheme: 'light', ...options };
    this.deform = { sx: 1, sy: 1, x: 0, y: 0, scale: 1 };
    this.group = null;
    this.touch = { x: 0, y: 0, a: 0 };
    this._animators = new Set();
    this._dirty = true;

    const cs = getComputedStyle(el);
    if (cs.position === 'static') el.style.position = 'relative';
    el.style.isolation = 'isolate';
    el.classList.add('lg-glass');

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'lg-canvas';
    Object.assign(this.canvas.style, { position: 'absolute', pointerEvents: 'none', zIndex: '-1', left: '0', top: '0' });
    this.canvas.setAttribute('aria-hidden', 'true');
    el.prepend(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    // Drop shadow as a compositor-only CSS layer so the WebGL canvas only covers the glass.
    this.shadow = document.createElement('div');
    this.shadow.className = 'lg-shadow';
    Object.assign(this.shadow.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '-1' });
    this.shadow.setAttribute('aria-hidden', 'true');
    el.prepend(this.shadow);

    instances.add(this);
    resizeObserver?.observe(el);
    listen();
    invalidateAll();
  }

  get params() {
    const o = this.options;
    const dark = o.scheme === 'dark' || (o.scheme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    return resolveMaterial(o.variant, dark ? 'dark' : 'light', o);
  }

  set(options) {
    Object.assign(this.options, options);
    this.invalidate();
    return this;
  }

  // Interactive glow at a client-space point; a = 0..1.
  setTouch(x, y, a, r = 0) {
    Object.assign(this.touch, { x, y, a, r });
    this.invalidate();
  }

  setDeform(d) {
    Object.assign(this.deform, d);
    this.invalidate();
  }

  animate(fn) {
    this._animators.add(fn);
    ensureLoop();
    return () => this._animators.delete(fn);
  }

  invalidate() {
    if (this.group) this.group.invalidate();
    this._dirty = true;
    ensureLoop();
  }

  // Current deformed shape in screen css px.
  _shape(rect = this.el.getBoundingClientRect()) {
    const [lw, lh] = boxSize(this.el);
    const d = this.deform;
    const k = rect.width / lw;
    const ky = rect.height / lh;
    const sw = lw * k * d.sx * d.scale;
    const shh = lh * ky * d.sy * d.scale;
    // a capsule stays a capsule when stretched unevenly (iOS held knobs/segments)
    const radius = this.options.radius === 'capsule' ? Math.min(sw, shh) / 2 : resolveRadius(this.options.radius, lw, lh) * Math.min(k * d.sx, ky * d.sy) * d.scale;
    const c = sdfCorner(radius, this.options.smoothing, sw, shh);
    return { cx: rect.left + rect.width / 2 + d.x * k, cy: rect.top + rect.height / 2 + d.y * ky, hw: sw / 2, hh: shh / 2, extent: c.extent, n: c.n, k };
  }

  destroy() {
    this.group?.remove(this);
    instances.delete(this);
    resizeObserver?.unobserve(this.el);
    this.canvas.remove();
    this.shadow.remove();
    this.el.classList.remove('lg-glass');
  }

  _backdrop() {
    const t = this.options.backdrop || defaultBackdropTarget;
    return backdropFor(typeof t === 'string' ? document.querySelector(t) : t);
  }

  // CSS-only path when there is no WebGL2 or no known backdrop.
  _fallback(p, lw, lh) {
    const el = this.el;
    const r = resolveRadius(this.options.radius, lw, lh);
    const dark = p.scheme === 'dark';
    el.style.backdropFilter = el.style.webkitBackdropFilter = `blur(${Math.max(p.frost * ENGINE.frostToSigma, 2)}px) saturate(${Math.max(p.saturation, 1.4)})`;
    el.style.background = dark ? 'rgba(26,26,26,0.55)' : 'rgba(255,255,255,0.45)';
    el.style.boxShadow = `inset 0 1px 0.5px rgba(255,255,255,${0.2 + p.light.intensity / 150}), inset 0 -1px 0.5px rgba(255,255,255,${0.1 + p.light.intensity / 300}), 0 0 0 0.5px rgba(0,0,0,0.1), 0 ${p.shadow[3]}px ${p.shadow[1] / 2}px rgba(0,0,0,${p.shadow[0]})`;
    el.style.clipPath = '';
    el.style.borderRadius = `${r}px`;
    this.canvas.style.display = 'none';
    this.shadow.style.display = 'none';
  }

  _render() {
    this._dirty = false;
    const el = this.el;
    if (!el.isConnected) return;
    const p = this.params;
    const [lw, lh] = boxSize(el);
    if (!lw || !lh) return;
    const rect = el.getBoundingClientRect();
    if (rect.bottom < -200 || rect.top > innerHeight + 200 || rect.right < -200 || rect.left > innerWidth + 200) return;

    const bd = this._backdrop();
    const gl = getRenderer();
    if (!gl || !bd || !bd.ready) {
      if (!gl || !bd) this._fallback(p, lw, lh);
      return;
    }
    this.canvas.style.display = '';

    const k = rect.width / lw;
    const ky = rect.height / lh;
    const dpr = Math.min(devicePixelRatio || 1, this.options.maxDpr || 3);
    const d = this.deform;
    // the iOS 27 path draws its own shadow in the glass pass
    const shadow = (!this.options.apple?.shadowOpacity && p.shadow) || [0, 0, 0, 0];
    // Canvas only needs to cover the deformed shape plus the 1-2px outer rim.
    const needX = Math.max(0, (lw * (d.sx * d.scale - 1)) / 2) + Math.abs(d.x);
    const needY = Math.max(0, (lh * (d.sy * d.scale - 1)) / 2) + Math.abs(d.y);
    const nbs = this.group ? this.group.neighbors(this, this._shape(rect)) : [];
    const mergeK = nbs.length ? 1 : 0;
    const ap = this.options.apple;
    const apShadow = ap?.shadowOpacity ? 2 * (ap.shadowRadius ?? 24) + Math.hypot(...(ap.shadowOffset ?? [0, 0])) : 0;
    const pad = Math.ceil((Math.max(needX, needY, apShadow) + 4 + Math.max(0, ...nbs.map((s) => s.gap / 2 / k + 4))) / 8) * 8;
    const radiusPx = resolveRadius(this.options.radius, lw, lh);
    const se = this.options.superellipse;
    // a superellipse corner spans ~(2/n)^0.78 of the half side (n 2 = ellipse, n 8.48 ~ the 34 pt menu corner)
    const sh = `${shadow[2]}px ${shadow[3]}px ${shadow[1]}px rgba(0,0,0,${shadow[0] * (this.options.opacity ?? 1)})|${se ? `${(50 * (2 / se) ** 0.78).toFixed(2)}%` : `${radiusPx}px`}|translate(${d.x}px,${d.y}px) scale(${d.sx * d.scale},${d.sy * d.scale})`;
    if (this._sh !== sh) {
      this._sh = sh;
      const [bs, br, tf] = sh.split('|');
      Object.assign(this.shadow.style, { display: '', boxShadow: bs, borderRadius: br, transform: tf });
    }

    const cssW = lw + pad * 2;
    const cssH = lh + pad * 2;
    const pxW = Math.ceil(cssW * k * dpr);
    const pxH = Math.ceil(cssH * ky * dpr);
    const cv = this.canvas;
    if (cv.width !== pxW || cv.height !== pxH) {
      cv.width = pxW;
      cv.height = pxH;
    }
    const box = `${-pad - el.clientLeft}|${-pad - el.clientTop}|${cssW}|${cssH}`;
    if (this._box !== box) {
      this._box = box;
      Object.assign(cv.style, { left: `${-pad - el.clientLeft}px`, top: `${-pad - el.clientTop}px`, width: `${cssW}px`, height: `${cssH}px` });
    }

    // Everything below is in screen css px.
    const origin = [rect.left - pad * k, rect.top - pad * ky];
    const csize = [cssW * k, cssH * ky];
    const sw = lw * k * d.sx * d.scale;
    const shh = lh * ky * d.sy * d.scale;
    const center = [rect.left + rect.width / 2 + d.x * k - origin[0], rect.top + rect.height / 2 + d.y * ky - origin[1]];
    // a capsule stays a capsule when stretched unevenly (iOS held knobs/segments)
    const radius = this.options.radius === 'capsule' ? Math.min(sw, shh) / 2 : resolveRadius(this.options.radius, lw, lh) * Math.min(k * d.sx, ky * d.sy) * d.scale;
    const corner = sdfCorner(radius, this.options.smoothing, sw, shh);
    const minHalf = Math.min(sw, shh) / 2;
    const depth = p.depth * k;
    const bezel = Math.min(depth, minHalf);
    const refract = (p.refraction / 100) * ENGINE.refractionGain;
    const blur = (p.measured ? p.measured.blur ?? measuredBlur(p, Math.min(lw, lh)) : p.frost * p.frost * ENGINE.frostToSigma) * k;
    const a = ((p.light.angle - 90) * Math.PI) / 180;

    // iOS morph: the shape is a min of SDF elements given relative to the element centre (css px); the first one drives the optics
    const [el1, el2] = this.options.elements || [];
    if (el1) { center[0] += el1.dx * k; center[1] += el1.dy * ky; }
    const U = {
      uCanvasOrigin: origin,
      uCanvasSize: csize,
      uCenter: center,
      uHalf: el1 ? [el1.hw * k, el1.hh * ky] : [sw / 2, shh / 2],
      uExtent: corner.extent,
      uN: corner.n,
      uSE: this.options.superellipse || 0,
      uAp: this.options.apple ? appleUniforms(this.options.apple, Math.min(lw, lh) / 2) : new Array(84).fill(0),
      uSC: this.options.continuousCorner ? [this.options.continuousCorner.radius * k, ...(this.options.continuousCorner.flags || [0, 0]), 1] : [0, 0, 0, 0],
      uEl2a: el2 ? [(el2.dx - el1.dx) * k, (el2.dy - el1.dy) * k, el2.hw * k, el2.hh * k] : [0, 0, 0, 0],
      uEl2b: el2 ? [el2.radius * k, ...(el2.flags || [0, 0]), 1] : [0, 0, 0, 0],
      uDpr: dpr,
      uScale: k,
      uBezel: bezel,
      uThickness: depth,
      uProfile: 2.5 - p.splay / 100,
      uIor: p.ior,
      uRefract: refract,
      uDispersion: (p.dispersion / 100) * ENGINE.dispersionGain,
      uSaturation: p.saturation,
      uBrightness: p.brightness,
      uContrast: p.contrast,
      uLight: [Math.cos(a), Math.sin(a)],
      uLightIntensity: (p.light.intensity / 100) * ENGINE.lightGain,
      uRim: p.rimWidth * k,
      uGlare: p.glare,
      uShadow: [0, 0, 0, 0],
      uRimBurn: [p.rim.outline, p.rim.side, p.rim.spread, p.rim.offset],
      uStroke: p.stroke ? toRGBA(p.stroke[0]) : [0, 0, 0, 0],
      uStrokeW: p.stroke ? p.stroke[1] : 0,
      uOpacity: this.options.opacity ?? 1,
      uFade: this.options.fade ? [...this.options.fade, 1] : [0, 0, 0],
      uLift: ((this.options.lift ?? 0) / 255) * this.touch.a,
      uWash: (this.options.wash ?? 0) * this.touch.a,
      // Press glow: LittleGlow sigma / radius and peak fitted on navbar-held-d0/d1 (research NOTES, calibrated).
      uGlow: this.options.apple && this.options.pressGlow !== false ? [this.touch.x - origin[0], this.touch.y - origin[1], (this.touch.r ?? 0) * (this.options.scheme === 'dark' ? 1.77 : 1.535), this.touch.a] : [0, 0, 0, 0],
      uGlowK: [0, this.options.glowCore ?? (this.options.scheme === 'dark' ? 0.376 : 0.357)],
      uTouch: [this.touch.x - origin[0], this.touch.y - origin[1], Math.max(Math.min(sw, shh) * 0.9, 36 * k), this.touch.a * (this.options.glow ?? 1)],
    };
    U.uNbK = mergeK;
    U.uNb = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    U.uNbC = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    nbs.forEach((s, i) => {
      U.uNb.splice(i * 4, 4, s.cx - origin[0] - center[0], s.cy - origin[1] - center[1], s.hw, s.hh);
      U.uNbC.splice(i * 4, 4, s.extent, s.n, 1, s.blend);
    });
    const ms = p.measured;
    if (ms) {
      const size = Math.min(lw, lh);
      const L = ms.lens;
      const t = Math.min(1, Math.max(0, (size - 60) / 60)); // probe flats: large curve reached by ~120 pt
      U.uLens = [Math.min(L.aMax, L.aK * size) * k * ms.gain, Math.min(L.bMax, L.b0 + L.bK * size) * k, L.pow ?? 3, 1];
      U.uLensZ = [L.zoom ?? 0, (L.dx ?? 0) * k, (L.dy ?? 0) * k];
      U.uLensB = L.bottom ?? 1;
      U.uRimBlur = [(L.edgeBlur?.[0] ?? 0) * k, L.edgeBlur?.[1] ?? 2];
      const tone = this.options.tone ?? ms.tone;
      const sm = lut9(tone.small), lg = lut9(tone.large);
      U.uLut = sm.map((v, i) => (v + (lg[i] - v) * t) / 255);
      U.uLutSat = this.options.toneSat ?? tone.sat + ((tone.satLarge ?? tone.sat) - tone.sat) * t;
      U.uDispersion = this.options.lensDispersion ?? 0;
    } else {
      U.uLens = [0, 1, 3, 0];
      U.uLensZ = [0, 0, 0];
      U.uLensB = 1;
      U.uRimBlur = [0, 2];
    }
    let shp = this.options.sharp;
    if (shp === undefined && ms?.sharp) {
      const [s0, a0, s1, a1] = ms.sharp.at;
      const f = Math.min(1, Math.max(0, (Math.min(lw, lh) - s0) / (s1 - s0)));
      const m = a0 + (a1 - a0) * f;
      if (m > 0) shp = [20, 2, ms.sharp.sigma, m, m];
    }
    U.uSharp = shp ? [shp[0] * k, shp[1], shp[3] ?? 0, shp[4] ?? 1] : [0, 0, 0, 0];
    const modes = [-1, -1, -1, -1];
    for (let i = 0; i < 4; i++) {
      const f = p.fills[i];
      U[`uF${i}`] = f && (!ms || p.tint) ? [...toRGBA(f[1]).slice(0, 3), f[2] * (p.fillStrength ?? ENGINE.fillStrength)] : [0, 0, 0, 0];
      if (f) modes[i] = BLEND_MODES.indexOf(f[0]);
    }
    U.uFM = modes;
    for (let i = 0; i < 3; i++) {
      const s = ms && !p.tint && !p.innerOver ? null : p.inner[i];
      U[`uS${i}`] = s ? [s.offset[0], s.offset[1], s.blur, s.spread] : [0, 0, 0, 0];
      U[`uSC${i}`] = s ? [...toRGBA(s.color).slice(0, 3), BLEND_MODES.indexOf(s.mode)] : [0, 0, 0, -1];
    }

    this._scr = [origin[0], origin[1], csize[0], csize[1]];
    gl.render({ backdrop: bd, blur: this.options.apple ? (this.options.apple.preBlur ?? 0) * k : blur, mips: !!this.options.apple, sharp: shp ? shp[2] * k : 0, isolate: !!this.options.isolate, scrim: this.options.scrim, group: this.group, overlay: this.options.overlay, out: { w: pxW, h: pxH }, ctx: this.ctx, uniforms: U, el: this.el });
  }

  // SVG path for the current shape, handy for clip-path on content layers.
  path() {
    const [lw, lh] = boxSize(this.el);
    return squirclePath(lw, lh, resolveRadius(this.options.radius, lw, lh), this.options.smoothing);
  }
}

// Like SwiftUI GlassEffectContainer: members closer than `spacing` blend into one liquid body.
export class GlassGroup {
  constructor({ spacing = 40 } = {}) {
    this.spacing = spacing;
    this.members = new Set();
  }

  add(...gs) {
    for (const g of gs) {
      g.group = this;
      this.members.add(g);
      // one stacking context for the whole group so no member's shadow lands on a neighbour's glass
      g.el.style.isolation = 'auto';
      g.shadow.style.zIndex = '-2';
      if (g.el.parentElement) g.el.parentElement.style.isolation = 'isolate';
    }
    this.invalidate();
    return this;
  }

  remove(g) {
    this.members.delete(g);
    if (g.group === this) g.group = null;
    g.el.style.isolation = 'isolate';
    g.shadow.style.zIndex = '-1';
    g.invalidate();
    this.invalidate();
  }

  invalidate() {
    for (const g of this.members) g._dirty = true;
    ensureLoop();
  }

  // Up to 3 nearest members within blending range of `me`.
  // Fitted to iOS 27 (tools/probe/merge_neck.py): the merged body's surface sits where both shapes are
  // 0.179·spacing + 0.14·gap away, so two shapes connect below gap ≈ spacing / 2 and bulge up to ≈ 1.6·spacing.
  neighbors(self, me) {
    const out = [];
    const S = this.spacing * me.k;
    const range = 1.65 * S;
    for (const g of this.members) {
      if (g === self || !g.el.isConnected || !g.el.offsetWidth) continue;
      const s = g._shape();
      const gx = Math.max(0, Math.abs(s.cx - me.cx) - s.hw - me.hw);
      const gy = Math.max(0, Math.abs(s.cy - me.cy) - s.hh - me.hh);
      s.gap = Math.hypot(gx, gy);
      s.blend = 4 * (0.179 * S + 0.14 * s.gap);
      if (s.gap < range) out.push(s);
    }
    return out.sort((a, b) => a.gap - b.gap).slice(0, 3);
  }
}

export function glass(el, options) {
  return new Glass(el, options);
}

export function autoInit(root = document) {
  const out = [];
  root.querySelectorAll('[data-glass]').forEach((el) => {
    if (el._glass) return;
    const ds = el.dataset;
    const opts = { variant: ds.glass || 'regular' };
    if (ds.glassRadius) opts.radius = isNaN(+ds.glassRadius) ? ds.glassRadius : +ds.glassRadius;
    if (ds.glassTint) opts.tint = ds.glassTint;
    if (ds.glassScheme) opts.scheme = ds.glassScheme;
    el._glass = new Glass(el, opts);
    out.push(el._glass);
  });
  return out;
}
Glass.all = instances;

// iOS 27 glass_background inputs (values read from the GPU in the simulator; see docs/RESEARCH.md)
// CASDFKeyFillHighlightEffect inputs (Tdkf buffer, vib/probe-k128-d*.txt): every glassEffect shape carries this layer
const KEY_FILL = [1, 0.1736, 0, 0.75, 8, 0.6157, 11.333, 1];
function appleUniforms(a, hh) {
  // key spread widens past 48 pt half-size: cos = cos 80deg * (2 - hh/48); diffuse twin at 0.65 x the angle (inject/tdkf0.log)
  const kf = (a.keyFill ?? KEY_FILL).slice();
  if (hh > 0 && !a.keyFill?.fixed) {
    kf[1] = 0.1736 * Math.min(Math.max(2 - hh / 48, 0), 1);
    kf[5] = Math.cos(0.65 * Math.acos(kf[1]));
  }
  const f = (v, n) => (v ?? []).concat(new Array(n).fill(0)).slice(0, n);
  return [
    a.innerAmount, 1 / a.innerHeight, a.outerAmount, 1 / a.outerHeight,
    ...f(a.refractionBand, 2), a.blurRadius, a.refractionOpacity,
    ...f(a.blurAlpha, 4), ...f(a.blurDist, 4),
    a.bleedBlur, a.bleedAmount, 1 / a.bleedHeight, a.bleedOpacity,
    ...f(a.bleedBand, 2), ...f(a.bleedDarken, 2),
    ...f(a.faceMatrix, 12), ...f(a.bleedMatrix, 12),
    a.rimBias ?? 0, a.rimExtension ?? 0, a.rimBiasCorrection ?? 0, a.maxLumaComplement ?? 0,
    a.rimAmount ?? 0, a.rimOffset ?? 0, a.ringWidth ?? 0, a.ringRadius ?? 1,
    a.ringOpacity ?? 0, f(a.shadowOffset, 2)[0], ...f(a.ringOffset, 2),
    ...f(a.rimDir, 2), a.rimHeight ?? 0, a.rimSpread ?? 0,
    (a.shadowOpacity ?? 0) * (a.shadowFaceOpacity ?? 0), 1 / (a.shadowRadius ?? 24), f(a.shadowOffset, 2)[1], a.faceOpacity ?? 1,
    ...f(a.blurFill, 4),
    a.texel ?? 8 / 3, a.ovalization ?? 0.5, a.clamp ?? 1, 1,
    ...f(kf, 8),
  ];
}
