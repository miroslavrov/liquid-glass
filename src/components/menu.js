import { Glass } from '../glass.js';
import { Spring } from '../core/spring.js';
import { GlassButton } from './controls.js';
import { DomLayer } from '../render/domlayer.js';
import { MEASURED } from '../core/presets.js';

// SCREEN=menu (out/menu/open.mp4, close.mp4; iOS 27 Menu from a .glass button, pt):
// rest button 23.3..152.3 x 161.7..213; open panel 20.7..271.7 x 160.3..370.7, corner ~34.
// Rows 42 pt from 10.7 pt top inset, icon centre +40.8, label +65.8, 17 pt; divider block 21.5 pt, line inset 24.6.
// Open starts ~0.23 s after touch-up: bottom edge overshoots +15.6 pt at ~0.08 s, right edge +5.3 pt at ~0.15 s.
// Close starts on touch-down outside: the bottom bulges +23 pt in ~0.06 s, then both edges fall back in ~0.2 s.
const CSS = `
/* ink measured on reference/shots/menu-open-d{0,1}.png: label rgb(5,8,10) / rgb(246,250,252), destructive rgb(243,40,52) / rgb(255,156,171) */
.lg-menu{position:absolute;z-index:10;isolation:isolate;box-sizing:border-box;font:400 17px/1 -apple-system,system-ui,sans-serif;color:rgb(5,8,10);touch-action:none;user-select:none}
.lg-menu-clip{position:absolute;inset:0;overflow:hidden}
.lg-menu-in{position:absolute;left:0;top:0;padding:10.03px 0 9.8px}
.lg-menu-item{position:relative;display:flex;align-items:center;height:42px;cursor:pointer}
.lg-menu-ic{position:absolute;left:39.8px;top:50%;display:flex;transform:translate(-50%,-50%)}
.lg-menu-label{position:absolute;left:63.8px;top:50%;transform:translateY(-50%);white-space:nowrap}
.lg-menu-item.lg-destructive{color:rgb(243,40,52)}
.lg-menu-item::before{content:"";position:absolute;top:0;bottom:0;left:10px;right:10.7px;border-radius:21px;background:rgba(8,8,8,.113);opacity:0}
.lg-menu-item.lg-held::before{opacity:1}
.lg-menu-item.lg-held:not(.lg-destructive){color:rgb(49,52,53)}
.lg-menu-div{height:21.17px;display:flex;align-items:center;padding:0 24.6px 0 23.6px}
.lg-menu-div::before{content:"";flex:1;height:1px;background:rgba(60,60,67,.12)}
.lg-dark .lg-menu{color:rgb(246,250,252)}
.lg-dark .lg-menu-div::before{background:rgba(235,235,245,.14)}
.lg-dark .lg-menu-item.lg-destructive{color:rgb(255,156,171)}
`;
let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
}
// The panel is a droplet that grows out of the button's bottom edge (open.mp4 edge tracks, pt): left/right
// spread from the button centre, the bottom drops from the button's bottom, and only ~0.1 s later the top
// rises over the button. Per-edge springs fitted to those tracks (mean error: left 0.9, right 2.5,
// bottom 1.8, top 1.7 pt; close right 3.0, bottom 5.3 pt). v0 is in edge travels per second
// (negative = outward bulge), delay is after the panel starts.
const spring = (response, zeta, v0 = 0, delay = 0) => ({ stiffness: (2 * Math.PI / response) ** 2, damping: 4 * Math.PI * zeta / response, v0, delay });
// Refitted to three dense light recordings (rep/l0a-c, 60 fps, touch-up = first press frame + 0.19 s): RMS left 1.1,
// right 3.5, top 0.8, bottom 5.4 pt. open.mp4 had a ~0.1 s recorder stall before the droplet and put it late.
const OPEN = { left: spring(0.453, 1.377, 38.8, 0.014), right: spring(0.513, 0.887, 14.9, 0.012), bottom: spring(0.356, 0.870, 29.5, 0.019), top: spring(0.058, 0.894, 19.7, 0.146) };
// close.mp4: the reverse droplet. The button is back after ~0.04 s, the top edge drops to the button's bottom,
// left/right converge on the button centre and the bottom bulges (+23 pt) before it follows.
const CLOSE = { left: spring(0.44, 1.2, -4, 0.01), right: spring(0.41, 1.1, 4, 0.04), bottom: spring(0.38, 0.9, -12, 0.03), top: spring(0.11, 0.6, -20, 0.02) };
const OPEN_DELAY = 0.071;

