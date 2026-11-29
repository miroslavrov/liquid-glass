import { Glass } from '../glass.js';
import { Spring } from '../core/spring.js';
import { GlassButton } from './controls.js';

// SCREEN=menu (out/menu/open.mp4, close.mp4; iOS 27 Menu from a .glass button, pt):
// rest button 23.3..152.3 x 161.7..213; open panel 20.7..271.7 x 160.3..370.7, corner ~34.
// Rows 42 pt from 10.7 pt top inset, icon centre +40.8, label +65.8, 17 pt; divider block 21.5 pt, line inset 24.6.
// Open starts ~0.23 s after touch-up: bottom edge overshoots +15.6 pt at ~0.08 s, right edge +5.3 pt at ~0.15 s.
// Close starts on touch-down outside: the bottom bulges +23 pt in ~0.06 s, then both edges fall back in ~0.2 s.
const CSS = `
/* ink measured on reference/shots/menu-open-d{0,1}.png: label rgb(5,8,10) / rgb(246,250,252), destructive rgb(243,40,52) / rgb(255,156,171) */
.lg-menu{position:absolute;z-index:10;isolation:isolate;box-sizing:border-box;font:400 17px/1 -apple-system,system-ui,sans-serif;color:rgb(5,8,10);touch-action:none;user-select:none}
.lg-menu-clip{position:absolute;inset:0;overflow:hidden}
.lg-menu-in{position:absolute;left:0;top:0;padding:10.7px 0 10.2px}
.lg-menu-item{position:relative;display:flex;align-items:center;height:42px;cursor:pointer}
.lg-menu-ic{position:absolute;left:40.8px;top:50%;display:flex;transform:translate(-50%,-50%)}
.lg-menu-label{position:absolute;left:65.8px;top:50%;transform:translateY(-50%);white-space:nowrap}
.lg-menu-item.lg-destructive{color:rgb(243,40,52)}
.lg-menu-div{height:21.5px;display:flex;align-items:center;padding:0 24.6px}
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
const OPEN = { left: spring(0.36, 0.95, 24), right: spring(0.32, 0.9, 24, 0.005), bottom: spring(0.24, 0.95, 48, 0.01), top: spring(0.1, 0.9, 24, 0.095) };
const CLOSE = { right: spring(0.24, 0.85, 4), bottom: spring(0.44, 0.65, -10), left: spring(0.24, 0.85, 4), top: spring(0.24, 0.85, 4) };
const OPEN_DELAY = 0.21; // after touch-up
const CLOSE_DELAY = 0.035; // after touch-down outside
// Corner: a circle (min side / 2) while it grows, then from ~91 pt down to 34 pt (open.mp4: 72, 53, 42 pt at
// 0.11, 0.145, 0.19 s after the start).
const roundness = (t) => (t < 0.095 ? Infinity : 34 + 57 * Math.exp(-(t - 0.095) / 0.045));
const RADIUS = 34;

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
    inner.style.width = (this.o.width ?? 251) + 'px';
    this.items.forEach((it, i) => {
      if (it === '-' || it.divider) { const d = document.createElement('div'); d.className = 'lg-menu-div'; inner.append(d); return; }
      const row = document.createElement('div');
      row.className = 'lg-menu-item' + (it.role === 'destructive' ? ' lg-destructive' : '');
      row.setAttribute('role', 'menuitem');
      if (it.icon) { const ic = document.createElement('span'); ic.className = 'lg-menu-ic'; if (typeof it.icon === 'string') ic.innerHTML = it.icon; else ic.append(it.icon); row.append(ic); }
      const lb = document.createElement('span'); lb.className = 'lg-menu-label'; lb.textContent = it.label ?? String(it); row.append(lb);
      row.addEventListener('click', () => { this.o.onSelect?.(i, it); this.close(); });
      inner.append(row);
    });
    clip.append(inner);
    p.append(clip);
    p.setAttribute('role', 'menu');
    (this.el.offsetParent || document.body).append(p);
    this.panel = p; this.inner = inner; this.clip = clip;
    this.glass = new Glass(p, { variant: 'regular', radius: RADIUS, scheme: this.o.scheme, ...this.o.glass });
  }

  _rects() {
    const n = this.el;
    const b = { left: n.offsetLeft, top: n.offsetTop, right: n.offsetLeft + n.offsetWidth, bottom: n.offsetTop + n.offsetHeight };
    const w = this.inner.offsetWidth, h = this.inner.offsetHeight;
    const x = b.left + (this.o.dx ?? -2.6), y = b.top + (this.o.dy ?? -1.4);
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
    this._t = immediate ? 1 : -OPEN_DELAY;
    this._kick = OPEN;
    this._run();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    const b = this._b;
    for (const k of ['left', 'top', 'right', 'bottom']) {
      const s = this.s[k];
      s.stiffness = CLOSE[k].stiffness; s.damping = CLOSE[k].damping;
      s.target = b[k];
    }
    if (this._t < 0) { for (const k in this.s) this.s[k].set(b[k]); this._t = 0; } else { this._t = -CLOSE_DELAY; this._kick = CLOSE; }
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
        // on close the panel hands over to the button: an edge that reaches the button stops there
        if (!this.isOpen) for (const k in this.s) { const x = this.s[k], b = this._b[k], o = k === 'left' || k === 'top' ? 1 : -1; if ((x.value - b) * o >= 0) x.set(b); }
      }
  }

  _apply() {
    const s = this.s, p = this.panel;
    const l = s.left.value, t = s.top.value, w = Math.max(1, s.right.value - l), h = Math.max(1, s.bottom.value - t);
    const started = this._t >= 0;
    p.style.visibility = started ? '' : 'hidden';
    // open.mp4: the button is gone in the first frame of the droplet
    this.el.style.visibility = started ? 'hidden' : '';
    Object.assign(p.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' });
    const tt = Math.max(0, this._t);
    const r = Math.min(w, h) / 2 > (this.isOpen ? roundness(tt) : RADIUS) ? (this.isOpen ? roundness(tt) : RADIUS + 57 * (1 - Math.exp(-tt / 0.045))) : Math.min(w, h) / 2;
    // a round droplet while the corner is the half side, then the squircle of the settled panel
    this.glass.set({ radius: Math.min(r, Math.min(w, h) / 2), smoothing: r >= Math.min(w, h) / 2 ? 0 : 0.6 });
    this.clip.style.borderRadius = Math.min(r, Math.min(w, h) / 2) + 'px';
    const target = this._rects().t;
    this.inner.style.transform = `translate(${target.left - l}px,${target.top - t}px)`;
    const op = this.isOpen ? Math.min(1, Math.max(0, (this._t - 0.02) / 0.08)) : Math.max(0, 1 - this._t / 0.1);
    this.inner.style.opacity = op;
    const bl = this.isOpen ? 6 * (1 - Math.min(1, Math.max(0, this._t / 0.12))) : 6 * (1 - op);
    this.inner.style.filter = bl > 0.05 ? `blur(${bl}px)` : '';
    const settled = Object.values(s).every((x) => x.settled);
    if (settled && !this.isOpen) {
      p.style.visibility = 'hidden';
      this.el.style.visibility = '';
    }
    return settled;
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
