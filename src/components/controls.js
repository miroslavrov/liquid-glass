import { Glass } from '../glass.js';
import { DomLayer } from '../render/domlayer.js';
import { Jelly } from './jelly.js';
import { springFromResponse } from '../core/spring.js';
import { appleCapsule } from './search.js';

const CSS = `
.lg-btn{position:relative;isolation:isolate;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:48px;padding:0 20px;border:0;background:none;font:600 17px/1 -apple-system,system-ui,sans-serif;color:#000;cursor:pointer;touch-action:none;user-select:none;-webkit-tap-highlight-color:transparent}
.lg-btn.lg-prominent{color:#fff}
.lg-dark .lg-btn{color:#fff}
.lg-level{position:relative;isolation:isolate;overflow:visible;touch-action:none;user-select:none;cursor:ns-resize}
.lg-level-fill{position:absolute;left:0;right:0;bottom:0;background:#fff;pointer-events:none}
.lg-level-icon{position:absolute;left:0;right:0;bottom:18px;display:grid;justify-content:center;pointer-events:none}
.lg-level-icon>span{grid-area:1/1;display:flex}
.lg-level-icon>span:first-child{color:rgb(125,125,125);mix-blend-mode:multiply}
.lg-level-icon>span+span{color:rgb(14,14,19);mix-blend-mode:plus-lighter}
.lg-dark .lg-level-icon>span:first-child{color:rgb(126,126,126)}
.lg-dark .lg-level-icon>span+span{color:rgb(142,142,147)}
.lg-slider{position:relative;height:40px;touch-action:none;user-select:none;cursor:pointer}
.lg-slider .lg-track{position:absolute;left:0;right:0;top:50%;height:6px;margin-top:-3px;border-radius:3px;background:rgba(0,0,0,.1);overflow:hidden}
.lg-dark .lg-slider .lg-track{background:rgba(255,255,255,.086)}
.lg-slider .lg-fill{position:absolute;left:0;top:0;bottom:0;background:#0088ff;border-radius:3px}
.lg-knob{position:absolute;top:50%;width:37px;height:24px;margin:-12px 0 0 -18.5px;isolation:isolate}
.lg-knob::before{content:"";position:absolute;inset:0;border-radius:12px;background:#fff;box-shadow:0 0.5px 4px rgba(0,0,0,.12),0 6px 13px rgba(0,0,0,.12);transition:opacity .18s,transform .3s cubic-bezier(.3,1.4,.5,1)}
.lg-knob.lg-on::before{opacity:0;transform:scale(1.55);transition:opacity .02s,transform .3s cubic-bezier(.3,1.4,.5,1)}
.lg-lens{position:absolute;inset:1.5px;border-radius:999px;overflow:hidden;opacity:0;pointer-events:none}
.lg-lens-in{position:absolute;left:0;top:0;width:100%;height:100%}
.lg-lens-in>div{position:absolute}
.lg-ghost{position:absolute;display:flex;pointer-events:none}
.lg-ghost>button{flex:1}
.lg-toggle{position:relative;width:63px;height:28px;border-radius:14px;background:rgba(0,0,0,.22);touch-action:none;user-select:none;cursor:pointer;transition:background .25s}
.lg-dark .lg-toggle{background:rgba(240,240,245,.27)}
.lg-toggle.lg-checked{background:#34c759}
.lg-toggle .lg-knob{left:20.5px}
.lg-seg{position:relative;box-sizing:border-box;display:flex;height:32px;padding:2px 0;border-radius:16px;background:rgba(120,120,128,.12);touch-action:none;user-select:none;font:500 14px/1 -apple-system,system-ui,sans-serif}
.lg-seg button{flex:1;position:relative;z-index:1;border:0;padding:0 0 2px;background:none;font:inherit;color:inherit;cursor:pointer}
.lg-seg .lg-pill{position:absolute;top:2px;bottom:2px;left:0;isolation:isolate}
.lg-seg .lg-pill::before{content:"";position:absolute;inset:0;border-radius:14px;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.12);transition:opacity .18s}
.lg-seg .lg-pill.lg-on::before{opacity:0}
.lg-dark .lg-seg{background:rgba(120,120,128,.22)}
.lg-dark .lg-seg .lg-pill::before{background:rgba(255,255,255,.25)}
.lg-dark .lg-seg button{color:#fff}
.lg-tabbar{position:relative;isolation:isolate;box-sizing:border-box;display:flex;height:62px;padding:4px 10.7px;touch-action:none;user-select:none;font:500 10px/1 -apple-system,system-ui,sans-serif}
.lg-tabbar button{flex:1;position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.13px;padding:0 0 2.87px;border:0;background:none;font:inherit;color:#0d0d0d;mix-blend-mode:multiply;cursor:pointer}
.lg-dark .lg-tabbar button{color:#fff;mix-blend-mode:normal}
.lg-tabbar button.lg-sel{color:#0088ff;mix-blend-mode:normal}\n.lg-dark .lg-tabbar button.lg-sel{color:#18a5ff}
.lg-tabbar button.lg-sel.lg-vib,.lg-dark .lg-tabbar button.lg-sel.lg-vib{color:transparent}
.lg-tabbar .lg-tabpill{position:absolute;top:4px;bottom:4px;left:10.7px;border-radius:27px;-webkit-backdrop-filter:blur(2px) brightness(.807) saturate(1.062) contrast(1.4);backdrop-filter:blur(2px) brightness(.807) saturate(1.062) contrast(1.4);isolation:isolate}\n.lg-dark .lg-tabbar .lg-tabpill{-webkit-backdrop-filter:blur(2px) brightness(.763) saturate(1.379) contrast(1.14);backdrop-filter:blur(2px) brightness(.763) saturate(1.379) contrast(1.14)}
.lg-stepper{position:relative;box-sizing:border-box;display:inline-flex;width:92.67px;height:32px;border-radius:16px;background:rgba(50,59,73,.085);color:#000;user-select:none;touch-action:manipulation}
.lg-dark .lg-stepper{background:rgba(235,235,245,.075);color:#fff}
.lg-stepper button{position:relative;flex:1;display:flex;align-items:center;justify-content:center;padding:0;border:0;background:none;color:inherit;cursor:pointer}
.lg-stepper button:disabled{opacity:.3;cursor:default}
.lg-stepper i{position:absolute;left:46px;top:4px;width:.67px;height:23.67px;background:rgba(60,60,67,.29)}
.lg-dark .lg-stepper i{background:rgba(235,235,245,.3)}
.lg-stepper s{position:absolute;top:0;bottom:0;width:46.33px;visibility:hidden}
.lg-stepper s+s{left:46.33px;right:0;width:auto}
.lg-stepper s.lg-on{visibility:visible}
.lg-stepper s u{position:absolute;inset:0;border-radius:inherit;mix-blend-mode:difference;background:#fff}
.lg-stepper s u+u{mix-blend-mode:plus-lighter;background:rgb(20,20,20)}
.lg-stepper s u+u+u{mix-blend-mode:difference;background:#fff}
.lg-progress{position:relative;height:4px;border-radius:2px;overflow:hidden;background:rgba(120,120,128,.2)}
.lg-dark .lg-progress{background:rgba(120,120,128,.36)}
.lg-progress b{position:absolute;left:0;top:0;bottom:0;border-radius:2px;background:rgb(0,135,252)}
.lg-dark .lg-progress b{background:rgb(0,144,252)}
`;
let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
}
const el = (tag, cls, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.append(e);
  return e;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Shared press/drag plumbing: pointer capture + jelly feed.
function drag(target, { down, move, up }, signal) {
  let id = null;
  const opt = { signal };
  target.addEventListener('pointerdown', (e) => {
    if (id != null) return;
    id = e.pointerId;
    try { target.setPointerCapture(id); } catch {}
    down?.(e);
  }, opt);
  target.addEventListener('pointermove', (e) => e.pointerId === id && move?.(e), opt);
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    up?.(e);
  };
  target.addEventListener('pointerup', end, opt);
  target.addEventListener('pointercancel', end, opt);
}

// Undo what a control added to its host node (listeners, observers, glass, created children).
function teardown(c, { glasses = [], jellies = [], nodes = [], classes = [] }) {
  c._dead = true;
  c._ac.abort();
  c._ro?.disconnect();
  for (const j of jellies) j?.destroy();
  for (const g of glasses) g?.destroy();
  for (const n of nodes) n?.remove();
  c.el.classList.remove(...classes);
}

// Held knob lens measured on iOS 27: narrow strong rim, darkened edge; in dark mode the upper interior is dimmer too.
const KNOB_EDGE = { mode: 'multiply', color: [0.7, 0.7, 0.7], offset: [0, 0], blur: 6, spread: 0 };
const KNOB_GLASS = { lens: { aMax: 18, aK: 1, b0: 6, bK: 0, dy: 2 }, inner: [KNOB_EDGE] };
const KNOB_INNER_DARK = [KNOB_EDGE, { mode: 'multiply', color: [0.88, 0.88, 0.88], offset: [0, 18], blur: 10, spread: 0 }];
const knobLook = (o) => (o.glass?.inner ? {} : { innerBy: (dark) => (dark ? KNOB_INNER_DARK : KNOB_GLASS.inner) });

