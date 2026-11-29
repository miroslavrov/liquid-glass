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
// (response 0.345 s, damping 0.975, rms 0.05 pt). At .large the glass element is removed: the sheet turns opaque.
const CSS = `
.lg-sheet{position:fixed;z-index:20;box-sizing:border-box;touch-action:none;user-select:none;font:400 17px/1.3 -apple-system,system-ui,sans-serif;color:#000}
.lg-sheet-grab{position:absolute;left:50%;top:5px;width:36px;height:5px;margin-left:-18px;border-radius:2.5px;background:rgba(60,60,67,.3);cursor:grab}
.lg-sheet.lg-opaque{background:#fff}
.lg-dark .lg-sheet{color:#fff}
.lg-dark .lg-sheet-grab{background:rgba(235,235,245,.3)}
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

export class GlassSheet {
  constructor(node, o = {}) {
    style();
    this.o = { detent: 'medium', medium: 459 / 874, largeTop: 62, toLarge: 0.35, dismiss: 100, ...o };
    this.el = node;
    this._ac = new AbortController();
    node.classList.add('lg-sheet');
    this.grab = document.createElement('div');
    this.grab.className = 'lg-sheet-grab';
    node.prepend(this.grab);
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
      y0 = e.clientY; t0 = this.top.value; armed = false; this._drag = true;
      this.el.classList.remove('lg-opaque');
    }, sig);
    node.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dy = e.clientY - y0;
      if (!armed) { if (Math.abs(dy) < SLOP) return; armed = true; }
      const t = Math.max(this.o.largeTop, t0 + dy - lost(dy));
      this.top.value = this.top.target = t; this.top.velocity = 0;
      this._layout(t);
    }, sig);
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null; this._drag = false;
      const med = this._detentTop('medium'), lg = this._detentTop('large'), t = this.top.value;
      if (t > med + this.o.dismiss) return this.dismiss();
      this.snap(t < lg + this.o.toLarge * (med - lg) ? 'large' : 'medium');
    };
    node.addEventListener('pointerup', end, sig);
    node.addEventListener('pointercancel', end, sig);
  }
  _box() { const c = this.o.container ?? document.body; return { W: c.clientWidth || window.innerWidth, H: c.clientHeight || window.innerHeight }; }
  _H() { return this._box().H; }
  _detentTop(d) { return d === 'large' ? this.o.largeTop : this._H() * (1 - this.o.medium); }
  _layout(top) {
    const { W, H } = this._box(), med = this._detentTop('medium');
    const l = Math.max(0, med - top), e = (L) => 1 - Math.exp(-l / L);
    const w = Math.min(W, W - 16 + 12.44 * e(154.7));
    const r = 54 + 10.52 * e(216.9), bottom = 8 - 4.02 * e(40.8);
    Object.assign(this.el.style, { left: `${(W - w) / 2}px`, width: `${w}px`, top: `${top}px`, height: `${H - bottom - Math.min(top, med)}px`, borderRadius: `${r}px` });
    this.glass.set({ radius: r });
  }
  snap(d) {
    this.detent = d;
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
  destroy() { this._ac.abort(); this._tok++; this.glass.destroy(); this.grab.remove(); this.el.classList.remove('lg-sheet', 'lg-opaque'); }
}