// Measured outline of the opening droplet (rep/l0a-c: a superellipse |x/a|^n + |y/b|^n = 1 fitted to the glass
// contour of every frame, RMS 0.3-0.6 pt). Edges are progress from the button (centre x, bottom y) to the panel,
// sampled every 10 ms from 0.07 s after touch-up; n is the exponent: an ellipse (2.05-2.15) until ~0.21 s, then the
// sides flatten to the settled 8.48. Before the first measurable frame (0.09 s) the tracks are linear from the button.
const TRACK = {
  t0: 0.07, dt: 0.01,
  left: [0, 0.134, 0.267, 0.401, 0.535, 0.522, 0.589, 0.618, 0.671, 0.713, 0.755, 0.805, 0.812, 0.84, 0.888, 0.915, 0.95, 0.966, 0.981, 0.996, 1.006, 1.009, 1.015, 1.018, 1.019, 1.019, 1.017, 1.017, 1.017, 1.015, 1.013, 1.011, 1.01, 1.007, 1.005, 1.004, 1.003, 1.003, 1.002, 1.001, 0.999, 0.999, 0.999, 0.999, 0.999, 0.999, 0.999, 0.998, 0.998, 0.998, 0.998, 0.998, 0.999, 1],
  right: [0, 0.114, 0.228, 0.342, 0.456, 0.441, 0.523, 0.561, 0.625, 0.677, 0.731, 0.794, 0.8, 0.837, 0.89, 0.92, 0.956, 0.973, 0.989, 1.005, 1.014, 1.018, 1.023, 1.026, 1.027, 1.026, 1.025, 1.024, 1.023, 1.021, 1.019, 1.016, 1.014, 1.011, 1.009, 1.008, 1.006, 1.005, 1.004, 1.003, 1.002, 1.001, 1.002, 1.001, 1.001, 1.001, 1.001, 1.001, 1.001, 1.001, 1.001, 1.001, 1.001, 1],
  top: [0, 0.077, 0.154, 0.231, 0.308, 0.322, 0.246, 0.225, 0.203, 0.203, 0.207, 0.243, 0.259, 0.301, 0.386, 0.465, 0.573, 0.625, 0.693, 0.772, 0.82, 0.846, 0.9, 0.939, 0.964, 0.981, 0.995, 1.008, 1.016, 1.02, 1.025, 1.027, 1.027, 1.027, 1.027, 1.025, 1.022, 1.019, 1.018, 1.015, 1.012, 1.007, 1.006, 1.005, 1.002, 1.001, 1.001, 1.001, 1, 1, 0.998, 0.995, 0.993, 0.993],
  bottom: [0, 0.157, 0.314, 0.472, 0.629, 0.598, 0.728, 0.779, 0.871, 0.938, 0.997, 1.056, 1.06, 1.082, 1.111, 1.115, 1.115, 1.114, 1.105, 1.091, 1.083, 1.076, 1.061, 1.048, 1.039, 1.032, 1.025, 1.019, 1.016, 1.013, 1.009, 1.005, 1.002, 1, 0.999, 0.998, 0.998, 0.997, 0.997, 0.997, 0.997, 0.997, 0.998, 0.998, 0.998, 0.999, 1, 1, 1, 1, 1, 1, 1, 1.001],
  n: [2.05, 2.049, 2.048, 2.047, 2.046, 2.045, 2.088, 2.115, 2.101, 2.096, 2.098, 2.114, 2.128, 2.165, 2.286, 2.545, 2.934, 3.134, 3.462, 3.888, 4.166, 4.393, 4.941, 5.533, 5.999, 6.392, 6.844, 7.22, 7.456, 7.769, 8.118, 8.457, 8.69, 8.858, 8.914, 8.948, 8.992, 8.914, 8.89, 8.9, 8.91, 8.87, 8.782, 8.706, 8.591, 8.502, 8.475, 8.472, 8.469, 8.473, 8.478, 8.494, 8.499, 8.478],
};
const trackAt = (k, T) => { const a = TRACK[k], x = Math.max(0, (T - TRACK.t0) / TRACK.dt), i = Math.min(a.length - 2, Math.floor(x)), u = Math.min(1, x - i); return a[i] + (a[i + 1] - a[i]) * u; };
const TRACK_END = TRACK.t0 + (TRACK.n.length - 1) * TRACK.dt;
const SE_PANEL = TRACK.n[TRACK.n.length - 1];
const seCorner = (n) => (50 * (2 / n) ** 0.78).toFixed(2) + '%'; // after touch-up (rep/l0a-c; 0.21 from open.mp4 was the recorder stall)
// While it is a droplet the glass has a light frost (10 pt blur, Clear-strength rim) and the rows sit under it,
// bent and blurred by it like the backdrop (open.mp4 0.245-0.312 s); it frosts to the settled Regular panel
// between 0.1 and 0.16 s; the rows come out sharp on top from 0.095 s.
const DROP_BLUR = 3;
// relative to the button's top-left (page px 152,108 for the button at 23.3,161.7)
const ZOOM_AT = [128.7, -53.7];
const lerp = (a, b, k) => a + (b - a) * k;
const lensAt = (k) => { const c = MEASURED.clear.lens, r = MEASURED.regular.lens; const o = {}; for (const n of ['aK', 'aMax', 'b0', 'bK', 'bMax']) o[n] = lerp(c[n], r[n], k); return o; };
// Corner: a circle (min side / 2) while it grows, then from ~91 pt down to 34 pt (open.mp4: 72, 53, 42 pt at
// 0.11, 0.145, 0.19 s after the start).
const roundness = (t) => (t < 0.095 ? Infinity : 34 + 57 * Math.exp(-(t - 0.095) / 0.045));
const RADIUS = 34;

