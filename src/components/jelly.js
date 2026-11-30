import { Spring, springFromResponse } from '../core/spring.js';
import { schedule } from '../core/scheduler.js';

// Press / drag response tuned frame by frame against iOS 27 (reference/shots/button-press.mp4):
// a held glass button grows ~1.2x in ~0.3 s together with its content, follows the finger
// by only a couple of points, and on release springs back with ~5% undershoot.
// Velocity stretch is kept tiny; pull() adds rubber-band lean when dragged past an edge.
// content: true moves/scales the whole element (label, icons) instead of only the glass.
// inertia (slider/toggle knob, out/stop/slider.mp4): when the knob itself speeds up or stops (finger
// stop or end of track), the lens stretches/squashes along the motion with the leading edge kept in
// place, peaking ~0.2 s later: e.g. a 200 pt/s stop gives -5.2% width / +5.3% height, rebound +0.7%.
// Press glow opacity (navrel-d0/d1, n-s/l/e-hold.txt): critically damped, in 0.100 s, out 0.500 s after 14 ms (rms 0.002);
// LittleGlow growth rides the same curve.
const GLOW_IN = springFromResponse(0.1, 1);
const GLOW_OUT = springFromResponse(0.5, 1);
const GLOW_OUT_DELAY = 14;

export class Jelly {
  constructor(glass, o = {}) {
    this.glass = glass;
    this.o = { response: 0.3, damping: 0.7, stretch: 0.00012, maxStretch: 0.06, lag: 0.002, maxLag: 2, pullMax: 4, pullShift: 0.5, pullStretch: 0.3, content: false, inertia: null, pop: null, ...o };
    this.popY = 1;
    this.ss = 0;
    this.sdx = 0;
    this._pop = null;
    const wobble = springFromResponse(this.o.response, this.o.damping);
    const firm = springFromResponse(0.3, 0.7);
    this.sx = new Spring(1, wobble);
    this.sy = new Spring(1, wobble);
    // o.press.h: the lens height has its own spring (iOS tab lens: width underdamped, height overdamped and later)
    this.hs = new Spring(1, springFromResponse(0.3, 1));
    this.x = new Spring(0, wobble);
    this.y = new Spring(0, wobble);
    this.scale = new Spring(1, firm);
    this.opacity = new Spring(glass.options.opacity ?? 1, firm);
    this.glow = new Spring(0, springFromResponse(0.25, 1));
    this._pull = { x: 0, y: 0 };
    // strain along the knob's own motion: impulse-driven damped spring (no target), per iOS frames
    this.strain = { s: 0, v: 0, dir: 1, pos: null, vel: 0, t: 0 };
    this._touch = null;
    this.vx = 0;
    this.vy = 0;
    this._last = null;
    this._stop = null;
  }

  destroy() {
    this._dead = true;
    this._stop?.();
    this._stop = null;
    this.onFrame = null;
  }

  configure(o) {
    Object.assign(this.o, o);
    const w = springFromResponse(this.o.response, this.o.damping);
    for (const s of [this.sx, this.sy, this.x, this.y]) Object.assign(s, w);
  }

  // Feed pointer positions (css px) while dragging.
  track(px, py, t = performance.now()) {
    const l = this._last;
    if (l && t > l.t) {
      const dt = Math.max((t - l.t) / 1000, 1 / 240);
      const k = Math.min(1, dt * 30);
      this.vx += ((px - l.x) / dt - this.vx) * k;
      this.vy += ((py - l.y) / dt - this.vy) * k;
    }
    this._last = { x: px, y: py, t };
    this._fresh = true;
    this.kick();
  }

  release() {
    if (this.glass.options.apple) Object.assign(this.glow, GLOW_OUT);
    this._glowHeld = false;
    this._last = null;
    this._pop = null;
    this._held = false;
    this._moving = false;
    this._pull = { x: 0, y: 0 };
    if (this.glass.options.apple) this._glowAt = performance.now() + GLOW_OUT_DELAY;
    else this.glow.target = 0;
    this.kick();
  }

  // Feed the knob's actual (clamped) position in css px; velocity changes kick the strain spring.
  // inertia.delay (s): iOS strain answers the knob's motion ~90 ms late (layer dump, slider drag).
  follow(x, t = performance.now()) {
    const d = (this.o.inertia?.delay ?? 0) * 1000;
    if (d > 0) (this._fq ||= []).push({ x, t: t + d });
    else this._feed(x, t);
    this.kick();
  }

  _feed(x, t) {
    const st = this.strain;
    if (st.pos != null && t > st.t) {
      const dt = Math.max((t - st.t) / 1000, 1 / 240);
      const v = (x - st.pos) / dt;
      const vs = st.vel + (v - st.vel) * Math.min(1, dt * (this.o.inertia?.smooth ?? 40));
      if (Math.abs(vs) > 20) st.dir = Math.sign(vs);
      st.v += (this.o.inertia?.k ?? 0) * (vs - st.vel) * st.dir;
      st.vel = vs;
    }
    st.pos = x;
    st.t = t;
  }

