import { Glass } from '../glass.js';
import { Jelly } from './jelly.js';
import { Spring, springFromResponse } from '../core/spring.js';

// iOS 27 bottom .searchable field (reference/ios-app SCREEN=search, t-se-tap): a 346 x 48 continuous capsule
// 28 pt from the sides, top 798 on an 874 pt screen. A press grows it slowly to ~352.1 x 48.85 (x1.0176, sparse
// dump: 347.6 at 51 ms, 349.8 at 371 ms, 352.1 at 583 ms). On focus the press is dropped at once and the field
// narrows 346 -> 286 while a 48 pt round close button appears at x 326 (12 pt gap), shrinking from 57.6
// (x1.2) to 48 about its centre. Both follow one spring: response 0.248 s, damping 0.92, delay 13 ms
// (rms 0.27 pt). Blur reverses it.
const CSS = `
.lg-search{position:absolute;box-sizing:border-box;height:48px;display:flex;align-items:center;gap:8px;padding:0 16px 0 12px;font:400 17px/1 -apple-system,system-ui,sans-serif;color:#000;cursor:text;user-select:none}
.lg-search input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;color:inherit;padding:0}
.lg-search input::placeholder{color:transparent}
.lg-search-in{flex:1;min-width:0;height:100%;position:relative;display:flex;align-items:center}
.lg-search-in input{width:100%;height:100%}
.lg-ph{position:absolute;left:0;top:0;bottom:0;display:flex;align-items:center;white-space:pre;pointer-events:none}
.lg-ph i{position:absolute;inset:0;background:#fff;mix-blend-mode:difference}
.lg-ph b{font-weight:inherit;color:rgb(102,102,102);mix-blend-mode:plus-lighter}
.lg-dark .lg-ph b{color:rgb(77,77,77)}
.lg-search.lg-filled .lg-ph{display:none}
.lg-search svg{flex:none;color:#000}
.lg-dark .lg-search svg, .lg-dark .lg-search-x svg{color:rgb(242,242,242);mix-blend-mode:plus-lighter}
.lg-search-x{position:absolute;box-sizing:border-box;width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:#000;cursor:pointer;opacity:0;pointer-events:none}
.lg-search.lg-focus + .lg-search-x{pointer-events:auto}
.lg-dark .lg-search, .lg-dark .lg-search-x{color:#fff}
`;
// SF magnifyingglass as dumped (layer 20.67 x 19.33 at 12 pt from the field edge): ring r 5.6 / 1.85 pt, thicker 2.6 pt handle
const MAG = '<svg width="20.67" height="19.33" viewBox="0 0 20.67 19.33" fill="none" stroke="currentColor" stroke-linecap="round"><circle cx="8.5" cy="8" r="5.6" stroke-width="1.85"/><path d="M12.26 12.15 16.1 16.4" stroke-width="2.6"/></svg>';
// xmark from the focus frame: 17.7 x 16.7 pt ink, stroke ~2.1 pt, centred 0.3 pt low
const X = '<svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M2.2 3 17.8 17.6M17.8 3 2.2 17.6"/></svg>';
let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
}
const FOCUS = { response: 0.248, damping: 0.92, delay: 0.013 };