// iOS 27 menu open, read per frame from the SDF element layers in the simulator (CASDFElementLayer bounds, scale,
// corner radii): the glass is the plain min of two continuous-corner elements, the panel and a pivot at the button.
// One spring (response 0.353 s, damping 0.75) drives both; every series fits it within 0.07 pt RMS.
const springStep = (t, resp, z, v0) => {
  if (t <= 0) return 0;
  const w = (2 * Math.PI) / resp;
  if (Math.abs(z - 1) < 1e-6) return 1 - Math.exp(-w * t) * (1 + (w - v0) * t);
  if (z < 1) { const wd = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w - v0) / wd) * Math.sin(wd * t)); }
  const wd = w * Math.sqrt(z * z - 1);
  return 1 - Math.exp(-z * w * t) * (Math.cosh(wd * t) + ((z * w - v0) / wd) * Math.sinh(wd * t));
};
const springImpulse = (t, resp, z) => { if (t <= 0) return 0; const w = (2 * Math.PI) / resp, wd = w * Math.sqrt(1 - z * z); return (Math.exp(-z * w * t) * Math.sin(wd * t)) / wd; };
const IOS_RADIUS = 32;
const MORPH_LEAD = 0.03;
// the row cross-fades start this far into the shape spring's time (same capture: shape rms 1.3 pt at this offset)
const ROWS_AT = 0.034;
const GHOST_BLUR = 5;
// QuartzCore SDF bounds: a continuous corner turns circular along an axis as its half side drops below 1.528665 r
export const cornerFlags = (hw, hh, r) => { const E = 1.528665 * Math.max(r, 0.01), f = (h) => Math.min(1, Math.max(0, (1 - h / E) / 0.345834)); return [f(hw), f(hh)]; };
export function iosMenuOpen(T, b, t, radius = IOS_RADIUS, press = 1) {
  const W = t.right - t.left, H = t.bottom - t.top, bw = b.right - b.left, bh = b.bottom - b.top;
  const bc = [(b.left + b.right) / 2, (b.top + b.bottom) / 2], pc = [(t.left + t.right) / 2, (t.top + t.bottom) / 2];
  const S = springStep(T - 0.0273, 0.3532, 0.7495, -2.22);
  // the panel starts as a W x W square at the button's half height and grows to W x H
  const s0 = bh / 2 / W, s = s0 + (1 - s0) * S, lh = W + (H - W) * S;
  const lr = Math.min(W / 2 + (radius - W / 2) * springStep(T - 0.0704, 0.35, 0.7496, -29.39), W / 2, lh / 2);
  // the vertical position also takes a kick (fit rms 1.1 pt)
  const ky = S + 17.44 * springImpulse(T - 0.0683, 0.39, 0.6326);
  const panel = { cx: bc[0] + (pc[0] - bc[0]) * S, cy: bc[1] + (pc[1] - bc[1]) * ky, hw: (s * W) / 2, hh: (s * lh) / 2, radius: s * lr, lw: W, lh, s };
  // `b` is the pressed button; the pivot leaves it as a capsule, becomes a circle and shrinks to 0.25
  const ps = 1 + (0.248 / press - 1) * S, plw = bw + (bh - bw) * springStep(T - 0.0268, 0.2117, 1.2664, -7.03);
  const pivot = { cx: bc[0] + 0.243 * (pc[0] - bc[0]) * S, cy: bc[1] + 0.243 * (pc[1] - bc[1]) * S, hw: (ps * plw) / 2, hh: (ps * bh) / 2, radius: (ps * bh) / 2 };
  return { panel, pivot, done: T > 1.2 };
}