  // Offset of the finger from where the press started (css px).
  pull(dx, dy) {
    const m = this.o.pullMax;
    // pullExp / pullGain: the finger offset is bent by |d| ** pullExp and weighted per axis before the rubber band.
    const n = this.o.pullExp ?? 1, [gx, gy] = this.o.pullGain ?? [1, 1];
    const rb = (d, g) => Math.sign(d) * m * (1 - 1 / ((g * Math.abs(d) ** n * 0.55) / m + 1));
    this._pull = { x: rb(dx, gx), y: rb(dy, gy) };
    this.kick();
  }

  // Light the glass under a client-space point while pressed.
  touch(px, py, on = true) {
    this._touch = { x: px, y: py };
    if (on && !this._glowHeld && this.glass.options.apple) Object.assign(this.glow, GLOW_IN);
    this._glowHeld = on;
    this._glowAt = 0;
    this.glow.target = on ? 1 : 0;
    this.kick();
  }

  // `aspect` > 1 grows the pressed shape more vertically (iOS tab lens: x1.22 wide, x1.33 tall).
  press(scale = 1, opacity, aspect = 1) {
    this._aspect = scale > 1 ? aspect : 1;
    const ps0 = this.o.press, now = performance.now();
    this._hsOn = !!ps0?.h;
    if (this._hsOn) {
      const H = scale > 1 || !this.o.release?.h ? ps0.h : this.o.release.h, tgt = scale > 1 ? scale * aspect : 1;
      this._aspect = 1;
      Object.assign(this.hs, springFromResponse(H.response, H.damping));
      this.hs.velocity = (H.v0 ?? 0) * (tgt - this.hs.value);
      this.hs.target = tgt;
      this._hsAt = now + (H.delay ?? 0) * 1000;
    }
    this._scAt = 0;
    // iOS: grows critically-ish (~0.3 s), springs back underdamped (~24% of the step undershoot)
    const ps = this.o.press;
    if (ps && scale > 1 && scale >= this.scale.target) {
      // o.press: { response, damping, v0 (step fractions / s at touch-down), snap (opacity jumps) }
      Object.assign(this.scale, springFromResponse(ps.response, ps.damping));
      // ps.rekick (s delay): pressed again while still lifted, iOS re-kicks the lens with the full touch-down velocity (t-tg-int: 58.8 -> 64.4 pt)
      const re = ps.rekick != null && this.scale.target > 1;
      this.scale.velocity = ps.v0 * (scale - (re ? 1 : this.scale.value));
      this._scAt = now + ((re ? ps.rekick : ps.delay) ?? 0) * 1000;
      if (ps.snap && opacity != null) this.opacity.set(opacity);
      this._land = ps.land ? 0 : null;
    } else {
      this._land = null;
      const rl = this.o.release;
      if (scale < this.scale.target && rl) {
        Object.assign(this.scale, springFromResponse(rl.response, rl.damping));
        this.scale.velocity = -(rl.v0 ?? 0) * (this.scale.value - scale);
        this._scAt = now + (rl.delay ?? 0) * 1000;
      } else Object.assign(this.scale, scale >= this.scale.target ? springFromResponse(0.35, 0.85) : springFromResponse(0.4, 0.41));
    }
    this.scale.target = scale;
    if (opacity != null) this.opacity.target = opacity;
    this._pop = scale > 1 && this.o.pop ? { t0: performance.now() + this.o.pop.delay * 1000, amp: this.o.pop.amp } : null;
    this._held = scale > 1;
    this.kick();
  }

  // Throw an impulse into the springs (e.g. when a selection jumps).
  impulse(vx, vy = 0) {
    this.sx.velocity += Math.abs(vx) * this.o.stretch * 3;
    this.sy.velocity -= Math.abs(vx) * this.o.stretch * 1.5;
    this.x.velocity -= vx * this.o.lag * 3;
    this.y.velocity -= vy * this.o.lag * 3;
    this.kick();
  }

  kick() {
    if (this._stop || this._dead) return;
    this._stop = schedule((dt) => this._step(dt));
  }