// Measured on slider.mp4: 200 pt/s stop -> -5.2% width at ~0.2 s, +0.7% rebound (zeta 0.6, period ~1.08 s).
// tog.mp4 + slider.mp4 touch-down: white knob gone in one frame, lens 112 -> 176 px peaking ~184 px at ~0.1 s (fit rms 3.8 px)
const KNOB_PRESS = { response: 0.3, damping: 0.75, v0: 25, snap: true };
const SLIDER_LENS = { aK: 0.3, dy: 0, zoom: 0.02 };
// iOS 27 layer dump (SCREEN=controls, 100 pt drags in 150 ms both ways + release): strain = ln(w/w_lifted) of the
// lens SDF element, area kept; fitted to the browser follow() model: rms 0.005, max 0.010 (was 0.029 / 0.069).
const SLIDER_INERTIA = { k: 0.00412, period: 0.5949, zeta: 0.4672, delay: 0.0899, log: true, max: 0.15 };
// Slider lens lift from the same dumps: 37x24 -> 57.33x37.0, one 11% overshoot at 0.135 s, lands exactly at 0.25 s.
// iOS 27 layer dumps (tg-r, sg-r): toggle lens 37x24 -> 58x38.33 (resp .270, z .63, v0 17.4, peak +12.4%);
// segmented pill 114x28 -> 138x44 (resp .288, z .944, v0 9.1, ~16 ms delay, no overshoot). Fit max err < 0.01.
// Knob follow while dragging (t-tg2-s6/9/12/15, B-start slow drags): gain 1.03, resp .454 z .92, no delay (rms .12 pt).
const TOGGLE_FOLLOW = { response: 0.454, damping: 0.92, gain: 1.0297 };
// Knob slide after touch end (t-tg2-tap, from the touch-end frame): resp .28 z 1.12, 16 ms after touch end.
const TOGGLE_SLIDE = { response: 0.28, damping: 1.12, delay: 0.016 };
const TOGGLE_PRESS = { response: 0.2577, damping: 0.572, delay: 0.0117, v0: 10.76, snap: true, rekick: 0.04 };
// Lens shrink at touch end (t-tg2-s3..s70, w 58 -> 37 from the touch-end frame): resp .495 z .72, no delay (rms .30 pt).
const TOGGLE_RELEASE = { response: 0.4954, damping: 0.72, delay: 0, v0: 0 };
const SEG_PRESS = { response: 0.2877, damping: 0.9437, v0: 9.1 };
// Release (t-sg-*, size as sqrt(w h)): resp .277, z .941, v0 -5.3, ~20 ms late; rms .005 over 4 runs.
const TAB_PRESS = { response: 0.3278, damping: 0.7291, v0: 1.37, h: { response: 0.2222, damping: 1.12, v0: 0, delay: 0.015 } };
const TAB_RELEASE = { response: 0.2492, damping: 1.0185, v0: 0, delay: 0.033, h: { response: 0.2824, damping: 0.8603, v0: -1.98, delay: 0.025 } };
const TAB_BAR_PRESS = { response: 0.3131, damping: 0.6276, v0: -1.18 };
const TAB_BAR_RELEASE = { response: 0.3612, damping: 0.6086, v0: -1.14, delay: 0.027 };
// Drag follow (t-tb-r-slow/r-fast/up, tools/tbfit.py, layout space with the held bar's x1.04 from t-tb-hold): overdamped
// resp .0764 z 3.08 after 10.5 ms; gain kept at the replay-checked 1.0185 (fit 1.023 runs ~1 pt ahead in the browser).
const TAB_FOLLOW = { response: 0.0764, damping: 3.0817, delay: 0.0105, gain: 1.0185 };
// Tap glide (t-tb-tap): centre resp .350 z .792 ~8 ms after the first touch-down frame; width x exp(.000655 |v|), v smoothed 184 ms
// (with the inertial strain: rms 1.4% of w).
// centre refit on all four taps (1-3 tabs, tap and hold): resp .3875 z .836, rms 3.7 pt (old .3495/.792: 6.3; tq3 alone wants .446)
const TAB_GLIDE = { response: 0.3875, damping: 0.8363, delay: 0.008, stretch: 0, tau: 0.1841 };
// Tap glide strain (t-tb-tap/tq3/tq4/th2, tools/tbtapfit.py, rms ~3.3 pt w+h): no speed stretch; the lens is kicked by its own
// velocity changes (wide while accelerating, squashed below rest after the stop) and taps stay lifted ~200 ms from touch-down.
// refit on 7 B-start taps (1-3 tabs): squash below rest grows with distance (min w 93/89/84.5 pt), so no .08 clamp
const TAB_GLIDE_INERTIA = { k: 0.00111, period: 0.9232, zeta: 0.3574, delay: 0.002, max: 0.2414, log: true, ky: 1.774 };
const TAB_TAP_HOLD = 200;
const SEG_FOLLOW = { response: 0.3129, damping: 0.7913, delay: 0, gain: 0.9941 };
const SEG_RELEASE = { response: 0.2768, damping: 0.9411, v0: -5.3 };
// Release after a drag (t-sg-r-fast/l-fast/over/r-slow): the pill centre springs from where it was, with its velocity,
// to the nearest segment: resp .5099 z .7509, ~7 ms after touch end (rms .21 pt over 4 runs; tools/sgrel.py).
const SEG_SETTLE = { response: 0.5099, damping: 0.7509 };
// Drag strain (w/138 - 1 while held, t-sg-r-slow/r-fast/l-fast/over, tools/sgstrain.py): rms .0024 (old k .0038 / 1.08 / .6: .018).
// centre: browser grid on t-sg-tq1/tq2 (1 seg) + t-sg-int1/int2 (2 seg, mid-glide retarget) -> resp .40 z .86; sgtapfit.py: bounds lift rms .12 pt (matches SEG_PRESS/SEG_RELEASE), strain rms .006
const SEG_TAP = { response: 0.40, damping: 0.86, delay: 0.018, lift: 0.2146, stretch: 0, tau: 0.1841,
  inertia: { k: 0.00381, period: 0.5918, zeta: 0.4902, delay: 0.0858, smooth: 37.4, max: 0.14, log: true, ky: 1.206 } };
const SEG_INERTIA = { k: 0.00554, period: 0.6424, zeta: 0.2818, smooth: 4.19, max: 0.08 };
const SLIDER_PRESS = { response: 0.264, damping: 0.6463, v0: 17.7, snap: true, land: true };
// Release (60 ms tap): shrink starts no earlier than 0.219 s after touch-down, then spring 0.488 s / 0.70, 4.8% undershoot.
const SLIDER_RELEASE = { response: 0.488, damping: 0.701, v0: 3.1, minHold: 0.219 };

// Glass knob used by sliders and toggles: white pill at rest, lens while held.
function knob(parent, opts) {
  const k = el('div', 'lg-knob', parent);
  const g = new Glass(k, { variant: 'knob', radius: 'capsule', opacity: 0, overflow: 30, ...opts.glass });
  const j = new Jelly(g, { press: KNOB_PRESS, ...opts.jelly });
  // Magnified copy of whatever sits under the knob (track, fill) shown through the lens.
  const lens = el('div', 'lg-lens', k);
  const inner = el('div', 'lg-lens-in', lens);
  const mag = opts.magnify ?? 1;
  j.onFrame = () => {
    const sx = j.sx.value * j.scale.value * (j.ssx ?? 1), sy = j.sy.value * j.scale.value * (j.ssy ?? 1);
    lens.style.transform = `translate(${j.x.value + j.sdx}px,${j.y.value}px) scale(${sx},${sy})`;
    lens.style.opacity = j.opacity.value.toFixed(3);
    lens.style.visibility = g.options.overlay?.layer.used ? 'hidden' : '';
    inner.style.transform = `scale(${mag / sx},${mag / sy})`;
  };
  return { k, g, j, inner, on(v) {
    k.classList.toggle('lg-on', v);
    const look = v && opts.innerBy?.(!!k.closest('.lg-dark'));
    if (look && g.options.inner !== look) g.set({ inner: look });
    clearTimeout(this._rt);
    const hold = j.o.release?.minHold, el = (performance.now() - (this._t0 ?? 0)) / 1000;
    if (v) this._t0 = performance.now();
    else if (hold && el < hold) { this._rt = setTimeout(() => j.press(1, 0, 1), (hold - el) * 1000); return; }
    j.press(v ? opts.knobScale ?? 1.55 : 1, v ? 1 : 0, opts.knobAspect ?? 1); } };
}
// Track and fill drawn straight into a canvas, so the knob lens refracts them like the backdrop (no DOM copy on top).
class RectLayer {
  constructor() { this.source = document.createElement('canvas'); this.version = 0; this.ready = false; }
  draw(w, h, rects) {
    const k = Math.min((devicePixelRatio || 1) * 1.5, 4096 / Math.max(w, h, 1));
    const c = this.source;
    c.width = Math.ceil(w * k);
    c.height = Math.ceil(h * k);
    const x = c.getContext('2d');
    x.setTransform(k, 0, 0, k, 0, 0);
    for (const r of rects) {
      x.fillStyle = r.c;
      x.beginPath();
      x.roundRect(r.x, r.y, r.w, r.h, r.r);
      x.fill();
    }
    this.ready = true;
    this.version++;
  }
}
// Lay out lens content: rects are in parent coords, converted to knob-local ones.
function lensLayer(kn, rects, kx, ky) {
  const kids = kn.inner.children;
  rects.forEach((r, i) => {
    const d = kids[i] || el('div', '', kn.inner);
    Object.assign(d.style, { left: `${r.x - kx - 1.5}px`, top: `${r.y - ky - 1.5}px`, width: `${r.w}px`, height: `${r.h}px`, borderRadius: `${r.r}px`, background: r.c });
  });
}