export class GlassMenu {
  constructor(node, o = {}) {
    style();
    this.el = node;
    this.o = o;
    this.items = o.items || [];
    this._ac = new AbortController();
    this.button = new GlassButton(node, { scheme: o.scheme, ...o.button });
    this.isOpen = false;
    const sig = { signal: this._ac.signal };
    node.addEventListener('click', () => (this.isOpen ? this.close() : this.open()), sig);
    document.addEventListener('pointerdown', (e) => {
      if (this.isOpen && !this.panel?.contains(e.target) && !node.contains(e.target)) this.close();
    }, { ...sig, capture: true });
  }

  _build() {
    const p = document.createElement('div');
    p.className = 'lg-menu';
    const clip = document.createElement('div');
    clip.className = 'lg-menu-clip';
    const inner = document.createElement('div');
    inner.className = 'lg-menu-in';
    inner.style.width = (this.o.width ?? 250) + 'px';
    this.items.forEach((it, i) => {
      if (it === '-' || it.divider) { const d = document.createElement('div'); d.className = 'lg-menu-div'; inner.append(d); return; }
      const row = document.createElement('div');
      row.className = 'lg-menu-item' + (it.role === 'destructive' ? ' lg-destructive' : '');
      row.setAttribute('role', 'menuitem');
      if (it.icon) { const ic = document.createElement('span'); ic.className = 'lg-menu-ic'; if (typeof it.icon === 'string') ic.innerHTML = it.icon; else ic.append(it.icon); row.append(ic); }
      const lb = document.createElement('span'); lb.className = 'lg-menu-label'; lb.textContent = it.label ?? String(it); row.append(lb);
      row.addEventListener('click', () => { this.o.onSelect?.(i, it); this.close(); });
      // row-held.png: a capsule 11 pt in from the panel sides, near-black at 11% over the glass; the label lightens
      row.addEventListener('pointerdown', () => row.classList.add('lg-held'));
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) row.addEventListener(ev, () => row.classList.remove('lg-held'));
      inner.append(row);
    });
    clip.append(inner);
    p.append(clip);
    p.setAttribute('role', 'menu');
    (this.el.offsetParent || document.body).append(p);
    this.panel = p; this.inner = inner; this.clip = clip;
    this.glass = new Glass(p, { variant: 'regular', radius: RADIUS, scheme: this.o.scheme, ...this.o.glass });
    this.layer = new DomLayer(inner, () => this.glass?.invalidate(), 1);
    this._overlay = { layer: this.layer, rect: () => { const r = this.inner.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, post: true };
  }

  _rects() {
    const n = this.el;
    const b = { left: n.offsetLeft, top: n.offsetTop, right: n.offsetLeft + n.offsetWidth, bottom: n.offsetTop + n.offsetHeight };
    const w = this.inner.offsetWidth, h = this.inner.offsetHeight;
    const x = b.left + (this.o.dx ?? -1.6), y = b.top + (this.o.dy ?? -1.4);
    return { b, t: { left: x, top: y, right: x + w, bottom: y + h } };
  }