  _step(dt) {
    const o = this.o;
    if (!this._fresh) {
      const d = Math.exp(-dt * 14);
      this.vx *= d;
      this.vy *= d;
    }
    this._fresh = false;
    const sp = Math.hypot(this.vx, this.vy);
    const s = Math.min(sp * o.stretch, o.maxStretch);
    const ax = sp > 1e-3 ? Math.abs(this.vx) / sp : 1;
    const ay = 1 - ax;
    const el = this.glass.el;
    const pw = Math.abs(this._pull.x) / Math.max(el.offsetWidth, 1) * o.pullStretch;
    const ph = Math.abs(this._pull.y) / Math.max(el.offsetHeight, 1) * o.pullStretch;
    const pc = o.pullCross ?? 0.5;
    this.sx.target = 1 + s * ax - s * 0.5 * ay + pw - ph * pc;
    this.sy.target = (1 + s * ay - s * 0.5 * ax + ph - pw * pc) * (this._aspect || 1);
    const clampLag = (v) => Math.max(-o.maxLag, Math.min(o.maxLag, -v * o.lag));
    this.x.target = clampLag(this.vx) + this._pull.x * o.pullShift;
    this.y.target = clampLag(this.vy) + this._pull.y * o.pullShift;
    const tn = performance.now();
    if (this._glowAt && performance.now() >= this._glowAt) { this._glowAt = 0; this.glow.target = 0; }
    for (const k of ['sx', 'sy', 'x', 'y', 'opacity', 'glow']) this[k].step(dt);
    if (tn >= (this._scAt || 0)) this.scale.step(dt);
    if (this._hsOn && tn >= (this._hsAt || 0)) this.hs.step(dt);
    const hy = this._hsOn ? this.hs.value / Math.max(this.scale.value, 1e-3) : 1;
    // o.press.land: iOS lift overshoots once, then lands exactly on its size on the way back (no undershoot)
    if (this._land != null) {
      const e = this.scale.value - this.scale.target;
      if (e > 0) this._land = 1;
      else if (this._land === 1) { this.scale.set(this.scale.target); this._land = null; }
    }
    const st = this.strain, In = o.inertia;
    const now = performance.now();
    while (this._fq?.length && this._fq[0].t <= now) { const q = this._fq.shift(); this._feed(q.x, q.t); }
    if (In) {
      // knob stopped receiving positions: treat as standing still
      if (!this._fq?.length && now - st.t > 50 && st.vel !== 0) { st.v -= In.k * st.vel * st.dir; st.vel = 0; }
      const om = (2 * Math.PI) / In.period;
      let h = Math.min(dt, 0.064);
      while (h > 0) {
        const q = Math.min(h, 1 / 240);
        st.v += (-om * om * st.s - 2 * In.zeta * om * st.v) * q;
        st.s += st.v * q;
        h -= q;
      }
      st.s = Math.max(-In.max, Math.min(In.max, st.s));
      if (Math.abs(st.s) < 1e-4 && Math.abs(st.v) < 1e-3) { st.s = 0; st.v = 0; }
    }
    const ss = In ? st.s : 0;
    // tab lens pop (out/stop/tab2.mp4): after press, and again once a drag comes to rest
    const P = o.pop;
    if (P && this._held) {
      if (sp > 150) this._moving = true;
      else if (this._moving && sp < 20) { this._moving = false; this._pop = { t0: performance.now() + P.stopDelay * 1000, amp: P.stopAmp }; }
    }
    let py = 1;
    if (P && this._pop) {
      const tau = (performance.now() - this._pop.t0) / 1000;
      const sm = (u) => u * u * (3 - 2 * u);
      if (tau >= P.rise + P.fall) this._pop = null;
      else if (tau > 0) py = 1 + this._pop.amp * (tau < P.rise ? sm(tau / P.rise) : 1 - sm((tau - P.rise) / P.fall));
    }
    this.popY = py;
    if (this._touch) {
      // LittleGlow diameter 1.5 h x press scale while held; on release it grows to 4x (6 h) as it fades (n-s-hold, b-hold).
      const g = Math.max(0, this.glow.value), s = this.scale.value, h = this.glass.el?.offsetHeight || 0;
      this.glass.setTouch(this._touch.x, this._touch.y, g, 0.75 * h * (this._glowHeld ? s : s * g + 4 * (1 - g)));
    }
    this.glass.options.opacity = Math.max(0, Math.min(1, this.opacity.value));
    if (o.content) {
      const sc = this.scale.value;
      el.style.transform = `translate(${this.x.value}px,${this.y.value}px) scale(${this.sx.value * sc},${this.sy.value * sc * py * hy})`;
      this.glass.setDeform({ sx: 1, sy: 1, x: 0, y: 0, scale: 1 });
    } else {
      const w = el.offsetWidth * this.scale.value * this.sx.value;
      // In.log: strain is ln(w/w0) with the area kept (iOS lens: ln sy = -1.02 ln sx)
      this.ssx = In?.log ? Math.exp(ss) : 1 + ss; this.ssy = In?.log ? Math.exp(-(In.ky ?? 1) * (this.kyScale ?? 1) * ss) : 1 - ss;
      this.ss = ss; this.sdx = -(this.shiftDir ?? st.dir) * (this.ssx - 1) * w / 2;
      this.glass.setDeform({ sx: this.sx.value * this.ssx * (this.gx ?? 1), sy: this.sy.value * this.ssy * py * hy, x: this.x.value + this.sdx, y: this.y.value, scale: this.scale.value });
    }
    this.onFrame?.(this);
    const settled = sp < 0.5 && !this._pop && !this._glowAt && tn >= (this._scAt || 0) && (!this._hsOn || (tn >= (this._hsAt || 0) && this.hs.settled)) && !this._fq?.length && (!In || (st.s === 0 && st.v === 0 && st.vel === 0)) && ['sx', 'sy', 'x', 'y', 'scale', 'opacity', 'glow'].every((k) => this[k].settled);
    if (settled) this._stop = null;
    return !settled;
  }
}
