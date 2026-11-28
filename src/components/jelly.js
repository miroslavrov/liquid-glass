import { Spring, springFromResponse } from '../core/spring.js';
import { schedule } from '../core/scheduler.js';

// Velocity-driven squash & stretch. Slow drags barely deform the shape; fast flicks
// stretch it along the motion and the under-damped springs wobble it back on release.
export class Jelly {
  constructor(glass, o = {}) {
    this.glass = glass;
    this.o = { response: 0.42, damping: 0.48, stretch: 0.0011, maxStretch: 0.32, lag: 0.012, maxLag: 10, ...o };
    const wobble = springFromResponse(this.o.response, this.o.damping);
    const firm = springFromResponse(0.3, 0.72);
    this.sx = new Spring(1, wobble);
    this.sy = new Spring(1, wobble);
    this.x = new Spring(0, wobble);
    this.y = new Spring(0, wobble);
    this.scale = new Spring(1, firm);
    this.opacity = new Spring(glass.options.opacity ?? 1, firm);
    this.vx = 0;
    this.vy = 0;
    this._last = null;
    this._stop = null;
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
    this._last = null;
  }

  press(scale = 1, opacity) {
    this.scale.target = scale;
    if (opacity != null) this.opacity.target = opacity;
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
    if (this._stop) return;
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
    this.sx.target = 1 + s * ax - s * 0.5 * ay;
    this.sy.target = 1 + s * ay - s * 0.5 * ax;
    const clampLag = (v) => Math.max(-o.maxLag, Math.min(o.maxLag, -v * o.lag));
    this.x.target = clampLag(this.vx);
    this.y.target = clampLag(this.vy);
    for (const k of ['sx', 'sy', 'x', 'y', 'scale', 'opacity']) this[k].step(dt);
    this.glass.options.opacity = Math.max(0, Math.min(1, this.opacity.value));
    this.glass.setDeform({ sx: this.sx.value, sy: this.sy.value, x: this.x.value, y: this.y.value, scale: this.scale.value });
    this.onFrame?.(this);
    const settled = sp < 0.5 && ['sx', 'sy', 'x', 'y', 'scale', 'opacity'].every((k) => this[k].settled);
    if (settled) this._stop = null;
    return !settled;
  }
}