  open({ immediate = false } = {}) {
    if (this.isOpen) return;
    this.isOpen = true;
    if (!this.panel) this._build();
    const { b, t } = this._rects();
    this._b = b;
    this.s = {};
    const cx = (b.left + b.right) / 2;
    const from = { left: cx, right: cx, top: b.bottom, bottom: b.bottom };
    for (const k of ['left', 'top', 'right', 'bottom']) {
      this.s[k] = new Spring(immediate ? t[k] : from[k], OPEN[k]);
      this.s[k].target = t[k];
    }
    this._from = from; this._to = t; this._track = !immediate; this._ios = !immediate && this.o.morph !== 'fitted';
    if (this._ios) {
      // iOS lays the panel's top-left at the pressed button's top-left; the held button grows about its bottom-right
      // corner (layer capture: x1.036 after a 60 ms tap, x1.09 after 300 ms)
      const ps = this.o.pressScale ?? this.button?.jelly?.scale?.value ?? 1, bw = b.right - b.left, bh = b.bottom - b.top;
      this._pb = { left: b.right - ps * bw, top: b.bottom - ps * bh, right: b.right, bottom: b.bottom, ps };
      const w = t.right - t.left, h = t.bottom - t.top;
      Object.assign(t, { left: this._pb.left, top: this._pb.top, right: this._pb.left + w, bottom: this._pb.top + h });
      for (const k of ['left', 'top', 'right', 'bottom']) this.s[k].target = t[k];
    }
    this._t = immediate ? 1 : -OPEN_DELAY;
    this._kick = OPEN;
    this._run();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._track = false;
    this._ios = false;
    this.glass.set({ elements: null });
    this.clip.style.cssText = '';
    const b = this._b, cx = (b.left + b.right) / 2;
    const to = { left: cx, right: cx, top: b.bottom, bottom: b.bottom };
    for (const k of ['left', 'top', 'right', 'bottom']) {
      const s = this.s[k];
      s.stiffness = CLOSE[k].stiffness; s.damping = CLOSE[k].damping;
      s.target = to[k];
    }
    if (this._t < 0) { for (const k in this.s) this.s[k].set(to[k]); this._t = 1; } else { this._t = 0; this._kick = CLOSE; }
    this._run();
  }

  _run() {
    if (this._raf) return;
    let last = performance.now();
    const f = (now) => {
      const dt = Math.min(0.5, (now - last) / 1000); last = now;
      this._raf = 0;
      if (this._dead) return;
      this._advance(dt);
      const done = this._apply();
      if (!done) this._raf = requestAnimationFrame(f);
    };
    this._raf = requestAnimationFrame(f);
  }

  _advance(dt) {
      const before = this._t;
      this._t += dt;
      if (this._t > 0) {
        for (const k in this.s) {
          const x = this.s[k], c = this._kick?.[k], d = c?.delay ?? 0;
          if (this._t <= d) continue;
          if (c && before <= d) { x.velocity = c.v0 * (x.target - x.value); }
          for (let h = this._t - Math.max(before, d); h > 0; h -= 0.05) x.step(Math.min(h, 0.05));
        }
        if (this._kick && this._t > Math.max(...Object.values(this._kick).map((c) => c.delay))) this._kick = null;
        if (this._track && !this._ios) {
          const T = this._t + OPEN_DELAY;
          for (const k of ['left', 'top', 'right', 'bottom']) {
            const x = this.s[k], a = this._from[k], b = this._to[k];
            if (T >= TRACK_END) { x.set(b); continue; }
            x.value = a + trackAt(k, T) * (b - a);
            x.velocity = (trackAt(k, T + 0.005) - trackAt(k, T - 0.005)) / 0.01 * (b - a);
          }
          if (T >= TRACK_END) this._track = false;
        }
        // on close the panel hands over to the button: an edge that reaches the button stops there
        if (!this.isOpen) for (const k in this.s) { const x = this.s[k], o = k === 'left' || k === 'top' ? 1 : -1; if ((x.value - x.target) * o >= 0) x.set(x.target); }
      }
  }

