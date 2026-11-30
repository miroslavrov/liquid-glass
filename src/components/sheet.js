import { Glass } from '../glass.js';
import { Spring, springFromResponse } from '../core/spring.js';

// iOS 27 .sheet with .medium/.large detents and a visible drag indicator (reference/ios-app SCREEN=sheet, t-sh-*):
// at .medium the glass is a 402 x 469.67 continuous rect (r 56.25) scaled by 0.96 -> 386 x 451, 8 pt from the
// sides and bottom, top 415 on an 874 pt screen. Lifting it (l = pt above .medium) widens it towards the screen
// edges, rounds the corners and drops the bottom inset (fits over 272 frames):
//   w = W - 16 + 12.44 (1 - e^(-l / 154.7))   (rms 1.0 pt, w also has drag dynamics not modelled yet)
//   r = 54 + 10.52 (1 - e^(-l / 216.9))       (rms 0.12 pt)
//   bottom inset = 8 - 4.02 (1 - e^(-l / 40.8))
// The pan waits for ~8 pt of travel; the ~7.5 pt lost then is given back over the first ~165 pt of drag. Released short of .large it springs back
// (response 0.345 s, damping 0.975, rms 0.05 pt) carrying the sheet's velocity; to .large it is 0.30 s, 0.82 (t-sh-f2/f5).
// The detent follows top + 0.08 s x velocity against a line 43 % of the way up: held still at 234.5 / 261.9 / 273.8 it goes back to
// .medium, flicked at 277 (-950 pt/s) it goes to .large, at 347 (-1100 pt/s) back (t-sh-p*/f*, 0.041 < k < 0.098).
// At .large the glass element is removed: the sheet turns opaque.
// The grabber is 60 x 4 pt, 6 pt below the top, scaled with the sheet (57.61 x 3.84 at .medium). Grabber and secondary text
// (class lg-secondary) are vibrant, the glass under them plus a bias (full layer dump sh-full-d0/d1): grabber
// -0.228 / -0.228 / -0.220 light, +0.275 / +0.275 / +0.286 dark; secondary text -0.4 light, +0.3 dark. A positive bias is a
// plus-lighter layer; a negative one is added to the inverted glass between two white difference layers.
const CSS = `
.lg-sheet{position:fixed;z-index:20;box-sizing:border-box;touch-action:none;user-select:none;font:400 17px/1.193 -apple-system,system-ui,sans-serif;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;color:#000}
.lg-sheet-grab{position:absolute;left:50%;top:6px;width:60px;height:4px;margin-left:-30px;border-radius:2px;overflow:hidden;cursor:grab}
.lg-sheet-grab>*{position:absolute;inset:0}
.lg-sheet-grab>i,.lg-secondary>i{position:absolute;inset:0;background:#fff;mix-blend-mode:difference;pointer-events:none}
.lg-sheet-grab>b{background:rgb(58,58,56);mix-blend-mode:plus-lighter}
.lg-secondary{position:relative}
.lg-secondary>b{position:relative;display:inline-block;font-weight:inherit;color:rgb(102,102,102);mix-blend-mode:plus-lighter}
.lg-sheet.lg-opaque{background:#fff}
.lg-sheet-dim{position:fixed;inset:0;z-index:19;background:#000;pointer-events:none}
.lg-dark .lg-sheet{color:#fff}
.lg-dark .lg-sheet-grab>i,.lg-dark .lg-secondary>i{display:none}
.lg-dark .lg-sheet-grab>b{background:rgb(70,70,73)}
.lg-dark .lg-secondary>b{color:rgb(77,77,77)}
.lg-dark .lg-sheet.lg-opaque{background:#1c1c1e}
`;
let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
}
const SLOP = 8;
// slop lost at recognition, restored as the drag goes on (grab offset at rest frames: D 40 -> 7.0, 127 -> 3.4, 160 -> 0.2)
const lost = (d) => Math.sign(d) * 7.5 * Math.max(0, 1 - (d / 165) ** 2);
const SETTLE = { response: 0.345, damping: 0.975 };
const LARGE = { response: 0.3, damping: 0.82 };
const PROJECT = 0.08;
// the dimming view behind the sheet: native pixels behind it are exactly 0.80 x (light) / 0.52 x (dark) of the
// undimmed backdrop (linear fit, residual 0.2 / 0.3 levels); the glass refracts the dimmed backdrop
// touch bumps of the sheet body (t-sh-half-d/l2 layer dumps): width +2.7 pt / bottom inset -2.5 pt from touch-down,
// and on a stop +0.0034 / +0.0043 pt per pt/s of finger speed lost, each a pulse peaking ~0.11 s later
const pulse = (t, tau) => (t > 0 ? (t / tau) * Math.exp(1 - t / tau) : 0);
const DIM = { light: 0.2, dark: 0.48 };