// Fitted on b/c/p/n-l-hold.txt (Glass, circle, Prominent, nav bar), size step p = (w - w0) / 16: rms .031, 7% overshoot.
const BTN_PRESS = { response: 0.2787, damping: 0.642, delay: 0.028, v0: 0 };
// Release on the same captures: rms .041, ~27% undershoot (-4.3 pt whatever the width).
const BTN_RELEASE = { response: 0.404, damping: 0.3861, delay: 0.0102, v0: 0 };
// iOS 27 short taps (t-b-rep0/rep15, t-b-tq70/tq140): the press keeps growing until 80 ms after touch-down
const BTN_MIN_HOLD = 80;
// iOS 27 bar items (t-n-tq40/tqw60..90/hold400w): the press starts ~45 ms after touch-down and taps released
// before 50 ms never lift
const BAR_PRESS = { ...BTN_PRESS, delay: 0.045 };
const BAR_TAP_CANCEL = 50;

// Buttons read from the GPU (inject/pb0.log, pb1.log): the glass_background inputs of Glass, Prominent and circle
// buttons are the search field's, lengths scaled by height / 48. Prominent adds a vibrantColorMatrix layer over the
// glass (layer dump jelly/btn-full-d0/1.txt), rows [r g b bias]: light (0, .2463Y + .2871, .4Y + .6) for #0088ff.
const TINT_BLUE = {
  light: [0, 0, 0, 0, 0.05236, 0.1761, 0.01778, 0.2871, 0.08504, 0.2861, 0.02888, 0.6],
  dark: [0.04341, 0.146, 0.01474, -0.03062, 0.01419, 0.04774, 0.004819, 0.5586, -0.007972, -0.02682, -0.002707, 1.006],
};
function tintMatrix(tint, dark) {
  if (/^#00(88|91)ff$/i.test(tint)) return TINT_BLUE[dark ? 'dark' : 'light'];
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(tint);
  if (!m) return null;
  // Other colours: authored from the blue rows (tint x (k0 + k1 luma)), not measured.
  const [k0, k1] = dark ? [0.98, 0.05] : [0.57, 0.43];
  return m.slice(1).flatMap((h) => { const v = parseInt(h, 16) / 255; return [0.2126 * k1 * v, 0.7152 * k1 * v, 0.0722 * k1 * v, k0 * v]; });
}
function compose(T, F) {
  const o = [];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) o.push(T[i * 4] * F[j] + T[i * 4 + 1] * F[4 + j] + T[i * 4 + 2] * F[8 + j] + (j === 3 ? T[i * 4 + 3] : 0));
  }
  return o;
}
export function appleButton(h, dark, tint) {
  const a = Object.assign(appleCapsule(dark, h), { texel: 1 / 3 });
  const T = tint && tintMatrix(tint, dark);
  if (T) Object.assign(a, { faceMatrix: compose(T, a.faceMatrix), bleedMatrix: compose(T, a.bleedMatrix), clamp: 1.2 });
  return a;
}

function fadeBack(n, from, response = 0.473, z = 0.947) {
  const w = (2 * Math.PI) / response, wd = w * Math.sqrt(1 - z * z), t0 = performance.now();
  const step = () => {
    const t = (performance.now() - t0) / 1000;
    const x = Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
    if (t > 1.2) { n.style.opacity = ''; return; }
    n.style.opacity = 1 - (1 - from) * x;
    n._lgFade = requestAnimationFrame(step);
  };
  n._lgFade = requestAnimationFrame(step);
}

export class GlassButton {
  constructor(node, o = {}) {
    style();
    this.el = node;
    this._ac = new AbortController();
    node.classList.add('lg-btn');
    if (o.tint) node.classList.add('lg-prominent');
    const ap = o.apple === false ? undefined : o.apple ?? appleButton(node.offsetHeight || 50.33, o.scheme === 'dark', o.tint);
    this.glass = new Glass(node, { variant: 'small', radius: 'capsule', overflow: 24, lift: o.tint ? 0 : 17, wash: o.tint ? 0.15 : 0, ...o, ...(ap && { apple: ap, tint: undefined }) });
    const bw = node.offsetWidth || 82;
    // iOS GlowContainerView sits above the bar items, so LittleGlow (a mix toward white, see the shader) also greys
    // the glyphs (navbar-held-d0: ellipsis ~ 36 grey). Drawn here as a DOM layer over the content; the shader keeps BigGlow.
    if (ap && o.glowOver !== false && o.pressGlow !== false) {
      const ov = el('div', 'lg-glowover', node);
      Object.assign(ov.style, { position: 'absolute', inset: '0', borderRadius: '999px', pointerEvents: 'none', zIndex: 2 });
      const peak = o.scheme === 'dark' ? 0.376 : 0.38, k = o.scheme === 'dark' ? 1.77 : 1.535;
      this.glass.options.glowCore = 0;
      const set = this.glass.setTouch.bind(this.glass);
      this.glass.setTouch = (x, y, a, r = 0) => {
        set(x, y, a, r);
        if (!(a > 0.002)) { ov.style.background = 'none'; return; }
        const b = node.getBoundingClientRect(), f = node.offsetWidth / (b.width || 1);
        const sg = r * k * f, stops = [];
        for (let i = 0; i <= 10; i++) { const p = i / 4; stops.push(`rgba(255,255,255,${(peak * a * Math.exp(-p * p)).toFixed(4)}) ${(p * sg).toFixed(2)}px`); }
        // LittleGlow centre = group centre + (finger - centre) x press scale (navrel-d0: 306.0 for a finger at 310, s 1.158),
        // i.e. the finger's rest-local point inside the scaled element.
        const lx = x - b.left - b.width / 2 + node.offsetWidth / 2, ly = y - b.top - b.height / 2 + node.offsetHeight / 2;
        ov.style.background = `radial-gradient(circle at ${lx.toFixed(2)}px ${ly.toFixed(2)}px, ${stops.join(', ')})`;
      };
    }
    // Layer dumps (jelly/b-*.txt, b-leave-*.txt; held 98x60.1). The glass is a smooth, non-oscillating function of the
    // finger offset d (no velocity stretch, no lag), ~0.2 s behind it; lean and stretch grow as d ** 1.4 and a
    // horizontal pull acts 1.41x a vertical one: 160 pt right -> +4.1 pt, 102.1x57.6; 160 pt up -> -2.9 pt, 93.3x63.1;
    // 60 pt: ~0.8 pt, right 98.8x59.7, up 96.5x61.1. Across sizes (p/c-leave-*.txt) the lean follows the button's own
    // dimension (right: circle 2.9, Glass 4.1, Prominent 5.5; up ~3 for all) and the stretch is the same fraction
    // (~4% along x, ~5% along y, area kept), so the gain carries width / height and the rest is size-free.
    const bh = node.offsetHeight || 50.33;
    this.jelly = new Jelly(this.glass, {
      content: true, press: o.navBar ? BAR_PRESS : BTN_PRESS, release: BTN_RELEASE, stretch: 0, lag: 0, damping: 1,
      pullMax: 1e9, pullExp: 1.4, pullGain: [1.414 * bw / 82, bh / 50.33],
      pullShift: 0.002165, pullStretch: 0.00362, pullCross: 0.99, ...o.jelly
    });
    let sx = 0, sy = 0, item = null, t0 = 0, lift = 0;
    this._lift = () => clearTimeout(lift);
    // Bar items (jelly/n-s-hold.txt, n-l-hold.txt): the glyph under the finger drops to opacity 0.2 at touch-down
    // and returns on release along a 0.473 s / 0.947 spring (rms 0.008); its neighbour and standalone buttons keep 1.
    const fade = o.itemFade;
    const items = () => [...node.children].filter((c) => ![...c.classList].some((k) => k.startsWith('lg-')) && c.tagName !== 'CANVAS');
    drag(node, {
      down: (e) => {
        sx = e.clientX; sy = e.clientY; t0 = performance.now(); clearTimeout(lift);
        if (fade != null) {
          const d = (c) => { const r = c.getBoundingClientRect(); return Math.abs(e.clientX - (r.left + r.width / 2)); };
          item = items().sort((a, b) => d(a) - d(b))[0] || null;
          if (item) { cancelAnimationFrame(item._lgFade); item.style.opacity = fade; }
        }
        if (!o.tint) node.classList.add('lg-held');
        // Layer dumps (jelly/*-hold.txt): held = uniform scale (w + 16) / w for every style
        // (Glass 82x50.3 -> 98x60.1, Prominent 118x50.3 -> 134x57.2, circle 58 -> 74).
        this.jelly.press(o.pressScale ?? 1 + 16 / bw);
        this.jelly.track(e.clientX, e.clientY);
        this.jelly.touch(e.clientX, e.clientY);
      },
      move: (e) => {
        this.jelly.track(e.clientX, e.clientY);
        this.jelly.touch(e.clientX, e.clientY);
        this.jelly.pull(e.clientX - sx, e.clientY - sy);
      },
      up: () => {
        node.classList.remove('lg-held');
        const drop = () => { this.jelly.release(); this.jelly.press(1); };
        const dt = performance.now() - t0, w = BTN_MIN_HOLD - dt;
        if (o.navBar && dt < BAR_TAP_CANCEL) { drop(); this.jelly.scale.set(1); } else if (w > 0) lift = setTimeout(drop, w); else drop();
        if (item) fadeBack(item, fade);
        item = null;
      },
    }, this._ac.signal);
  }
  destroy() { this._lift(); teardown(this, { glasses: [this.glass], jellies: [this.jelly], classes: ['lg-btn', 'lg-prominent', 'lg-held'] }); }
}