// glass_background inputs of the iOS 27 search field, read from the GPU in the simulator (light and dark).
// The field is clear refraction (blur alpha 0); its colour matrices are the same as the menu's.
// The source is sampled at device pixels (1/3 pt) and blur radii are doubled (12 -> 24, 19.2 -> 38.4) so the physical blur
// stays the 2/3-pt-texel fit. Calibrated against the static field and button frames, not read from the GPU.
export function appleSearch(dark) {
  return {
    preBlur: 0, innerAmount: -24, innerHeight: 12, outerAmount: 16, outerHeight: 16, refractionBand: [-1, 0], refractionOpacity: 0.6,
    blurRadius: 24, blurAlpha: [0, 0, -0.5, -0.5], blurDist: [-24, -1, 0, 0],
    bleedAmount: 16.8, bleedHeight: 16.8, bleedBlur: 0, bleedOpacity: 0, bleedBand: [1, 0], bleedDarken: dark ? [-1, 1] : [1, 0],
    faceMatrix: dark ? [1.236, -0.2146, -0.02156, 0.125, -0.06378, 1.086, -0.02168, 0.125, -0.06384, -0.2145, 1.278, 0.125] : [0.8633, -0.3262, -0.03284, 0.52, -0.09692, 0.6338, -0.03296, 0.52, -0.09698, -0.3262, 0.9272, 0.52],
    bleedMatrix: dark ? [0.8672, -0.447, -0.04504, 0.125, -0.1328, 0.5532, -0.04514, 0.125, -0.1329, -0.447, 0.9551, 0.125] : [0.9663, -0.7866, -0.07935, 0.8999, -0.2339, 0.4133, -0.07947, 0.8999, -0.2339, -0.7866, 1.12, 0.8999],
    keyFill: [1, 0.1736, 0, 0.75, 8, 0.6157, 11.333, 1],
    maxLumaComplement: dark ? 0.4 : 0.06, faceOpacity: 1, blurFill: dark ? [38.4, 0, 0.9, 0.5] : [38.4, 0.9, 0, 0.5],
    shadowOpacity: 0.04, shadowFaceOpacity: 0.3, shadowRadius: 4, shadowOffset: [0, -8],
    ringOffset: [0, -8], ringWidth: 4, ringRadius: 5, ringOpacity: 0.06, clamp: dark ? 1.12868 : 1.03078, texel: 1 / 3, ovalization: 0,
    rimDir: [1, 0], rimHeight: 0.5333, rimSpread: dark ? 0.2588 : -0.2756, rimAmount: 0.5, rimOffset: -0.5333, rimBias: -0.3, rimExtension: 1, rimBiasCorrection: 1,
  };
}

// GPU logs (inject/pb0, nb0, se1, tb0, pr0/pr1 probe cells 40..180 pt): one size law for .glassEffect() shapes, h = the
// shorter side. Measured at h 40/50/56/60/62/80/84/120/150/180; the piecewise forms below reproduce every logged value.
// t > 0 (h > 64) switches on the large-glass terms (ovalised normals, blur_alpha ramp, bleed, deeper shadow).
// Blur radii are native texels of 2/3 pt, doubled here for the 1/3 pt source texel.
export function appleCapsule(dark, h) {
  const a = appleSearch(dark), t = Math.min(Math.max((h - 64) / 120, 0), 0.8), br = 12 / Math.max(1, (h - 60) / 30), bleed = 0.35 * h;
  return Object.assign(a, {
    innerAmount: -Math.min(h / 2, 60), innerHeight: Math.min(h / 4, 20), outerAmount: Math.max(16, h / 4), outerHeight: Math.max(16, 0.2 * h),
    blurRadius: 2 * br, blurAlpha: [t, t / 2, t / 2 - 0.5, -0.5], blurDist: [-h / 2, -1, 0, 0],
    bleedAmount: bleed, bleedHeight: bleed, bleedBlur: t > 0 ? 0.2 * bleed * br : 0, bleedOpacity: t * (dark ? 1 : 0.625),
    shadowOpacity: 0.04 + t * (dark ? 0.7 : 0.45), shadowRadius: 4 + 25 * t, blurFill: [3.2 * br, ...a.blurFill.slice(1)],
    maxLumaComplement: dark ? Math.min(0.4 + 0.75 * t, 0.65) : 0.06, ovalization: t > 0 ? 0.5 : 0,
    keyFill: [1, 0.1736, 0, 0.75, 8, 0.6157, 11.333, 1], // measured Tdkf inputs; last = weight scale (1 = unscaled)
  });
}

const APPLE_LENGTHS = ['innerAmount', 'innerHeight', 'outerAmount', 'outerHeight', 'refractionBand', 'blurDist', 'bleedAmount', 'bleedHeight', 'bleedBand', 'shadowRadius', 'shadowOffset', 'ringOffset', 'ringWidth', 'ringRadius'];
export function scaleApple(a, k) {
  if (k === 1) return a;
  for (const n of APPLE_LENGTHS) a[n] = Array.isArray(a[n]) ? a[n].map((v) => v * k) : a[n] * k;
  a.texel = (8 / 3) * k;
  return a;
}

