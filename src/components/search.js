import { Glass } from '../glass.js';
import { Jelly } from './jelly.js';
import { Spring, springFromResponse } from '../core/spring.js';

// iOS 27 bottom .searchable field (reference/ios-app SCREEN=search, t-se-tap): a 346 x 48 continuous capsule
// 28 pt from the sides, top 798 on an 874 pt screen. A press grows it slowly to ~352.1 x 48.85 (x1.0176, sparse
// dump: 347.6 at 51 ms, 349.8 at 371 ms, 352.1 at 583 ms). On focus the press is dropped at once and the field
// narrows 346 -> 286 while a 48 pt round close button appears at its right (8 pt gap), shrinking from 57.6
// (x1.2) to 48 about its centre. Both follow one spring: response 0.248 s, damping 0.92, delay 13 ms
// (rms 0.27 pt). Blur reverses it.
const CSS = `
.lg-search{position:absolute;box-sizing:border-box;height:48px;display:flex;align-items:center;gap:8px;padding:0 16px;font:400 17px/1 -apple-system,system-ui,sans-serif;color:#000;cursor:text;user-select:none}
.lg-search input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;color:inherit;padding:0}
.lg-search input::placeholder{color:rgba(60,60,67,.8)}
.lg-search svg{flex:none;color:rgba(0,0,0,.85)}
.lg-search-x{position:absolute;box-sizing:border-box;width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:#000;cursor:pointer;opacity:0;pointer-events:none}
.lg-search.lg-focus + .lg-search-x{pointer-events:auto}
.lg-dark .lg-search, .lg-dark .lg-search-x{color:#fff}
.lg-dark .lg-search input::placeholder{color:rgba(235,235,245,.8)}
.lg-dark .lg-search svg{color:rgba(255,255,255,.85)}
`;
const MAG = '<svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="7" cy="7" r="5.5"/><path d="M11.2 11.2 15.5 15.5"/></svg>';
const X = '<svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 2 12 12M12 2 2 12"/></svg>';
let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
}
const FOCUS = { response: 0.248, damping: 0.92, delay: 0.013 };

export class GlassSearch {
  constructor(node, o = {}) {
    style();
    this.o = { width: 346, focusWidth: 286, gap: 8, placeholder: 'Search', ...o };
    this.el = node;
    this._ac = new AbortController();
    node.classList.add('lg-search');
    node.insertAdjacentHTML('afterbegin', MAG);
    this.input = node.querySelector('input') || node.appendChild(Object.assign(document.createElement('input'), { type: 'search' }));
    this.input.placeholder ||= this.o.placeholder;
    this.x = Object.assign(document.createElement('div'), { className: 'lg-search-x', innerHTML: X });
    this.x.setAttribute('role', 'button');
    this.x.setAttribute('aria-label', 'Close');
    node.after(this.x);
    this.glass = new Glass(node, { variant: 'regular', radius: 'capsule', overflow: 24, ...o.glass });
    this.xglass = new Glass(this.x, { variant: 'regular', radius: 'capsule', overflow: 24, ...o.glass });
    this.jelly = new Jelly(this.glass, { content: true, stretch: 0, pullMax: 0, press: { response: 0.6, damping: 1 }, release: { response: 0.3, damping: 1 }, ...o.jelly });
    this.p = new Spring(0);
    Object.assign(this.p, springFromResponse(FOCUS.response, FOCUS.damping));
    const sig = { signal: this._ac.signal };
    node.addEventListener('pointerdown', (e) => { if (!this.focused) this.jelly.press(352.1 / 346); }, sig);
    node.addEventListener('pointerup', () => this.focused || this.jelly.press(1), sig);
    node.addEventListener('pointercancel', () => this.jelly.press(1), sig);
    node.addEventListener('click', () => this.input.focus(), sig);
    this.input.addEventListener('focus', () => this._set(true), sig);
    this.input.addEventListener('blur', () => this._set(false), sig);
    this.x.addEventListener('pointerdown', (e) => e.preventDefault(), sig);
    this.x.addEventListener('click', () => { this.input.value = ''; this.input.blur(); }, sig);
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
  _layout() {
    const { width: W, focusWidth: F, gap } = this.o, p = this.p.value;
    const w = W + (F - W) * p;
    this.el.style.width = `${w}px`;
    const s = 1.2 + (1 - 1.2) * p, l = this.el.offsetLeft + F + gap;
    Object.assign(this.x.style, { left: `${l}px`, top: `${this.el.offsetTop}px`, transform: `scale(${s})`, opacity: `${Math.min(1, Math.max(0, p * 4))}` });
  }
  destroy() { this._ac.abort(); this._tok++; this.glass.destroy(); this.xglass.destroy(); this.jelly.destroy?.(); this.x.remove(); this.el.classList.remove('lg-search', 'lg-focus'); }
}