// glass_background inputs of the iOS 27 medium sheet, read from the GPU in the simulator (light and dark).
// They are given in the sheet's unscaled 402 pt space; the browser draws the scaled shape, so lengths and
// the source texel shrink by k = width / 402 and blur radii stay in texels. The source is sampled at 2/3 pt
// (not the 8/3 pt texel) with blur radii x4, the same physical blur: calibrated on the static sheet frames.
export function appleSheet(w, dark) {
  const k = w / 402, L = (v) => v * k;
  return {
    preBlur: 0, innerAmount: L(-60), innerHeight: L(20), outerAmount: 0, outerHeight: 0, refractionBand: [L(-1), 0], refractionOpacity: 0.6,
    blurRadius: 9.296, blurAlpha: [1, 0.5, 0, -0.5], blurDist: [L(-201), L(-1), 0, 0],
    bleedAmount: 0, bleedHeight: 0, bleedBlur: 0, bleedOpacity: 0, bleedBand: [L(1), 0], bleedDarken: dark ? [-1, 1] : [1, 0],
    faceMatrix: dark ? [1.236, -0.2146, -0.02156, 0.125, -0.06378, 1.086, -0.02168, 0.125, -0.06384, -0.2145, 1.278, 0.125] : [0.8633, -0.3262, -0.03284, 0.52, -0.09692, 0.6338, -0.03296, 0.52, -0.09698, -0.3262, 0.9272, 0.52],
    bleedMatrix: dark ? [0.8672, -0.447, -0.04504, 0.125, -0.1328, 0.5532, -0.04514, 0.125, -0.1329, -0.447, 0.9551, 0.125] : [0.9663, -0.7866, -0.07935, 0.8999, -0.2339, 0.4133, -0.07947, 0.8999, -0.2339, -0.7866, 1.12, 0.8999],
    maxLumaComplement: dark ? 0.65 : 0.06, faceOpacity: 1, blurFill: dark ? [18.592, 0, 0.9, 0.5] : [18.592, 0.9, 0, 0.5],
    shadowOpacity: dark ? 0.6 : 0.4, shadowFaceOpacity: 0.3, shadowRadius: L(24), shadowOffset: [0, L(-8)],
    ringOffset: [0, L(-8)], ringWidth: L(4), ringRadius: L(5), ringOpacity: 0.06, clamp: dark ? 1.12868 : 1.03078, texel: (2 / 3) * k,
    rimDir: [1, 0], rimHeight: 0.5333, rimSpread: dark ? 0.2588 : -0.2756, rimAmount: 0.5, rimOffset: -0.5333, rimBias: -0.3, rimExtension: 1, rimBiasCorrection: 1,
  };
}