export class GlassSlider {
  constructor(node, o = {}) {
    style();
    this.o = { min: 0, max: 1, value: 0.5, step: 0, ...o };
    this.el = node;
    this._ac = new AbortController();
    node.classList.add('lg-slider');
    node.setAttribute('role', 'slider');
    node.tabIndex = 0;
    const track = this.track = el('div', 'lg-track', node);
    this.fill = el('div', 'lg-fill', track);
    // iOS 27 (slider.mp4, slider-dark.mp4): same narrow strong rim and darkened edge as the held toggle knob
    // iOS 27 (out/stop/slider.mp4): no rubber-band lean past the ends; the lens squashes against the
    // end (or when the finger stops) and stretches when it starts moving, see Jelly inertia.
    // Held lens refracts the track/fill layer (RectLayer); fitted on the settled hold of out/stop/slider.mp4.
    const look = o.glass?.inner ? {} : { innerBy: (dark) => (dark ? KNOB_INNER_DARK : []) };
    this.knob = knob(node, { ...look, ...o, glass: { ...KNOB_GLASS, inner: [], lens: SLIDER_LENS, ...o.glass }, jelly: { stretch: 0, pullMax: 0, inertia: SLIDER_INERTIA, press: SLIDER_PRESS, release: SLIDER_RELEASE, ...o.jelly }, knobScale: 57.33 / 37, knobAspect: (37 / 24) / (57.33 / 37) });
    this.layer = new RectLayer();
    this.knob.g.options.overlay = { layer: this.layer, rect: () => { const r = node.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; } };
    this.value = this.o.value;
    // iOS 27 (t-sl-slop, t-sl-s*, t-sl-r-50): only a touch on the knob grabs it; the knob stays put until the finger is
    // ~10 pt away, then every touch sample moves the value by its own dx / trackWidth, from the sample before the
    // one that crossed the slop (slow drags lose ~10 pt, a fast first sample loses nothing). The knob (travel W - 37)
    // trails at ~0.9x the finger.
    let x0 = 0, xp = 0, r0 = 0, live = false, held = false;
    const SLOP = 10;
    drag(node, {
      down: (e) => {
        held = Math.abs(this._ratioAt(e.clientX) - this._ratio()) * (node.clientWidth - 37) < 57.33 / 2;
        if (!held) return;
        x0 = xp = e.clientX; r0 = this._ratio(); live = false;
        this.knob.on(true);
        this.knob.j.track(e.clientX, e.clientY);
      },
      move: (e) => {
        if (!held) return;
        this.knob.j.track(e.clientX, e.clientY);
        if (!live && Math.abs(e.clientX - x0) < SLOP) { xp = e.clientX; return; }
        if (!live) { x0 = xp; live = true; }
        const r = r0 + (e.clientX - x0) / Math.max(node.clientWidth, 1);
        // Past an end the held lens leans toward the finger, saturating at ~7.3 pt (native travel centre 36.4..366.3 pt).
        const over = (r < 0 ? r : r > 1 ? r - 1 : 0) * (node.clientWidth - 37);
        this._lean = Math.sign(over) * 7.3 * (1 - Math.exp(-Math.abs(over) / 6));
        this._setRatio(r, true);
      },
      up: () => { if (!held) return; held = false; this._lean = 0; this._layout(); this.knob.j.release(); this.knob.on(false); },
    }, this._ac.signal);
    node.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
      if (d) { e.preventDefault(); this._setRatio(this._ratio() + d * 0.05, true); }
    }, { signal: this._ac.signal });
    this._ro = new ResizeObserver(() => this._dead || this._layout());
    this._ro.observe(node);
    this._layout();
  }
  _ratioAt(x) {
    const r = this.el.getBoundingClientRect();
    return (x - r.left - 18.5) / Math.max(r.width - 37, 1);
  }
  _ratio() { return (this.value - this.o.min) / (this.o.max - this.o.min); }
  _setRatio(r, emit) {
    r = clamp(r, 0, 1);
    let v = this.o.min + r * (this.o.max - this.o.min);
    if (this.o.step) v = Math.round(v / this.o.step) * this.o.step;
    this.value = v;
    this._layout();
    this.el.setAttribute('aria-valuenow', v);
    if (emit) this.o.onInput?.(v);
  }
  set(v) { this.value = v; this._layout(); }
  destroy() { teardown(this, { glasses: [this.knob.g], jellies: [this.knob.j], nodes: [this.track, this.knob.k], classes: ['lg-slider'] }); }
  _layout() {
    const w = this.el.clientWidth - 37;
    const x = 18.5 + this._ratio() * w;
    this.knob.k.style.left = `${x + (this._lean || 0)}px`;
    this.fill.style.width = `${x}px`;
    this.knob.j.follow(x);
    const cy = this.el.clientHeight / 2;
    const ti = this.el.querySelector('.lg-track');
    const rects = [
      { x: 0, y: cy - 3, w: this.el.clientWidth, h: 6, r: 3, c: getComputedStyle(ti).backgroundColor },
      { x: 0, y: cy - 3, w: x, h: 6, r: 3, c: getComputedStyle(this.fill).backgroundColor },
    ];
    lensLayer(this.knob, rects, x - 19, cy - 12);
    this.layer.draw(this.el.clientWidth, this.el.clientHeight, rects);
    this.knob.g.invalidate();
  }
}