  _apply() {
    const done = this._applyShape();
    // iOS sizes the depth-dependent inputs by the element's unscaled bounds while the field stays in screen points
    const p = this.panel, e = this._ios && this._local, w = e ? e[0] : p.offsetWidth, h = e ? e[1] : p.offsetHeight;
    this.glass.set({ apple: { ...appleMenu(w, h, !!this.panel.closest('.lg-dark'), e ? e[2] : 1), ...this.o.appleOverride } });
    return done;
  }

  _applyShape() {
    if (this._ios) return this._applyIos();
    const s = this.s, p = this.panel;
    const l = s.left.value, t = s.top.value, w = Math.max(1, s.right.value - l), h = Math.max(1, s.bottom.value - t);
    const started = this._t >= 0;
    p.style.visibility = started ? '' : 'hidden';
    // open.mp4: the button is gone in the first frame of the droplet; close.mp4: back after ~0.04 s
    this.el.style.visibility = started && (this.isOpen || this._t < 0.04) ? 'hidden' : '';
    Object.assign(p.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' });
    const tt = Math.max(0, this._t);
    const r = Math.min(w, h) / 2 > (this.isOpen ? roundness(tt) : RADIUS) ? (this.isOpen ? roundness(tt) : RADIUS + 57 * (1 - Math.exp(-tt / 0.045))) : Math.min(w, h) / 2;
    // a round droplet while the corner is the half side, then the squircle of the settled panel
    if (this.isOpen) {
      // iOS field capture: the corner is the half side with circular flags while the droplet grows, then the 32 pt continuous corner
      const half = Math.min(w, h) / 2, R = Math.min(r, half);
      const fy = Math.min(1, Math.max(0, (R / half - 0.9) / 0.1));
      this.glass.set({ superellipse: 0, continuousCorner: { radius: R, flags: [0.75 * fy, fy] } });
      this.clip.style.borderRadius = R + 'px';
    } else {
      this.glass.set({ superellipse: 0, radius: Math.min(r, Math.min(w, h) / 2), smoothing: r >= Math.min(w, h) / 2 ? 0 : 0.6 });
      this.clip.style.borderRadius = Math.min(r, Math.min(w, h) / 2) + 'px';
    }
    const target = this._to ?? this._rects().t;
    // open.mp4 0.328-0.45 s: the rows come in magnified 1.10 -> 1.0 about a point above the button's right end
    const zoom = this.isOpen ? 1 + Math.min(0.15, 0.1 * Math.exp(-(tt - 0.198) / 0.05)) : 1;
    this.inner.style.transformOrigin = `${ZOOM_AT[0] - (target.left - this._b.left)}px ${ZOOM_AT[1] - (target.top - this._b.top)}px`;
    this.inner.style.transform = `translate(${target.left - l}px,${target.top - t}px) scale(${zoom})`;
    // frost / rim: 0 = droplet, 1 = settled panel
    const tu = this.o.tune || {};
    const f = this.isOpen ? Math.min(1, Math.max(0, (tt - (tu.fS ?? 0.06)) / (tu.fL ?? 0.12))) : 1 - Math.min(1, Math.max(0, (tt - 0.03) / 0.05));
    const dark = this.glass.params.scheme === 'dark';
    const law = (dark ? MEASURED.regular.blurDark : MEASURED.regular.blur);
    const full = Math.min(law[3], Math.max(law[0], law[0] + (Math.min(w, h) - law[1]) * law[2]));
    const under = this.isOpen && tt > (tu.uS ?? 0.11) && tt < (tu.uE ?? 0.19);
    this.glass.options.overlay = under ? this._overlay : null;
    this.glass.set({ blur: f >= 1 ? undefined : lerp(this.o.dropBlur ?? DROP_BLUR, full, f), lens: f >= 1 ? undefined : lensAt(f) });
    const op = this.isOpen ? Math.min(1, Math.max(0, (tt - (tu.oS ?? 0.18)) / (tu.oL ?? 0.05))) : Math.max(0, 1 - this._t / 0.05);
    this.inner.style.opacity = op;
    // under the droplet the rows fade in blurred (open.mp4 0.25-0.33 s); only the refracted copy sees this filter
    const ink = (tu.iM ?? 1) * Math.min(1, Math.max(0, (tt - (tu.iS ?? 0.12)) / (tu.iL ?? 0.07))), soft = (tu.sA ?? 3) - (tu.sB ?? 1.5) * Math.min(1, Math.max(0, (tt - (tu.iS ?? 0.12)) / 0.06));
    this.inner.style.filter = under ? `blur(${soft.toFixed(2)}px) opacity(${ink.toFixed(3)})` : '';
    if (!this.isOpen && w < 12) { this.s.left.set(this.s.left.target); this.s.right.set(this.s.right.target); this.s.top.set(this.s.top.target); this.s.bottom.set(this.s.bottom.target); }
    const settled = Object.values(s).every((x) => x.settled);
    if (settled && !this.isOpen) {
      p.style.visibility = 'hidden';
      this.el.style.visibility = '';
    }
    return settled;
  }

  _applyIos() {
    const p = this.panel, tt = Math.max(0, this._t), started = this._t >= 0;
    p.style.visibility = started ? '' : 'hidden';
    this.el.style.visibility = started ? 'hidden' : '';
    const m = iosMenuOpen(tt + MORPH_LEAD, this._pb, this._to, IOS_RADIUS, this._pb.ps), a = m.panel, q = m.pivot;
    this._local = [a.lw, a.lh, a.s];
    // the DOM box covers both elements; the glass draws their union
    const l = Math.min(a.cx - a.hw, q.cx - q.hw), t = Math.min(a.cy - a.hh, q.cy - q.hh);
    const r = Math.max(a.cx + a.hw, q.cx + q.hw), btm = Math.max(a.cy + a.hh, q.cy + q.hh);
    Object.assign(p.style, { left: l + 'px', top: t + 'px', width: r - l + 'px', height: btm - t + 'px' });
    const ox = (l + r) / 2, oy = (t + btm) / 2;
    this.glass.set({
      superellipse: 0,
      continuousCorner: { radius: a.radius, flags: cornerFlags(a.hw, a.hh, a.radius) },
      elements: [
        { dx: a.cx - ox, dy: a.cy - oy, hw: a.hw, hh: a.hh },
        { dx: q.cx - ox, dy: q.cy - oy, hw: q.hw, hh: q.hh, radius: q.radius, flags: cornerFlags(q.hw, q.hh, q.radius) },
      ],
    });
    // keep the edge springs on the panel element so a close mid-open starts from here
    const e = { left: a.cx - a.hw, right: a.cx + a.hw, top: a.cy - a.hh, bottom: a.cy + a.hh };
    for (const k in e) { const x = this.s[k]; x.velocity = this._lastT != null && tt > this._lastT ? (e[k] - x.value) / (tt - this._lastT) : 0; x.value = e[k]; }
    this._lastT = tt;
    // content: clipped to the panel element, laid out at its settled place
    Object.assign(this.clip.style, { inset: 'auto', left: e.left - l + 'px', top: e.top - t + 'px', width: 2 * a.hw + 'px', height: 2 * a.hh + 'px', borderRadius: a.radius + 'px' });
    const target = this._to;
    this.inner.style.transform = `translate(${target.left - e.left}px,${target.top - e.top}px)`;
    // iOS keeps two copies of the rows at their settled place: A, bare, fading in critically damped (0.4 s), then C,
    // rows plus the panel's own glass, fading out (0.568 s, 0.834). C's glass covers A and blurs both, so A reads
    // sharp only as C leaves
    const sr = tt + MORPH_LEAD - ROWS_AT;
    const a1 = Math.min(1, Math.max(0, springStep(sr, 0.4, 1, 0)));
    const c1 = Math.min(1, Math.max(0, 1 - springStep(sr - 0.0073, 0.5679, 0.834, 0)));
    if (!this._ghost) {
      const g = (this._ghost = this.inner.cloneNode(true));
      g.setAttribute('aria-hidden', 'true');
      g.inert = true;
      Object.assign(g.style, { position: 'absolute', left: '0', top: '0', pointerEvents: 'none', filter: `blur(${GHOST_BLUR}px)` });
      this.clip.prepend(g);
    }
    this._ghost.style.transform = this.inner.style.transform;
    this._ghost.style.opacity = c1 * Math.min(1, a1 + c1);
    this.glass.options.overlay = null;
    this.glass.set({ blur: undefined, lens: undefined });
    this.inner.style.opacity = a1 * (1 - c1);
    this.inner.style.filter = '';
    if (!m.done) return false;
    this._ios = false;
    this._ghost?.remove();
    this._ghost = null;
    for (const k in e) this.s[k].set(this._to[k]);
    this.glass.set({ elements: null });
    this.clip.style.cssText = '';
    return this._applyShape();
  }

  destroy() {
    this._dead = true;
    this._ac.abort();
    cancelAnimationFrame(this._raf);
    this.glass?.destroy();
    this.panel?.remove();
    this.button.destroy();
    this.el.style.visibility = '';
  }
}

// glass_background inputs of the light-mode menu, read from the GPU in the iOS 27 simulator.
// The refraction, bleed and blur depths scale with the shorter side of the shape every frame.
// iOS renders the glass in the element's unscaled space and scales the result with the layer: every length
// below (and the 8/3 pt source texel) shrinks by k, blur radii stay in texels
function appleMenu(w, h, dark, k = 1) {
  const m = Math.min(w, h), outer = 0.25 * m, bleed = 0.35 * m;
  return scaleApple({
    preBlur: 0, innerAmount: -60, innerHeight: 20, outerAmount: outer, outerHeight: 0.8 * outer,
    refractionBand: [-1, 0], refractionOpacity: 0.6, blurRadius: 3,
    blurAlpha: [0.8, 0.4, -0.1, -0.5], blurDist: [-0.5 * m, -1, 0, 0],
    bleedAmount: bleed, bleedHeight: bleed, bleedBlur: 0.3 * bleed, bleedOpacity: dark ? 0.8 : 0.5, bleedBand: [1, 0], bleedDarken: dark ? [-1, 1] : [1, 0],
    faceMatrix: dark ? [1.236, -0.2146, -0.02156, 0.125, -0.06378, 1.086, -0.02168, 0.125, -0.06384, -0.2145, 1.278, 0.125] : [0.8633, -0.3262, -0.03284, 0.52, -0.09692, 0.6338, -0.03296, 0.52, -0.09698, -0.3262, 0.9272, 0.52],
    bleedMatrix: dark ? [0.8672, -0.447, -0.04504, 0.125, -0.1328, 0.5532, -0.04514, 0.125, -0.1329, -0.447, 0.9551, 0.125] : [0.9663, -0.7866, -0.07935, 0.8999, -0.2339, 0.4133, -0.07947, 0.8999, -0.2339, -0.7866, 1.12, 0.8999],
    maxLumaComplement: dark ? 0.65 : 0.06, faceOpacity: 1, blurFill: dark ? [4.8, 0, 0.9, 0.5] : [4.8, 0.9, 0, 0.5],
    shadowOpacity: dark ? 0.6 : 0.4, shadowFaceOpacity: 0.3, shadowRadius: 24, shadowOffset: [0, -8],
    ringOffset: [0, -8], ringWidth: 4, ringRadius: 5, ringOpacity: 0.06, clamp: dark ? 1.1287 : 1.03078,
    rimDir: [1, 0], rimHeight: 0.5333, rimSpread: dark ? 0.2588 : -0.2756, rimAmount: 0.5, rimOffset: -0.5333, rimBias: -0.3, rimExtension: 1, rimBiasCorrection: 1,
  }, k);
}

const APPLE_LENGTHS = ['innerAmount', 'innerHeight', 'outerAmount', 'outerHeight', 'refractionBand', 'blurDist', 'bleedAmount', 'bleedHeight', 'bleedBand', 'shadowRadius', 'shadowOffset', 'ringOffset', 'ringWidth', 'ringRadius'];
function scaleApple(a, k) {
  if (k === 1) return a;
  for (const n of APPLE_LENGTHS) a[n] = Array.isArray(a[n]) ? a[n].map((v) => v * k) : a[n] * k;
  a.texel = (8 / 3) * k;
  return a;
}
