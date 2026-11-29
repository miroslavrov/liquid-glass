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
.lg-menu-in{position:absolute;left:0;top:0;padding:10.7px 0 10.2px}
.lg-menu-item{position:relative;display:flex;align-items:center;height:42px;cursor:pointer}
.lg-menu-ic{position:absolute;left:40.8px;top:50%;display:flex;transform:translate(-50%,-50%)}
.lg-menu-label{position:absolute;left:65.8px;top:50%;transform:translateY(-50%);white-space:nowrap}
.lg-menu-item.lg-destructive{color:rgb(243,40,52)}
.lg-menu-item::before{content:"";position:absolute;top:0;bottom:0;left:11px;right:10.7px;border-radius:21px;background:rgba(8,8,8,.113);opacity:0}
.lg-menu-item.lg-held::before{opacity:1}
.lg-menu-item.lg-held:not(.lg-destructive){color:rgb(49,52,53)}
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
// Refitted to three dense light recordings (rep/l0a-c, 60 fps, touch-up = first press frame + 0.19 s): RMS left 1.1,
// right 3.5, top 0.8, bottom 5.4 pt. open.mp4 had a ~0.1 s recorder stall before the droplet and put it late.
const OPEN = { left: spring(0.453, 1.377, 38.8, 0.014), right: spring(0.513, 0.887, 14.9, 0.012), bottom: spring(0.356, 0.870, 29.5, 0.019), top: spring(0.058, 0.894, 19.7, 0.146) };
// close.mp4: the reverse droplet. The button is back after ~0.04 s, the top edge drops to the button's bottom,
// left/right converge on the button centre and the bottom bulges (+23 pt) before it follows.
const CLOSE = { left: spring(0.44, 1.2, -4, 0.01), right: spring(0.41, 1.1, 4, 0.04), bottom: spring(0.38, 0.9, -12, 0.03), top: spring(0.11, 0.6, -20, 0.02) };
const OPEN_DELAY = 0.071; // after touch-up (rep/l0a-c; 0.21 from open.mp4 was the recorder stall)
// While it is a droplet the glass has a light frost (10 pt blur, Clear-strength rim) and the rows sit under it,
// bent and blurred by it like the backdrop (open.mp4 0.245-0.312 s); it frosts to the settled Regular panel
// between 0.1 and 0.16 s; the rows come out sharp on top from 0.095 s.
const DROP_BLUR = 10;
// relative to the button's top-left (page px 152,108 for the button at 23.3,161.7)
const ZOOM_AT = [128.7, -53.7];
const lerp = (a, b, k) => a + (b - a) * k;
const lensAt = (k) => { const c = MEASURED.clear.lens, r = MEASURED.regular.lens; const o = {}; for (const n of ['aK', 'aMax', 'b0', 'bK', 'bMax']) o[n] = lerp(c[n], r[n], k); return o; };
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
        // on close the panel hands over to the button: an edge that reaches the button stops there
        if (!this.isOpen) for (const k in this.s) { const x = this.s[k], o = k === 'left' || k === 'top' ? 1 : -1; if ((x.value - x.target) * o >= 0) x.set(x.target); }
      }
  }

  _apply() {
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
    this.glass.set({ radius: Math.min(r, Math.min(w, h) / 2), smoothing: r >= Math.min(w, h) / 2 ? 0 : 0.6 });
    this.clip.style.borderRadius = Math.min(r, Math.min(w, h) / 2) + 'px';
    const target = this._rects().t;
    // open.mp4 0.328-0.45 s: the rows come in magnified 1.10 -> 1.0 about a point above the button's right end
    const zoom = this.isOpen ? 1 + Math.min(0.15, 0.1 * Math.exp(-(tt - 0.118) / 0.05)) : 1;
    this.inner.style.transformOrigin = `${ZOOM_AT[0] - (target.left - this._b.left)}px ${ZOOM_AT[1] - (target.top - this._b.top)}px`;
    this.inner.style.transform = `translate(${target.left - l}px,${target.top - t}px) scale(${zoom})`;
    // frost / rim: 0 = droplet, 1 = settled panel
    const f = this.isOpen ? Math.min(1, Math.max(0, (tt - 0.1) / 0.06)) : 1 - Math.min(1, Math.max(0, (tt - 0.03) / 0.05));
    const dark = this.glass.params.scheme === 'dark';
    const law = (dark ? MEASURED.regular.blurDark : MEASURED.regular.blur);
    const full = Math.min(law[3], Math.max(law[0], law[0] + (Math.min(w, h) - law[1]) * law[2]));
    const under = this.isOpen && tt > 0.03 && tt < 0.11;
    this.glass.options.overlay = under ? this._overlay : null;
    this.glass.set({ blur: f >= 1 ? undefined : lerp(this.o.dropBlur ?? DROP_BLUR, full, f), lens: f >= 1 ? undefined : lensAt(f) });
    const op = this.isOpen ? Math.min(1, Math.max(0, (tt - 0.1) / 0.03)) : Math.max(0, 1 - this._t / 0.05);
    this.inner.style.opacity = op;
    // under the droplet the rows fade in blurred (open.mp4 0.25-0.33 s); only the refracted copy sees this filter
    const ink = Math.min(1, Math.max(0, (tt - 0.04) / 0.07)), soft = 3 - 1.5 * Math.min(1, Math.max(0, (tt - 0.04) / 0.06));
    this.inner.style.filter = under ? `blur(${soft.toFixed(2)}px) opacity(${ink.toFixed(3)})` : '';
    if (!this.isOpen && w < 12) { this.s.left.set(this.s.left.target); this.s.right.set(this.s.right.target); this.s.top.set(this.s.top.target); this.s.bottom.set(this.s.bottom.target); }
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