export class GlassToggle {
  constructor(node, o = {}) {
    style();
    this.o = o;
    this.el = node;
    this._ac = new AbortController();
    node.classList.add('lg-toggle');
    node.setAttribute('role', 'switch');
    node.tabIndex = 0;
    this.knob = knob(node, {
      // iOS 27 (toggle-seg.mp4): held knob x1.55 both ways (settled pre-drag frame); narrow strong rim band + darkened edge, background ~2 pt up
      // out/stop/tog.mp4: dragged ~43 pt past an end, the lens follows the finger ~7 pt beyond the track
      // end without stretching (slider lenses stay pinned instead)
      knobScale: 58 / 37, knobAspect: (38.33 / 24) / (58 / 37), ...knobLook(o), ...o,
      glass: { ...KNOB_GLASS, ...o.glass },
      jelly: { press: TOGGLE_PRESS, release: TOGGLE_RELEASE, pullMax: 10, pullShift: 1, pullStretch: 0, ...o.jelly }
    });
    this.layer = new RectLayer();
    this.knob.g.options.overlay = { layer: this.layer, rect: () => { const r = node.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; } };
    this.checked = !!o.checked;
    let x0 = 0, moved = false, start = false;
    drag(node, {
      down: (e) => {
        clearTimeout(this._uh); this._downT = performance.now(); x0 = e.clientX; moved = false; this._xd = false; start = this.checked; this.knob.on(true); this.knob.j.track(e.clientX, e.clientY); },
      move: (e) => {
        this.knob.j.track(e.clientX, e.clientY);
        const dx = e.clientX - x0;
        if (Math.abs(dx) > 4) moved = true;
        // iOS 27 t-tg2-s3..s70 (slow drags from touch-down): the knob chases (start ? 22 : 0) + 1.03 dx pt through TOGGLE_FOLLOW
        // (rms .12 pt); past an end it rubber-bands 9.05 (1 - e^(-o/20.35)) pt, o = target overshoot (s30/45/70/-25, resid < .2 pt)
        const x = (start ? 22 : 0) + dx * TOGGLE_FOLLOW.gain;
        const o = x < 0 ? x : x > 22 ? x - 22 : 0;
        this._follow(clamp(x, 0, 22) + Math.sign(o) * 9.05 * (1 - Math.exp(-Math.abs(o) / 20.35)));
      },
      up: (e) => {
        this.knob.j.release();
        // a drag that never carried the knob past the middle is a tap: release flips (t-tg-r-fast, t-tg2-r-half, l-over);
        // once it crossed, the side at release wins (t-tg2-r-back)
        const p = moved && this._xd ? parseFloat(node.dataset.p) > 0.5 : !this.checked;
        this.setChecked(p, true);
        // t-tg2-tap: a 52 ms tap keeps the lens lifted until ~.26 s after touch-down; t-tg2-r6: a long drag drops it at touch end
        // t-tg-int1/2: a second tap inside that window keeps the lens lifted (re-pressed) and restarts it
        this._uh = setTimeout(() => this._dead || this.knob.on(false), Math.max(0, 262 - (performance.now() - this._downT)));
      },
    }, this._ac.signal);
    node.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.setChecked(!this.checked, true); } }, { signal: this._ac.signal });
    this.setChecked(this.checked);
  }
  _pos(p) {
    this.el.dataset.p = p;
    this.knob.k.style.left = `${20.5 + p * 22 + (this._lean || 0)}px`;
    this.el.classList.toggle('lg-checked', p > 0.5);
    const rects = [{ x: 0, y: 0, w: 63, h: 28, r: 14, c: p > 0.5 ? '#34c759' : this.el.closest('.lg-dark') ? 'rgba(240,240,245,.27)' : 'rgba(0,0,0,.1)' }];
    lensLayer(this.knob, rects, 2 + p * 22, 2);
    this.layer.draw(this.el.clientWidth, this.el.clientHeight, rects);
    this.knob.g.invalidate();
  }
  setChecked(v, emit) {
    const was = this.checked;
    this.checked = v;
    this.el.setAttribute('aria-checked', v);
    const to = v ? 1 : 0, tok = this._st = (this._st || 0) + 1;
    if (emit) this._slide(to, tok); else { this._lean = 0; this._pos(to); }
    if (emit && was !== v) { this.knob.j.impulse(v ? 900 : -900); this.o.onChange?.(v); }
  }
  _follow(tx) {
    this._tx = tx;
    if (this._fTok === this._st) return;
    const tok = this._fTok = this._st = (this._st || 0) + 1, S = TOGGLE_FOLLOW, om = 2 * Math.PI / S.response;
    let last = null;
    this._fv = 0;
    const step = (t) => {
      if (tok !== this._st || this._dead) return;
      let x = (parseFloat(this.el.dataset.p) || 0) * 22 + (this._lean || 0);
      for (let h = last == null ? 0 : Math.min((t - last) / 1000, 0.05); h > 0; h -= 1 / 480) {
        const q = Math.min(h, 1 / 480);
        this._fv += (om * om * (this._tx - x) - 2 * S.damping * om * this._fv) * q;
        x += this._fv * q;
      }
      last = t;
      const p = clamp(x / 22, 0, 1);
      this._lean = x - p * 22;
      if ((p > 0.5) !== this.checked) this._xd = true;
      this._pos(p);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // iOS 27 t-tg2-tap: after touch end the knob slides from where it is through a spring (fit rms .11 pt)
  _slide(to, tok) {
    const S = TOGGLE_SLIDE, om = 2 * Math.PI / S.response, t0 = performance.now() + S.delay * 1000;
    let p = (parseFloat(this.el.dataset.p) || 0) + (this._lean || 0) / 22, v = (this._fv || 0) / 22, last = null;
    this._fv = 0;
    const step = (t) => {
      if (tok !== this._st || this._dead) return;
      if (t >= t0) {
        for (let h = Math.min((t - (last ?? t0)) / 1000, 0.05); h > 0; h -= 1 / 480) {
          const q = Math.min(h, 1 / 480);
          v += (om * om * (to - p) - 2 * S.damping * om * v) * q;
          p += v * q;
        }
        last = t;
      }
      if (Math.abs(to - p) < 1e-4 && Math.abs(v) < 1e-3) { this._lean = 0; return this._pos(to); }
      const c = clamp(p, 0, 1);
      this._lean = (p - c) * 22;
      this._pos(c);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  destroy() { teardown(this, { glasses: [this.knob.g], jellies: [this.knob.j], nodes: [this.knob.k], classes: ['lg-toggle', 'lg-checked'] }); }
}

// Shared sliding-selection logic for segmented controls and tab bars.
class Selector {
  constructor(node, o, cls, pillCls, glassOpts) {
    style();
    this.o = o;
    this.el = node;
    this._cls = cls;
    this._ac = new AbortController();
    node.classList.add(cls);
    this.buttons = (o.items || []).map((label, i) => {
      const b = el('button', '', node);
      b.innerHTML = typeof label === 'string' ? label : label.html;
      b.type = 'button';
      return b;
    });
    this.pill = el('div', pillCls, node);
    this.pill.style.zIndex = '0';
    this.pg = new Glass(this.pill, { radius: 'capsule', overflow: 24, ...glassOpts });
    this.jelly = new Jelly(this.pg, { stretch: 0.0009, ...o.jelly });
    // iOS 27 press lens: a Clear glass bubble over the items; whatever it covers is shown in
    // the selected style (a clipped copy of the row kept aligned under the moving lens).
    this.lens = el('div', 'lg-lens', this.pill);
    this.ghost = el('div', 'lg-ghost', this.lens);
    this.buttons.forEach((b) => { const c = b.cloneNode(true); c.classList.add('lg-sel'); c.tabIndex = -1; this.ghost.append(c); });
    this.ghost.setAttribute('aria-hidden', 'true');
    // iOS refracts the selected-style row through the lens rim; the DOM ghost is only the CSS fallback
    if (o.refractRow) {
      this.row = el('div', 'lg-ghost', node);
      this.buttons.forEach((b) => { const c = b.cloneNode(true); c.classList.add('lg-sel'); c.tabIndex = -1; this.row.append(c); });
      this.row.setAttribute('aria-hidden', 'true');
      Object.assign(this.row.style, { opacity: '0', left: '0', top: '0' });
      const layer = new DomLayer(this.row, () => this.pg.invalidate(), (o.magnify ?? 1.04) * 1.05 * 1.5);
      this.pg.options.overlay = { layer, rect: () => { const r = this.ghost.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; } };
    }
    const mag = o.magnify ?? 1.04;
    this.jelly.onFrame = (j) => {
      const sx = j.sx.value * j.scale.value * (j.ssx ?? 1), sy = j.sy.value * j.scale.value * j.popY * (j.ssy ?? 1);
      this.lens.style.transform = `translate(${j.x.value + j.sdx}px,${j.y.value}px) scale(${sx},${sy})`;
      this.lens.style.opacity = Math.max(0, Math.min(1, j.opacity.value)).toFixed(3);
      const lift = (o.lift ?? 0) * Math.max(0, Math.min(1, j.opacity.value));
      // magnification grows with the lens, so the row meets the real items when the lens fades out
      const m = 1 + (mag - 1) * Math.max(0, Math.min(1, j.opacity.value));
      this.ghost.style.transform = `translate(${-(j.x.value + j.sdx) / sx}px,${(-j.y.value - lift) / sy}px) scale(${m / sx},${m / sy})`;
      if (this.pg.options.overlay?.layer.used) this.ghost.style.visibility = 'hidden';
      // the refracted row replaces the items under the lens, so a half-transparent lens would show both
      // fades from the selected capsule tone (same as its CSS backdrop-filter) without going see-through
      // keep the lens above the items until it has faded, or the items show on top of their refracted copy
      if (this.row) this.pill.style.zIndex = this.pill.classList.contains('lg-on') || j.opacity.value > 0.004 ? '2' : '0';
      if (this.row) this.pg.options.fade = this.pg.el.closest('.lg-dark') ? [0.764, 1.167] : [0.798, 1.423];
    };
    this.index = o.index ?? 0;
    this.pos = this.index;
    let dragging = false, moved = false, x0 = 0, hit = 0, t0 = 0;
    this._tok = 0;
    drag(node, {
      down: (e) => {
        // iOS 27 (out/stop/tab3.mp4): pressing any item glides the lens to it, and it can be dragged from there
        const i = this._at(e.clientX);
        clearTimeout(this._uh); t0 = performance.now();
        dragging = true; moved = false; x0 = e.clientX; hit = i;
        this._tapTo = null;
        if (o.tapGlide && i !== (this._gl ? this._gto : Math.round(this.pos))) { this._tapTo = i; return; }
        this._keepLift();
        // iOS: the lens reaches a pressed item ~70 ms after touch-down (out/fx/n-press.mp4)
        this.jelly.kyScale = 1;
        if (i !== Math.round(this.pos)) this._go(i, 75);
        this._f0 = this._float(e.clientX); this._f0p = i; this._ftg = i;
        this._press(true);
        this._touch?.(e);
        this.jelly.track(e.clientX, e.clientY);
      },
      move: (e) => {
        this.jelly.track(e.clientX, e.clientY);
        this._touch?.(e);
        if (!dragging) return;
        if (!moved && Math.abs(e.clientX - x0) < 4) return;
        moved = true;
        if (this._tapTo != null) { const j = this._tapTo; this._tapTo = null; this._keepLift(); this._press(true); this._go(j, 75); }
        this._tok++;
        if (this._dragIn) { this.jelly.o.inertia = this._dragIn; this.jelly.shiftDir = null; }
        const n = this.buttons.length - 1, F = o.follow;
        const f = F ? this._f0p + F.gain * (this._float(e.clientX) - this._f0) : this._float(e.clientX);
        if (F) this._follow(clamp(f, 0, n)); else this._place(clamp(f, 0, n));
        const w = (this.el.clientWidth - this._pad * 2) / this.buttons.length;
        this.jelly.pull((f < 0 ? f : f > n ? f - n : 0) * w, 0);
      },
      up: (e) => {
        if (!moved && this._tapTo != null) { const j = this._tapTo; this._tapTo = null; this.index = j; o.onChange?.(j); return this._tapGlide(j); }
        this.jelly.release();
        // select() -> _go() stops the follow (and with o.settle carries its motion into the release)
        if (!moved) this._fl = false;
        this.select(moved ? Math.round(o.follow ? this._ftg : this.pos) : hit, true);
        const w = moved || !o.tapHold ? 0 : o.tapHold - (performance.now() - t0);
        if (w > 0) this._uh = setTimeout(() => this._press(false), w); else this._press(false);
      },
    }, this._ac.signal);
    this._ro = new ResizeObserver(() => this._dead || this._place(this.pos));
    this._ro.observe(node);
    this._place(this.pos);
  }
  _press() {}
  destroy() {
    clearTimeout(this._uh); clearTimeout(this._dropT);
    this.pg.options.overlay?.layer.destroy?.();
    teardown(this, { glasses: [this.pg, this.bar], jellies: [this.jelly, this.barJelly], nodes: [...this.buttons, this.pill, this.row], classes: [this._cls] });
  }
  get _pillOut() { return 0; }
  _lift(v) { this.pill.style.zIndex = v ? '2' : '0'; }
  _float(x) {
    // iOS: the finger is tracked in the bar's unscaled layout, so while the held bar is grown ~4% the lens
    // runs ahead of the finger away from the bar centre (out/fx/n-press.mp4, 42 pt drag: +4.5 pt)
    const r = this.el.getBoundingClientRect(), ow = this.el.offsetWidth || r.width;
    const left = r.left + (r.width - ow) / 2;
    const w = (ow - this._pad * 2) / this.buttons.length;
    return (x - left - this._pad) / w - 0.5;
  }
  _at(x) { return clamp(Math.round(this._float(x)), 0, this.buttons.length - 1); }
  _place(p) {
    this.pos = p;
    const w = (this.el.clientWidth - this._pad * 2) / this.buttons.length;
    const out = this._pillOut;
    this.pill.style.width = `${w + out * 2}px`;
    this.pill.style.transform = `translateX(${p * w - out}px)`;
    this.jelly.follow(p * w);
    const h = this.pill.offsetHeight;
    Object.assign(this.ghost.style, { left: `${-p * w + out - 1.5}px`, top: '-2.25px', width: `${w * this.buttons.length}px`, height: `${h}px`, transformOrigin: `${p * w + w / 2}px ${h / 2}px` });
    if (this.row) Object.assign(this.row.style, { width: `${w * this.buttons.length}px`, height: `${h}px` });
    this.buttons.forEach((b, i) => b.classList.toggle('lg-sel', i === Math.round(p)));
    this._onSel?.();
    this.pg.invalidate();
  }
  select(i, emit) {
    this.index = i;
    this._go(i);
    if (emit) this.o.onChange?.(i);
  }
  // o.follow (iOS 27 t-tb-r-slow, t-sg-r-slow): while dragged the lens chases the finger through an overdamped
  // spring after a short latency, moving `gain` x the finger (fit rms 0.3 pt on the tab bar).
  _follow(x) {
    const F = this.o.follow, now = performance.now();
    (this._fq ||= []).push({ t: now + (F.delay ?? 0) * 1000, x });
    if (this._fl) return;
    this._fl = true; this._fp = this.pos; this._fv = 0;
    const om = 2 * Math.PI / F.response;
    let last = now;
    const step = (t) => {
      if (!this._fl || this._dead) { this._fq = []; return; }
      while (this._fq.length && this._fq[0].t <= t) this._ftg = this._fq.shift().x;
      let h = Math.min((t - last) / 1000, 0.05); last = t;
      while (h > 0) { const q = Math.min(h, 1 / 480); this._fv += (om * om * (this._ftg - this._fp) - 2 * F.damping * om * this._fv) * q; this._fp += this._fv * q; h -= q; }
      this._place(this._fp);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // o.glide (iOS 27 t-tb-tap): a tapped selection glides on a spring that starts ~60 ms after touch-down, and the
  // lens widens with its smoothed speed, w x exp(stretch |v|) (h unchanged), on top of the inertial strain.
  _glide(i, w, G = this.o.glide) {
    if (this._gl && this._gto === i) return;
    const tok = ++this._tok, om = 2 * Math.PI / G.response, t0 = performance.now() + (G.delay ?? 0) * 1000;
    const was = this._gl; this._gl = true; this._gto = i; this._gtok = tok;
    // iOS keeps the squashed lens shifted forward (+4-6 pt past the tab) until the strain recovers; the shift must not flip
    // with the overshoot's small return velocity (that jumped the lens 7.6 pt)
    const gi = G.inertia ?? this.o.glideInertia;
    if (gi) { this._dragIn ??= this.jelly.o.inertia; this.jelly.o.inertia = gi; this.jelly.shiftDir = Math.sign(i - this.pos) || null; }
    // a new tap mid-glide retargets the running spring (t-tb-int2/int31: velocity kept, same spring)
    let p = this.pos, v = was ? this._gv ?? 0 : (G.v0 ?? 0) * (i - p), f = 0, last = performance.now();
    const step = (t) => {
      if (tok !== this._tok || this._dead) { if (this._gtok === tok) { this._gl = false; this.jelly.gx = 1; } return; }
      const dt = Math.min((t - last) / 1000, 0.05); last = t;
      if (t >= t0) for (let h = dt; h > 0; h -= 1 / 480) { const q = Math.min(h, 1 / 480); v += (om * om * (i - p) - 2 * G.damping * om * v) * q; p += v * q; }
      f += (v * w - f) * Math.min(1, dt / G.tau);
      this.jelly.gx = Math.exp(G.stretch * Math.abs(f));
      if (t >= t0 && Math.abs(i - p) < 1e-3 && Math.abs(v) < 1e-2 && Math.abs(f) < 0.5) { this._gl = false; this.jelly.gx = 1; this._place(i); return; }
      this._gv = v;
      this._place(p);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // o.tapGlide (iOS 27 t-sg-tq1..4, deterministic for any hold): a tap on another segment does nothing until touch-up, then
  // the pill lifts on its press spring, glides there and drops again tapGlide.lift s later, strained by its own motion.
  // A tap that retargets the glide while that lift is still held only retargets it: the drop keeps the first tap's
  // schedule (t-sg-rv40/80: no re-lift, h falls at E1 + ~.23 s); once the drop has begun the next glide lifts again (rv150+)
  _tapGlide(i) {
    const T = this.o.tapGlide, w = (this.el.clientWidth - this._pad * 2) / this.buttons.length;
    clearTimeout(this._uh);
    this._uh = setTimeout(() => {
      // within ~20 ms of the drop counts as dropping (rv150-2 re-lifts, rv80-1 at 44 ms does not); timers fire late
      const held = this._dropT != null && this._dropAt - performance.now() > 20;
      if (!held) { this._keepLift(); this._press(true); }
      this._glide(i, w, { ...T, delay: 0 });
      if (!held) {
        this._dropAt = performance.now() + T.lift * 1000;
        this._dropT = setTimeout(() => { this._dropT = null; this.jelly.release(); this._press(false); }, T.lift * 1000);
      }
    }, T.delay * 1000);
  }
  _keepLift() { clearTimeout(this._dropT); this._dropT = null; }
  // o.settle: released mid-follow, the lens keeps the follow spring's position and velocity and springs to segment i
  _settle(i) {
    const S = this.o.settle, tok = ++this._tok, om = 2 * Math.PI / S.response;
    let p = this._fp ?? this.pos, v = this._fv ?? 0, last = performance.now();
    const step = (t) => {
      if (tok !== this._tok || this._dead) return;
      for (let h = Math.min((t - last) / 1000, 0.05); h > 0; h -= 1 / 480) { const q = Math.min(h, 1 / 480); v += (om * om * (i - p) - 2 * S.damping * om * v) * q; p += v * q; }
      last = t;
      if (Math.abs(i - p) < 1e-4 && Math.abs(v) < 1e-3) return this._place(i);
      this._place(p);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  _go(i, dur = 320) {
    const fl = this._fl;
    this._fl = false;
    const from = this.pos;
    if (from === i && !this._gl) return;
    const w = (this.el.clientWidth - this._pad * 2) / this.buttons.length;
    if (this.o.glide) return this._glide(i, w);
    if (fl && this.o.settle) return this._settle(i);
    const start = performance.now();
    const tok = ++this._tok;
    this.jelly.impulse((i - from) * w * 6);
    const step = (t) => {
      const k = Math.min((t - start) / dur, 1);
      const e = dur < 100 ? k * k * (3 - 2 * k) : 1 - Math.pow(1 - k, 3) * (1 - 1.6 * k * (1 - k));
      if (tok !== this._tok || this._dead) return;
      this._place(from + (i - from) * e);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

export class GlassSegmented extends Selector {
  constructor(node, o = {}) {
    // iOS 27 (toggle-seg.mp4): the held segment is the same clear, untinted lens as a held knob,
    // x1.23 wide and x1.56 tall, with the labels under it at their normal size.
    // Its rim samples outward (a narrow ~8 pt band folding in what lies up to ~10 pt beyond the edge, darkened) and the
    // label rides ~2 pt up while held; the background inside shows ~3% wider and ~2 pt lower.
    super(node, { magnify: 1, lift: 0, refractRow: true, follow: SEG_FOLLOW, settle: SEG_SETTLE, tapGlide: SEG_TAP, ...o }, 'lg-seg', 'lg-pill', {
      variant: 'knob', opacity: 0, refraction: -70, lens: { aMax: -3, aK: 1, b0: 6, bK: 0, zoom: 0.03, dy: -2 },
      inner: [{ mode: 'multiply', color: [0.7, 0.7, 0.7], offset: [0, 0], blur: 10, spread: 0 }], lensDispersion: 0.6, ...o.glass
    });
    // out/stop/seg.mp4: held 139x45 pt; ~+4% wide while moving, squashes -5.5% w / +6% h ~0.38 s after it
    // stops (leading edge in place); dragged ~42 pt past the end it follows the finger ~5 pt, no stretch.
    this.jelly.configure({ press: SEG_PRESS, release: SEG_RELEASE, stretch: 0, inertia: SEG_INERTIA, pullMax: 13, pullShift: 1, pullStretch: 0, ...o.jelly });
  }
  // iOS 27 (t-sg-*): segments are W/n wide (pill centres 83/201/319 on a 354 pt control), the capsule is inset 2 pt inside its segment.
  get _pad() { return 0; }
  get _pillOut() { return -2; }
  _press(v) { this._lift(v); this.pill.classList.toggle('lg-on', v); this.jelly.press(v ? 138 / 114 : 1, v ? 1 : 0, (44 / 28) / (138 / 114)); }
}

const IDENTITY9 = [0, 32, 64, 96, 128, 159, 191, 223, 255];

// iOS 27 draws the selected tab's glyph and label through a vibrant colour matrix over the pill, so their colour follows
// the backdrop (pattern light (0,124,239), blobs (0,97,205)). CALIBRATED: least squares of tabbar-{pattern,blobs}-d*.png glyph
// cores against the pill pixels beside them (rms .003 light, .005 dark). Chromium only (backdrop-filter: url()); else flat.
const TAB_VIB = {
  light: '-.019 -.042 .016 0 .034  .146 -.012 .033 0 .337  .249 .117 -.014 0 .643  0 0 0 1 0',
  dark: '.059 .373 .284 0 -.077  .067 .394 .282 0 .479  .022 .056 -.012 0 .969  0 0 0 1 0',
};
const xmlEsc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function tabVibrant(bar, scheme) {
  if (!globalThis.chrome || typeof document === 'undefined') return;
  if (!document.getElementById('lg-tabvib-light')) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true');
    s.style.position = 'absolute';
    s.innerHTML = Object.entries(TAB_VIB).map(([k, v]) => `<filter id="lg-tabvib-${k}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${v}"/></filter>`).join('');
    document.body.append(s);
  }
  const f = `url(#lg-tabvib-${scheme === 'dark' || bar.el.closest('.lg-dark') ? 'dark' : 'light'})`;
  for (const b of bar.buttons) {
    b._vib?.remove(); b._vib = null; b.classList.remove('lg-vib');
    if (!b.classList.contains('lg-sel')) continue;
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b);
    if (!r.width) continue;
    const parts = [];
    for (const n of b.childNodes) {
      if (n.nodeType === 1 && n.tagName.toLowerCase() === 'svg') {
        const q = n.getBoundingClientRect();
        parts.push(`<svg x="${q.left - r.left}" y="${q.top - r.top}" width="${q.width}" height="${q.height}" viewBox="${n.getAttribute('viewBox') ?? `0 0 ${q.width} ${q.height}`}" overflow="visible" color="#000" fill="#000">${n.innerHTML}</svg>`);
      } else if (n.nodeType === 3 && n.textContent.trim()) {
        const g = document.createRange(); g.selectNodeContents(n); const q = g.getBoundingClientRect();
        // SVG text-before-edge sits 1/3 pt below the HTML line box in Chromium (calibrated against the DOM labels)
        parts.push(`<text x="${q.left - r.left}" y="${q.top - r.top - 0.33}" dominant-baseline="text-before-edge" font-family="system-ui,-apple-system,sans-serif" font-size="${cs.fontSize}" font-weight="${cs.fontWeight}">${xmlEsc(n.textContent.trim())}</text>`);
      }
    }
    const url = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${r.width}" height="${r.height}">${parts.join('')}</svg>`)}")`;
    const v = document.createElement('span');
    v.setAttribute('aria-hidden', 'true');
    Object.assign(v.style, { position: 'absolute', inset: '0', pointerEvents: 'none', backdropFilter: f, webkitBackdropFilter: f, maskImage: url, webkitMaskImage: url, maskSize: '100% 100%', webkitMaskSize: '100% 100%', maskRepeat: 'no-repeat', webkitMaskRepeat: 'no-repeat' });
    b.append(v); b._vib = v; b.classList.add('lg-vib');
  }
}

export class GlassTabBar extends Selector {
  // Rest selection pill (layer dump jelly/tb-static-full*.txt): CABackdropLayer at scale .25, gaussianBlur 2, colorMatrix =
  // Rec.709 saturate(1.062) x1.13 - .2 light, saturate(1.379) x.87 - .07 dark -> exactly brightness / saturate / contrast in CSS (brightness first: CSS clamps between steps, CA does not).
  constructor(node, o = {}) {
    // iOS 27: the pressed tab becomes a lens of the bar's own material (frosted, no rainbow) that
    // overhangs the bar and shows the tab ~1.25x magnified; the bar itself grows ~3% with its content.
    // The lens shows the rendered bar under it unblurred and untoned (the bar's reflected rim text stays
    // sharp inside it, out/stop/tab2.mp4 held frame), with a narrow refracting rim.
    super(node, { magnify: 1.161, refractRow: true, follow: TAB_FOLLOW, glide: TAB_GLIDE, glideInertia: TAB_GLIDE_INERTIA, tapHold: TAB_TAP_HOLD, ...o }, 'lg-tabbar', 'lg-tabpill', {
      variant: 'small', opacity: 0, scheme: o.scheme ?? 'light', blur: 0, tone: { small: IDENTITY9, large: IDENTITY9, sat: 1 }, lensDispersion: 0.6,
      // iOS held lens rim shows what is just outside it squeezed in (bar bottom line loops into the bottom rim,
      // page red above the bar into the top rim): negative A samples outward. Fit to out/fx/nh-4.png (held Radio).
      lens: { aMax: -4, aK: 1, b0: 32, bK: 0, zoom: 0.03, dy: -2, bottom: 1.6, edgeBlur: [3, 3] }, ...o.glass,
    });
    // probe-lv: thin lines show through the iOS bar as a sharp dip (~0.5 pt wide, 13% of a 0.5 pt blur) over the wide blur
    // iOS 27 GPU (research inject/tb0.log, tb1.log): the 360 x 62 bar is glass_background_sdf_cr_lpf with the button/search inputs
    // scaled by h / 48 (inner -31 / 15.5, bleed 21.7, blur_dist -31) except outer refraction, which stays 16 / 16.
    const barAp = o.apple === false ? undefined : Object.assign(appleButton(node.offsetHeight || 62, o.scheme === 'dark'), { outerAmount: 16, outerHeight: 16 });
    this.bar = new Glass(node, { scheme: o.scheme ?? 'light', variant: 'small', radius: 'capsule', overflow: 20, glow: 0, lift: 11, ...(barAp ? { apple: barAp } : { lens: { aMax: 23, aK: 1, b0: 18.5, bK: 0, bMax: 18.5, bottom: 0 }, sharp: [20, 2, 0.5, 0.13, 0.13], ...(o.scheme === 'dark' ? { toneSat: 1.25 } : {}) }), ...o.barGlass });
    // out/stop/tab2+tab3.mp4: while the lens is held the bar grows x1.042 about its centre with its items
    // (Browse-Search 506.6 -> 527.6 px), follows a finger outside it by ~3 pt and springs back on release.
    // t-tb-up.bar: finger 96 pt above the held bar -> bar 370.05 x 65.14 (held 374.14 x 64.43), up .76 pt; the lens only rides the bar
    this.barJelly = new Jelly(this.bar, { content: true, pullMax: 0.78, pullShift: 0.5, pullStretch: 0.89, pullCross: 1 });
    if (o.vibrant !== false) {
      this._onSel = () => { const i = this.buttons.findIndex((b) => b.classList.contains('lg-sel')); if (i !== this._vibIdx) { this._vibIdx = i; tabVibrant(this, o.scheme); } };
      document.fonts?.ready.then(() => { this._vibIdx = -2; this._onSel(); });
    }
    // iOS 27 (out/stop/tab2.mp4): held lens 73.7 pt tall; ~0.28 s after the press it pops to 83 pt
    // (peak at 0.48 s, back by 0.85 s, no undershoot); a quick tap ends before the pop. After a drag
    // stops it pops again (~+7%, peak ~0.45 s after the stop).
    // iOS 27 layer dumps (t-tb-hold, t-tb-up): lens 98x54 -> 118.48x72.75; width resp .328 z .729 v0 1.4, height overdamped
    // (.222, z 1.12) and ~55 ms later, no pop while held. Release: width .249 z 1.02, height .282 z .86 (~30 ms late).
    // Bar 360x62 -> x1.039 both axes (.313, z .628), back with .361 z .609 (~27 ms late). Fit max err < 0.025.
    // Motion strain is inertial (t-tb-r-fast/slow): ln(w/w_held) kicked by lens velocity changes, k .00266, period .905,
    // z .57, ~0.1 s late, ln h = -1.68 ln w (fit rms .004). Steady motion barely stretches; stopping squashes.
    this.jelly.configure({ press: TAB_PRESS, release: TAB_RELEASE, stretch: 0, inertia: { k: 0.00266, period: 0.9054, zeta: 0.5696, delay: 0.1, max: 0.12, log: true, ky: 1.68 }, pullMax: 6.4, pullGain: [1, 0], pullShift: 1, pullStretch: 0 });
    this.barJelly.configure({ press: TAB_BAR_PRESS, release: TAB_BAR_RELEASE });
  }
  _touch(e) {
    this.barJelly.touch(e.clientX, e.clientY);
    const r = this.el.getBoundingClientRect();
    const out = (v, a, b) => (v < a ? v - a : v > b ? v - b : 0);
    this.barJelly.pull(out(e.clientX, r.left, r.right), out(e.clientY, r.top, r.bottom));
  }
  // iOS 27 bar: items inset 10.7 pt from the ends (item pitch 84.65 pt from glyph centres), the selection capsule overhangs its item by 6 pt.
  get _pad() { return 10.7; }
  get _pillOut() { return 6.675; }
  _press(v) {
    this._lift(v);
    this.pill.classList.toggle('lg-on', v);
    // held lens 113 x 73.7 pt (tab2/tab3.mp4: chord of the cap above the bar + bbox height), incl. the bar's own x1.03
    // iOS (out/fx/n-press.mp4): the lens is gone ~0.15 s after release, the capsule settles by ~0.23 s
    Object.assign(this.jelly.opacity, springFromResponse(v ? 0.3 : 0.12, v ? 0.7 : 1));
    this.jelly.press(v ? 118.48 / 98 : 1, v ? 1 : 0, (72.75 / 54) / (118.48 / 98));
    this.barJelly?.press(v ? 1.0393 : 1);
    if (!v) this.barJelly?.release();
  }
}

// iOS 27 Control Center-style level bar (reference/ios-app SCREEN=cc, t-cc-lum): 144x176 continuous rect r 40,
// pressed 148.5x181.81 with separate width/height springs, value follows vertical drag.
// glass_background inputs of the iOS 27 Control Center module (one SDF-field pass for its buttons and level
// bars), read from the GPU in the simulator, light and dark. Lengths follow the 64 pt button: -0.5 m, 0.25 m, ...
// Source at 2/3 pt with blur radii x4 (same physical blur as 8/3 pt texels): calibrated on the static CC frames.
export function appleControlCenter(dark) {
  return {
    preBlur: 0, innerAmount: -32, innerHeight: 16, outerAmount: 36, outerHeight: 28.8, refractionBand: [-1, 0], refractionOpacity: 0.6,
    blurRadius: 16, texel: 2 / 3, blurAlpha: [2 / 3, 1 / 3, -1 / 6, -0.5], blurDist: [-32, -1, 0, 0],
    bleedAmount: 50.4, bleedHeight: 50.4, bleedBlur: 20.16, bleedOpacity: dark ? 2 / 3 : 0.4167, bleedBand: [1, 0], bleedDarken: dark ? [-1, 1] : [1, 0],
    faceMatrix: dark ? [1.236, -0.2146, -0.02156, 0.125, -0.06378, 1.086, -0.02168, 0.125, -0.06384, -0.2145, 1.278, 0.125] : [0.8633, -0.3262, -0.03284, 0.52, -0.09692, 0.6338, -0.03296, 0.52, -0.09698, -0.3262, 0.9272, 0.52],
    bleedMatrix: dark ? [0.8672, -0.447, -0.04504, 0.125, -0.1328, 0.5532, -0.04514, 0.125, -0.1329, -0.447, 0.9551, 0.125] : [0.9663, -0.7866, -0.07935, 0.8999, -0.2339, 0.4133, -0.07947, 0.8999, -0.2339, -0.7866, 1.12, 0.8999],
    maxLumaComplement: dark ? 0.65 : 0.06, faceOpacity: 1, blurFill: dark ? [25.6, 0, 0.9, 0.5] : [25.6, 0.9, 0, 0.5],
    shadowOpacity: dark ? 0.5067 : 0.34, shadowFaceOpacity: 0.3, shadowRadius: 20.67, shadowOffset: [0, 0],
    ringOffset: [0, 0], ringWidth: 4, ringRadius: 5, ringOpacity: 0.06, clamp: dark ? 1.12868 : 1.03078,
    rimDir: [1, 0], rimHeight: 0.5333, rimSpread: dark ? 0.2588 : -0.2756, rimAmount: 0.5, rimOffset: -0.5333, rimBias: -0.3, rimExtension: 1, rimBiasCorrection: 1,
  };
}
const LEVEL_PRESS = { response: 0.3018, damping: 0.6096, v0: -9.67, h: { response: 0.2691, damping: 0.6853, v0: -4.87, delay: 0.0188 } };
const LEVEL_RELEASE = { response: 0.3507, damping: 0.6196, v0: -3.54, delay: 0.0059, h: { response: 0.3506, damping: 0.6192, v0: -3.54, delay: 0.0059 } };
export class GlassLevel {
  constructor(node, o = {}) {
    style();
    this.o = { value: 0.5, radius: 40, ...o };
    this.el = node;
    this._ac = new AbortController();
    // the icon is vibrant (iOS 27 vibrantColorMatrix, layer dump): 0.489 x what is under it + (0.056, 0.056, 0.075),
    // dark 0.493 x + (0.557, 0.557, 0.577); multiply then plus-lighter copies give exactly that.
    node.classList.add('lg-level');
    node.setAttribute('role', 'slider');
    node.tabIndex = 0;
    this.fill = el('div', 'lg-level-fill', node);
    if (o.icon) this.fill.insertAdjacentElement('afterend', Object.assign(document.createElement('div'), { className: 'lg-level-icon', innerHTML: `<span>${o.icon}</span><span>${o.icon}</span>` }));
    this.glass = new Glass(node, { variant: 'regular', radius: this.o.radius, overflow: 24, ...o.glass });
    this.jelly = new Jelly(this.glass, { content: true, stretch: 0, pullMax: 0, press: LEVEL_PRESS, release: LEVEL_RELEASE, ...o.jelly });
    const W = node.offsetWidth || 144, H = node.offsetHeight || 176;
    let y0 = 0, v0 = 0;
    drag(node, {
      down: (e) => { y0 = e.clientY; v0 = this.value; this.jelly.press(148.5 / 144, undefined, (181.81 / 176) / (148.5 / 144)); },
      move: (e) => this.setValue(v0 - (e.clientY - y0) / H, true),
      up: () => this.jelly.press(1),
    }, this._ac.signal);
    void W;
    this.setValue(this.o.value);
  }
  get value() { return this._v; }
  setValue(v, emit) {
    this._v = clamp(v, 0, 1);
    this.fill.style.height = `${this._v * 100}%`;
    this.el.setAttribute('aria-valuenow', this._v.toFixed(2));
    if (emit) this.el.dispatchEvent(new CustomEvent('input', { detail: this._v }));
  }
  destroy() { teardown(this, { glasses: [this.glass], jellies: [this.jelly], classes: ['lg-level'] }); }
}

// iOS 27 Stepper (reference/shots/controls-pattern, jelly/ctl-static.txt): a flat 92.67 x 32 capsule, not glass. Fill solved
// against the background: light 0.915 x bg + (4, 5, 6), dark 0.923 x bg + 17; a 0.67 x 23.67 pt divider at 46 pt; 13 pt glyphs,
// 1.67 pt strokes, centred 22.8 pt from each end. Held (simulator screenshots, both themes): the pressed half under the glyph is
// exactly bg - 20/255 per channel (fit slope 1.00), clipped to the capsule; done as difference / plus-lighter / difference.
const STEP_GLYPH = (plus) => `<svg width="13" height="13" viewBox="0 0 13 13" stroke="currentColor" stroke-width="1.67"><path d="M0 6.5h13${plus ? 'M6.5 0v13' : ''}"/></svg>`;
export class GlassStepper {
  constructor(node, o = {}) {
    style();
    this.o = { value: 0, min: -Infinity, max: Infinity, step: 1, ...o };
    this.el = node; this.value = this.o.value;
    node.classList.add('lg-stepper');
    node.innerHTML = `<s style="border-radius:16px 0 0 16px"><u></u><u></u><u></u></s><s style="border-radius:0 16px 16px 0"><u></u><u></u><u></u></s><button aria-label="Decrement">${STEP_GLYPH(false)}</button><i></i><button aria-label="Increment">${STEP_GLYPH(true)}</button>`;
    [this.dec, this.inc] = node.querySelectorAll('button');
    this.dec.addEventListener('click', () => this.set(this.value - this.o.step));
    this.inc.addEventListener('click', () => this.set(this.value + this.o.step));
    this._hl = node.querySelectorAll('s');
    [this.dec, this.inc].forEach((b, i) => {
      b.addEventListener('pointerdown', () => this.press(i, true));
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => this.press(i, false));
    });
    this._sync();
  }
  set(v) {
    v = Math.min(this.o.max, Math.max(this.o.min, v));
    if (v === this.value) return;
    this.value = v; this._sync(); this.o.onChange?.(v);
  }
  press(i, on) { this._hl[i].classList.toggle('lg-on', on && ![this.dec, this.inc][i].disabled); }
  _sync() { this.dec.disabled = this.value <= this.o.min; this.inc.disabled = this.value >= this.o.max; }
  destroy() { this.el.classList.remove('lg-stepper'); this.el.innerHTML = ''; }
}

// iOS 27 ProgressView: 4 pt capsule; track systemFill rgba(120,120,128, .2 light / .36 dark), tint (0,135,252) / (0,144,252),
// all solved from the reference frames.
export class GlassProgress {
  constructor(node, o = {}) {
    style();
    this.el = node; node.classList.add('lg-progress');
    this.bar = document.createElement('b'); node.append(this.bar);
    this.set(o.value ?? 0);
  }
  set(v) { this.value = Math.min(1, Math.max(0, v)); this.bar.style.width = `${this.value * 100}%`; }
  destroy() { this.el.classList.remove('lg-progress'); this.bar.remove(); }
}