export class GlassSheet {
  constructor(node, o = {}) {
    style();
    this.o = { detent: 'medium', medium: 459 / 874, largeTop: 62, toLarge: 0.43, dismiss: 160, ...o };
    this.el = node;
    this._content = [...node.children];
    this._ac = new AbortController();
    node.classList.add('lg-sheet');
    this.grab = document.createElement('div');
    this.grab.className = 'lg-sheet-grab';
    this.grab.innerHTML = '<i></i><b></b><i></i>';
    node.prepend(this.grab);
    for (const el of node.querySelectorAll('.lg-secondary')) {
      if (el.querySelector(':scope>b')) continue;
      const b = document.createElement('b');
      b.append(...el.childNodes);
      el.append(document.createElement('i'), b, document.createElement('i'));
    }
    // text blocks to place at sub-pixel positions: a transform on anything holding blend layers would isolate them
    const own = (e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.data.trim());
    this._text = [...node.querySelectorAll('.lg-secondary>b'), ...this._content.flatMap((c) => [c, ...c.querySelectorAll('*')])
      .filter((e) => own(e) && !e.closest('.lg-secondary') && !e.querySelector('.lg-secondary') && getComputedStyle(e).display !== 'inline')]
      .map((el) => ({ el, x: 0, y: 0 }));
    this._dark = !!node.closest('.lg-dark');
    this.dim = Object.assign(document.createElement('div'), { className: 'lg-sheet-dim' });
    node.before(this.dim);
    this.glass = new Glass(node, { variant: 'regular', radius: 54, overflow: 30, ...o.glass });
    this.top = new Spring(this._detentTop(this.o.detent));
    Object.assign(this.top, springFromResponse(SETTLE.response, SETTLE.damping));
    this.detent = this.o.detent;
    this._layout(this.top.value);
    let y0 = 0, t0 = 0, armed = false, id = null;
    const sig = { signal: this._ac.signal };
    // the grabber's hit area reaches above the sheet (t-sh-half grabs at top - 4)
    window.addEventListener('pointerdown', (e) => {
      const r = node.getBoundingClientRect(), dy = e.clientY - r.top;
      if (id != null || node.style.display === 'none' || dy < -(o.reach ?? 16) || dy > (o.handle ?? 40) || e.clientX < r.left || e.clientX > r.right) return;
      id = e.pointerId;
      try { node.setPointerCapture(id); } catch {}
      y0 = e.clientY; armed = false; this._vs = []; this._pd = performance.now() / 1000; this._ps = null;
      let fast = 0;
      const hold = () => {
        if (id == null) return;
        const now = performance.now(), vs = (this._vs || []).filter((q) => now - q[0] < 50);
        const v = vs.length > 1 ? Math.abs((vs.at(-1)[1] - vs[0][1]) / (vs.at(-1)[0] - vs[0][0])) * 1000 : 0;
        if (v > 60) fast = Math.max(fast, v);
        else if (fast && v < 20) { this._ps = { t: now / 1000, w: 0.0034 * fast, b: 0.0043 * fast }; fast = 0; }
        this._layout(this.top.value);
        requestAnimationFrame(hold);
      };
      requestAnimationFrame(hold);
    }, sig);
    node.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dy = e.clientY - y0;
      // a touch does not catch a settling sheet: it keeps moving until the drag is recognised (t-sh-int3/int4)
      if (!armed) { if (Math.abs(dy) < SLOP) return; armed = true; this._drag = true; t0 = this.top.value; this.el.classList.remove('lg-opaque'); }
      const t = Math.max(this.o.largeTop, t0 + dy - lost(dy));
      this.top.value = this.top.target = t; this.top.velocity = 0;
      const now = performance.now(); (this._vs = (this._vs || []).filter((s) => now - s[0] < 50)).push([now, t]);
      this._layout(t);
    }, sig);
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      if (!armed) return;
      this._drag = false;
      const med = this._detentTop('medium'), lg = this._detentTop('large'), t = this.top.value;
      if (t > med + this.o.dismiss) return this.dismiss();
      const vs = (this._vs || []).filter((s) => performance.now() - s[0] < 50), v = vs.length > 1 ? ((vs.at(-1)[1] - vs[0][1]) / (vs.at(-1)[0] - vs[0][0])) * 1000 : 0;
      this.snap(t + v * PROJECT < lg + this.o.toLarge * (med - lg) ? 'large' : 'medium', v);
    };
    node.addEventListener('pointerup', end, sig);
    node.addEventListener('pointercancel', end, sig);
  }
  _box() { const c = this.o.container ?? document.body; return { W: c.clientWidth || window.innerWidth, H: c.clientHeight || window.innerHeight }; }
  _H() { return this._box().H; }
  _detentTop(d) { return d === 'large' ? this.o.largeTop : this._H() * (1 - this.o.medium); }
  _layout(top) {
    const { W, H } = this._box(), med = this._detentTop('medium');
    // without a touch the shape is linear in detent progress p (w 386 -> 402, bottom inset 8 -> 0, t-sh-half-l2 release)
    const span = med - this._detentTop('large'), l = Math.max(0, med - top), p = Math.min(1, l / span);
    const n = performance.now() / 1000, d = this._pd ?? -9, st = this._ps;
    const bw = 2.7 * pulse(n - d, 0.11) + (st ? st.w * pulse(n - st.t, 0.11) : 0);
    const bb = -2.5 * pulse(n - d, 0.13) + (st ? st.b * pulse(n - st.t, 0.11) : 0);
    const w = Math.min(W, W - 16 * (1 - p) + bw);
    const r = 54 + (8 * (1 - Math.exp(-l / 190))) / (1 - Math.exp(-span / 190)), bottom = Math.max(0, 8 * (1 - p) + bb);
    Object.assign(this.el.style, { left: `${(W - w) / 2}px`, width: `${w}px`, top: `${top}px`, height: `${H - bottom - Math.min(top, med)}px`, borderRadius: `${r}px` });
    // content scales with the sheet like the native layer; zoom, not a transform, which would isolate the blend layers from the glass
    const k = w / W;
    for (const c of this._content) c.style.zoom = k;
    // Chrome paints a text run at its layout position rounded to whole css px; iOS moves text continuously as the
    // sheet grows, so the rounding error goes back in as a (sub-pixel) translate on each text block
    const at = this._text.map((t) => { const r = t.el.getBoundingClientRect(); return [r.left - t.x * k, r.top - t.y * k]; });
    this._text.forEach((t, i) => {
      const [x, y] = at[i];
      t.x = (x - Math.round(x)) / k; t.y = (y - Math.round(y)) / k;
      t.el.style.transform = `translate(${t.x}px,${t.y}px)`;
    });
    Object.assign(this.grab.style, { top: `${6 * k}px`, width: `${60 * k}px`, height: `${4 * k}px`, marginLeft: `${-30 * k}px`, borderRadius: `${2 * k}px` });
    // presence: 1 at .medium and above, fading out as the sheet leaves the screen (authored)
    const a = (this._dark ? DIM.dark : DIM.light) * Math.min(1, Math.max(0, (H - top) / (H - med)));
    this.dim.style.opacity = a;
    this.glass.set({ radius: r, apple: appleSheet(w, this._dark), scrim: [0, 0, 0, a] });
  }
  snap(d, velocity = 0) {
    this.detent = d;
    const s = d === 'large' ? LARGE : SETTLE;
    Object.assign(this.top, springFromResponse(s.response, s.damping));
    this.top.velocity = velocity;
    this.top.target = this._detentTop(d);
    this._run(() => { if (d === 'large') this.el.classList.add('lg-opaque'); });
  }
  dismiss() {
    this.detent = null;
    this.top.target = this._H() + 20;
    this._run(() => { this.el.style.display = 'none'; this.el.dispatchEvent(new CustomEvent('dismiss')); });
  }
  _run(done) {
    let last = performance.now();
    const tok = (this._tok = (this._tok ?? 0) + 1);
    const step = (t) => {
      if (tok !== this._tok || this._drag) return;
      const dt = Math.min((t - last) / 1000, 0.05); last = t;
      this.top.step(dt);
      this._layout(this.top.value);
      if (Math.abs(this.top.value - this.top.target) < 0.05 && Math.abs(this.top.velocity) < 0.5) { this.top.value = this.top.target; this._layout(this.top.value); return done?.(); }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  destroy() { this._ac.abort(); this._tok++; this.glass.destroy(); this.grab.remove(); this.dim.remove(); this.el.classList.remove('lg-sheet', 'lg-opaque'); }
}