export class GlassSearch {
  constructor(node, o = {}) {
    style();
    this.o = { width: 346, focusWidth: 286, gap: 12, placeholder: 'Search', ...o };
    this.el = node;
    this._ac = new AbortController();
    node.classList.add('lg-search');
    node.insertAdjacentHTML('afterbegin', MAG);
    this.input = node.querySelector('input') || node.appendChild(Object.assign(document.createElement('input'), { type: 'search' }));
    this.input.placeholder ||= this.o.placeholder;
    // iOS draws the placeholder and glyphs with a vibrantColorMatrix filter: the glass under the glyph plus a bias
    // (layer dump: placeholder -0.4 light / +0.3 dark, magnifier -1 / +0.95). plus-lighter adds the bias; a
    // negative one is added to the inverted backdrop between two white difference layers.
    const box = Object.assign(document.createElement('span'), { className: 'lg-search-in' });
    this.input.before(box);
    this.ph = Object.assign(document.createElement('span'), { className: 'lg-ph' });
    this.ph.setAttribute('aria-hidden', 'true');
    const b = Object.assign(document.createElement('b'), { textContent: this.input.placeholder });
    this.ph.append(...(node.closest('.lg-dark') ? [b] : [document.createElement('i'), b, document.createElement('i')]));
    box.append(this.input, this.ph);
    this._fill = () => node.classList.toggle('lg-filled', !!this.input.value);
    this._fill();
    this.x = Object.assign(document.createElement('div'), { className: 'lg-search-x', innerHTML: X });
    this.x.setAttribute('role', 'button');
    this.x.setAttribute('aria-label', 'Close');
    node.after(this.x);
    const dark = !!node.closest('.lg-dark');
    this.glass = new Glass(node, { variant: 'regular', radius: 'capsule', overflow: 24, apple: appleSearch(dark), ...o.glass });
    this.xglass = new Glass(this.x, { variant: 'regular', radius: 'capsule', overflow: 24, apple: appleSearch(dark), ...o.glass });
    this.jelly = new Jelly(this.glass, { content: true, stretch: 0, pullMax: 0, press: { response: 0.6, damping: 1 }, release: { response: 0.3, damping: 1 }, ...o.jelly });
    this.p = new Spring(0);
    Object.assign(this.p, springFromResponse(FOCUS.response, FOCUS.damping));
    const sig = { signal: this._ac.signal };
    node.addEventListener('pointerdown', (e) => { if (!this.focused) this.jelly.press(352.1 / 346); }, sig);
    node.addEventListener('pointerup', () => this.focused || this.jelly.press(1), sig);
    node.addEventListener('pointercancel', () => this.jelly.press(1), sig);
    node.addEventListener('click', () => this.input.focus(), sig);
    this.input.addEventListener('input', this._fill, sig);
    this.input.addEventListener('focus', () => this._set(true), sig);
    this.input.addEventListener('blur', () => this._set(false), sig);
    this.x.addEventListener('pointerdown', (e) => e.preventDefault(), sig);
    this.x.addEventListener('click', () => { this.input.value = ''; this._fill(); this.input.blur(); }, sig);
    this._layout();
  }
  _set(f) {
    if (this.focused === f) return;
    this.focused = f;
    this.el.classList.toggle('lg-focus', f);
    // the press is dropped instantly when the field takes focus (t-se-tap 583 -> 601 ms: 352.1 -> 346 in one frame)
    this.jelly.press(1);
    this.jelly.scale?.set?.(1);
    this.p.target = f ? 1 : 0;
    const tok = (this._tok = (this._tok ?? 0) + 1), t0 = performance.now();
    let last = t0;
    const step = (t) => {
      if (tok !== this._tok) return;
      const dt = Math.min((t - last) / 1000, 0.05); last = t;
      if ((t - t0) / 1000 > FOCUS.delay) this.p.step(dt);
      this._layout();
      if (Math.abs(this.p.value - this.p.target) > 1e-4 || Math.abs(this.p.velocity) > 1e-3) requestAnimationFrame(step);
      else { this.p.value = this.p.target; this._layout(); }
    };
    requestAnimationFrame(step);
  }
  settle() { this._tok++; this.p.value = this.p.target; this.p.velocity = 0; this._layout(); }
  _layout() {
    const { width: W, focusWidth: F, gap } = this.o, p = this.p.value;
    const w = W + (F - W) * p;
    this.el.style.width = `${w}px`;
    const s = 1.2 + (1 - 1.2) * p, l = this.el.offsetLeft + F + gap;
    Object.assign(this.x.style, { left: `${l}px`, top: `${this.el.offsetTop}px`, transform: `scale(${s})`, opacity: `${Math.min(1, Math.max(0, p * 4))}` });
  }
  destroy() { this._ac.abort(); this._tok++; this.glass.destroy(); this.xglass.destroy(); this.jelly.destroy?.(); this.x.remove(); this.el.classList.remove('lg-search', 'lg-focus'); }
}
