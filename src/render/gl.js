import { VERT, COPY, BLUR, GLASS, PLACE, AP_DS, AP_K } from './shaders.js';

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('[liquid-glass] shader: ' + gl.getShaderInfoLog(s));
  return s;
}

function program(gl, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('[liquid-glass] link: ' + gl.getProgramInfoLog(p));
  const uniforms = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    uniforms[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
  }
  return { p, u: uniforms };
}

class Target {
  constructor(gl) {
    this.gl = gl;
    this.tex = gl.createTexture();
    this.fbo = gl.createFramebuffer();
    this.w = this.h = 0;
  }
  ensure(w, h) {
    const gl = this.gl;
    if (w <= this.w && h <= this.h) return;
    this.w = Math.max(w, this.w);
    this.h = Math.max(h, this.h);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.w, this.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
  }
}

export class GLRenderer {
  static flushes = 0;
  static supported() {
    try {
      return !!document.createElement('canvas').getContext('webgl2');
    } catch {
      return false;
    }
  }

  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('[liquid-glass] WebGL2 unavailable');
    this.gl = gl;
    this.copy = program(gl, COPY);
    this.blur = program(gl, BLUR);
    this.glass = program(gl, GLASS);
    this.place = program(gl, PLACE);
    this.apds = program(gl, AP_DS);
    this.apk = program(gl, AP_K);
    this.atlas = new Target(gl);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.a = new Target(gl);
    this.b = new Target(gl);
    this.textures = new Map();
    this.layers = new Map();
    this.frame = 0;
    this.cw = this.ch = 0;
  }

  texture(backdrop) {
    const gl = this.gl;
    const src = backdrop.source;
    let entry = this.textures.get(src);
    if (!entry) {
      entry = { tex: gl.createTexture(), version: -1, frame: -1 };
      this.textures.set(src, entry);
    }
    const dynamic = backdrop.dynamic || src instanceof HTMLVideoElement;
    if (entry.version !== backdrop.version || dynamic) {
      gl.bindTexture(gl.TEXTURE_2D, entry.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      entry.version = backdrop.version;
    }
    return entry.tex;
  }

  draw(prog, target, w, h, setup, x = 0, y = 0) {
    const gl = this.gl;
    gl.useProgram(prog.p);
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(x, target.h - y - h, w, h);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(x, this.ch - y - h, w, h);
    }
    setup(prog.u, gl);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Blurred copy of the backdrop around the viewport, cached per (backdrop, sigma).
  // Scrolling only re-runs the cheap glass pass; the blur is redone when the image moves.
  layer(backdrop, blur) {
    const gl = this.gl;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const scale = dpr * Math.max(0.2, Math.min(1, 2.5 / Math.max(blur, 1e-3)));
    const m = 160;
    const region = { x: -m, y: -m, w: innerWidth + m * 2, h: innerHeight + m * 2 };
    const img = backdrop.imageRect();
    const dyn = backdrop.dynamic || backdrop.source instanceof HTMLVideoElement;
    const key = [backdrop.version, blur.toFixed(2), scale.toFixed(3), img.x | 0, img.y | 0, img.w | 0, img.h | 0, region.w | 0, region.h | 0, dyn ? this.frame : 0].join();
    let byB = this.layers.get(backdrop);
    if (!byB) this.layers.set(backdrop, (byB = new Map()));
    const sk = blur.toFixed(2);
    let e = byB.get(sk);
    if (!e) byB.set(sk, (e = { key: '', t: new Target(gl), tmp: new Target(gl), region, fx: 1, fy: 1 }));
    if (e.key === key) return e;
    e.key = key;
    e.region = region;
    const rw = Math.min(4096, Math.max(1, Math.ceil(region.w * scale)));
    const rh = Math.min(4096, Math.max(1, Math.ceil(region.h * scale)));
    e.t.ensure(rw, rh);
    e.tmp.ensure(rw, rh);
    gl.disable(gl.BLEND);
    const fx = rw / e.t.w;
    const fy = rh / e.t.h;
    e.fx = fx;
    e.fy = fy;
    this._copy(backdrop, e.t, rw, rh, region, img, false);
    this._blur(e, rw, rh, blur * (rw / region.w));
    return e;
  }

  // Page content blurred in its own coordinates, so scrolling it needs no re-blur.
  contentLayer(c, blur) {
    const gl = this.gl;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const m = Math.ceil(blur * 3 + 2);
    const r = c.rect();
    const region = { x: -m, y: -m, w: r.w + m * 2, h: r.h + m * 2 };
    const scale = Math.min(dpr * Math.max(0.2, Math.min(1, 2.5 / Math.max(blur, 1e-3))), 4096 / Math.max(region.w, region.h));
    const key = [c.version, blur.toFixed(2), scale.toFixed(3), region.w | 0, region.h | 0].join();
    let byC = this.layers.get(c);
    if (!byC) this.layers.set(c, (byC = new Map()));
    const sk = blur.toFixed(2);
    let e = byC.get(sk);
    if (!e) byC.set(sk, (e = { key: '', t: new Target(gl), tmp: new Target(gl), region, fx: 1, fy: 1 }));
    if (e.key === key) return e;
    e.key = key;
    e.region = region;
    const rw = Math.max(1, Math.ceil(region.w * scale));
    const rh = Math.max(1, Math.ceil(region.h * scale));
    e.t.ensure(rw, rh);
    e.tmp.ensure(rw, rh);
    e.fx = rw / e.t.w;
    e.fy = rh / e.t.h;
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture(c));
    this.draw(this.place, e.t, rw, rh, (u) => {
      gl.uniform1i(u.uTex, 0);
      gl.uniform4f(u.uRegion, region.x, region.y, region.w, region.h);
      gl.uniform4f(u.uJob, 0, 0, r.w, r.h);
      gl.uniform4f(u.uAtlas, 0, 1, 1, -1); // content texture is top-down
      gl.uniform2f(u.uAtlasSize, 1, 1);
    });
    this._blur(e, rw, rh, blur * (rw / region.w));
    return e;
  }

  // backdrop image (+ page content layer) for a screen region, unblurred
  _copy(bd, target, rw, rh, region, img = bd.imageRect(), withContent = true, scrim = null) {
    const gl = this.gl;
    const c = withContent && bd.content?.ready ? bd.content : null;
    const cr = c ? c.rect() : { x: 0, y: 0, w: 1, h: 1 };
    if (c) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.texture(c));
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture(bd));
    this.draw(this.copy, target, rw, rh, (u) => {
      gl.uniform1i(u.uImg, 0);
      gl.uniform1i(u.uCont, 1);
      gl.uniform4f(u.uRegion, region.x, region.y, region.w, region.h);
      gl.uniform4f(u.uImgRect, img.x, img.y, img.w, img.h);
      gl.uniform4fv(u.uFill, bd.fill);
      gl.uniform4f(u.uContRect, cr.x, cr.y, cr.w, cr.h);
      gl.uniform1f(u.uHasCont, c ? 1 : 0);
      gl.uniform4fv(u.uScrim, scrim || [0, 0, 0, 0]);
    });
  }

  _blur(e, rw, rh, sigma) {
    const gl = this.gl;
    const fx = e.fx, fy = e.fy;
    if (sigma >= 0.35) {
      gl.bindTexture(gl.TEXTURE_2D, e.t.tex);
      this.draw(this.blur, e.tmp, rw, rh, (u) => {
        gl.uniform1i(u.uTex, 0);
        gl.uniform2f(u.uTexel, 1 / e.t.w, 0);
        gl.uniform1f(u.uSigma, sigma);
        gl.uniform2f(u.uScale, fx, fy);
      });
      gl.bindTexture(gl.TEXTURE_2D, e.tmp.tex);
      this.draw(this.blur, e.t, rw, rh, (u) => {
        gl.uniform1i(u.uTex, 0);
        gl.uniform2f(u.uTexel, 0, 1 / e.tmp.h);
        gl.uniform1f(u.uSigma, sigma);
        gl.uniform2f(u.uScale, fx, fy);
      });
    }
  }

  // iOS 27 glass source: a pyramid with 8/3 pt texels. Level 0 is a 4x4 px box per texel followed by
  // the 13-tap kernel; each mip applies the same kernel to the level above it.
  _apPyramid(e, region, texel = 8 / 3) {
    const gl = this.gl, N = 8, T = Math.max(texel, region.w / 2048, region.h / 2048);
    const w0 = Math.max(1, Math.round(region.w / T)), h0 = Math.max(1, Math.round(region.h / T));
    const P = (this.apP ||= { tex: gl.createTexture(), fbo: gl.createFramebuffer(), b: new Target(gl), w: 0, h: 0 });
    const lw = (k) => Math.max(1, w0 >> k), lh = (k) => Math.max(1, h0 >> k);
    gl.bindTexture(gl.TEXTURE_2D, P.tex);
    if (P.w !== w0 || P.h !== h0) {
      for (let k = 0; k < N; k++) gl.texImage2D(gl.TEXTURE_2D, k, gl.RGBA8, lw(k), lh(k), 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      P.w = w0;
      P.h = h0;
    }
    P.b.ensure(w0, h0);
    const px = 1 / (devicePixelRatio || 1);
    gl.bindTexture(gl.TEXTURE_2D, e.t.tex);
    this.draw(this.apds, P.b, w0, h0, (u) => {
      gl.uniform1i(u.uTex, 0);
      gl.uniform2f(u.uScale, e.fx, e.fy);
      gl.uniform2f(u.uOff, (px * e.fx) / region.w, (px * e.fy) / region.h);
    });
    const level = (k) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, P.tex, k);
      return { fbo: P.fbo, h: lh(k) };
    };
    gl.bindTexture(gl.TEXTURE_2D, P.b.tex);
    this.draw(this.apk, level(0), w0, h0, (u) => {
      gl.uniform1i(u.uTex, 0);
      gl.uniform2f(u.uScale, w0 / P.b.w, h0 / P.b.h);
      gl.uniform2f(u.uTexel, 1 / P.b.w, 1 / P.b.h);
    });
    for (let k = 1; k < N; k++) {
      gl.bindTexture(gl.TEXTURE_2D, P.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, k - 1);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, k);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      this.draw(this.apk, level(k), lw(k), lh(k), (u) => {
        gl.uniform1i(u.uTex, 0);
        gl.uniform2f(u.uScale, 1, 1);
        gl.uniform2f(u.uTexel, 1 / lw(k - 1), 1 / lh(k - 1));
      });
    }
    gl.bindTexture(gl.TEXTURE_2D, P.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, N - 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return P;
  }

  // Backdrop for a glass that sits on top of other glass: the backdrop plus every finished
  // glass below it (painted this frame), blurred with this glass's sigma.
  compose(j, below) {
    const gl = this.gl;
    const blur = j.blur;
    // overlays (the tab lens row) are shown magnified, so keep them at full device resolution
    const dpr = j.mips ? devicePixelRatio || 1 : j.overlay ? (devicePixelRatio || 1) * 1.5 : Math.min(devicePixelRatio || 1, 2);
    // the iOS source pyramid starts from a 4x4 box of device pixels per texel: capture at full resolution
    const scale = j.mips ? dpr : dpr * Math.max(0.2, Math.min(1, 2.5 / Math.max(blur, 1e-3)));
    const apT = j.mips ? j.uniforms.uAp?.[72] || 8 / 3 : 0;
    const m = j.mips ? Math.max(16, 48 * apT) : 64 + blur * 3;
    const [ox, oy] = j.uniforms.uCanvasOrigin, [cw, ch] = j.uniforms.uCanvasSize;
    const region = { x: ox - m, y: oy - m, w: cw + m * 2, h: ch + m * 2 };
    const e = (this.comp ||= { t: new Target(gl), tmp: new Target(gl) });
    const rw = Math.min(4096, Math.max(1, Math.ceil(region.w * scale)));
    const rh = Math.min(4096, Math.max(1, Math.ceil(region.h * scale)));
    e.t.ensure(rw, rh);
    e.tmp.ensure(rw, rh);
    e.region = region;
    e.fx = rw / e.t.w;
    e.fy = rh / e.t.h;
    gl.disable(gl.BLEND);
    this._copy(j.backdrop, e.t, rw, rh, region, undefined, true, j.scrim);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas.tex);
    for (const i of below) {
      this.draw(this.place, e.t, rw, rh, (u) => {
        gl.uniform1i(u.uTex, 0);
        gl.uniform4f(u.uRegion, region.x, region.y, region.w, region.h);
        gl.uniform4f(u.uJob, ...i.uniforms.uCanvasOrigin, ...i.uniforms.uCanvasSize);
        gl.uniform4f(u.uAtlas, i.x, i.y, i.out.w, i.out.h);
        gl.uniform2f(u.uAtlasSize, this.atlas.w, this.atlas.h);
        gl.uniform1f(u.uFade, 0);
      });
    }
    // content that sits between the glass below and this glass (e.g. the selected-style tab row under the tab lens)
    // afterBlur: the content is bent by the lens but keeps its own sharpness (the menu rows inside its droplet)
    const ov = j.overlay;
    const drawOverlay = () => {
      const r = ov.rect();
      gl.bindTexture(gl.TEXTURE_2D, this.texture(ov.layer));
      this.draw(this.place, e.t, rw, rh, (u) => {
        gl.uniform1i(u.uTex, 0);
        gl.uniform4f(u.uRegion, region.x, region.y, region.w, region.h);
        gl.uniform4f(u.uJob, r.x, r.y, r.w, r.h);
        gl.uniform4f(u.uAtlas, 0, 1, 1, -1);
        gl.uniform2f(u.uAtlasSize, 1, 1);
        gl.uniform1f(u.uFade, 1 - (ov.opacity ?? 1));
      });
      ov.layer.used = true;
    };
    if (ov?.layer.ready && !ov.afterBlur && !ov.post) drawOverlay();
    gl.disable(gl.BLEND);
    e.ap = j.mips ? this._apPyramid(e, region, apT) : null;
    if (!j.mips) this._blur(e, rw, rh, blur * (rw / region.w));
    if (ov?.layer.ready && ov.afterBlur && !ov.post) { gl.enable(gl.BLEND); drawOverlay(); gl.disable(gl.BLEND); }
    return e;
  }

  // job: { backdrop, blur, out:{w,h}, uniforms:{...}, ctx }
  // Jobs are queued and drawn together into one atlas by flush(): copying each
  // element out right after drawing it forces a GPU sync per element.
  render(job) {
    (this.queue ||= []).push(job);
  }

  flush() {
    const jobs = this.queue;
    if (!jobs?.length) return;
    GLRenderer.flushes++;
    this.queue = [];
    const gl = this.gl;
    const MAX = 4096;
    let x = 0, y = 0, row = 0, W = 0;
    // paint order: later in the document = on top
    jobs.sort((a, b) => (a.el && b.el && a.el !== b.el ? (a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1) : 0));
    for (const j of jobs) {
      if (x + j.out.w > MAX) { x = 0; y += row; row = 0; }
      j.x = x; j.y = y;
      x += j.out.w; row = Math.max(row, j.out.h); W = Math.max(W, x);
    }
    const H = y + row;
    if (W > this.cw || H > this.ch) {
      this.cw = Math.max(this.cw, W);
      this.ch = Math.max(this.ch, H);
      this.canvas.width = this.cw;
      this.canvas.height = this.ch;
    }
    this.atlas.ensure(this.cw, this.ch);
    const over = (a, b) => {
      const [ax, ay] = a.uniforms.uCanvasOrigin, [aw, ah] = a.uniforms.uCanvasSize;
      const [bx, by] = b.uniforms.uCanvasOrigin, [bw, bh] = b.uniforms.uCanvasSize;
      return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
    };
    // glass whose element is hidden (the menu's source button while its droplet is out) is not part of the backdrop
    const shown = (el) => !el?.checkVisibility || el.checkVisibility({ visibilityProperty: true });
    const done = [];
    for (const j of jobs) {
      const below = j.isolate ? [] : done.filter((i) => i.backdrop === j.backdrop && !(j.group && i.group === j.group) && over(i, j) && shown(i.el));
      const e = below.length || j.mips || (j.overlay?.layer.ready && !j.overlay.post) ? this.compose(j, below) : this.layer(j.backdrop, j.blur);
      const ct = !below.length && j.backdrop.content?.ready ? j.backdrop.content : null;
      const ce = ct && this.contentLayer(ct, j.blur);
      const cr = ct && ct.rect();
      const es = j.sharp > 0 && !below.length ? this.layer(j.backdrop, j.sharp) : null;
      const ces = es && ct && this.contentLayer(ct, j.sharp);
      done.push(j);
      const { region, fx, fy } = e;
      gl.disable(gl.BLEND);
      if (ce) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, ce.t.tex);
      }
      if (es) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, es.t.tex);
        if (ces) {
          gl.activeTexture(gl.TEXTURE3);
          gl.bindTexture(gl.TEXTURE_2D, ces.t.tex);
        }
      }
      // post: content bent by the lens but drawn over the glass tone (the menu rows inside its droplet)
      const po = j.overlay?.post && j.overlay.layer.ready ? j.overlay : null;
      const pr = po && po.rect();
      if (po) {
        gl.activeTexture(gl.TEXTURE4);
        gl.bindTexture(gl.TEXTURE_2D, this.texture(po.layer));
        po.layer.used = true;
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, e.ap ? e.ap.tex : e.t.tex);
      this.draw(this.glass, this.atlas, j.out.w, j.out.h, (u) => {
        gl.uniform1i(u.uTex, 0);
        gl.uniform1i(u.uPost, 4);
        gl.uniform4f(u.uPostRect, pr ? pr.x : 0, pr ? pr.y : 0, pr ? pr.w : 1, pr ? pr.h : 1);
        gl.uniform1f(u.uPostOn, po ? 1 : 0);
        gl.uniform1i(u.uCont, 1);
        if (ce) gl.uniform4f(u.uContRect, cr.x + ce.region.x, cr.y + ce.region.y, ce.region.w, ce.region.h);
        gl.uniform3f(u.uContF, ce ? ce.fx : 0, ce ? ce.fy : 0, ce ? 1 : 0);
        // region rect maps to [0,fx]x[1-fy,1] of the blur target
        gl.uniform4f(u.uRegion, region.x, region.y, e.ap ? region.w : region.w / fx, e.ap ? region.h : region.h / fy);
        gl.uniform1i(u.uTexS, es ? 2 : 0);
        gl.uniform1i(u.uContS, ces ? 3 : 1);
        if (es) gl.uniform4f(u.uRegionS, es.region.x, es.region.y, es.region.w / es.fx, es.region.h / es.fy);
        if (ces) gl.uniform4f(u.uContRectS, cr.x + ces.region.x, cr.y + ces.region.y, ces.region.w, ces.region.h);
        gl.uniform3f(u.uContFS, ces ? ces.fx : 0, ces ? ces.fy : 0, ces ? 1 : 0);
        const U = j.uniforms;
        for (const k in U) {
          const loc = u[k];
          if (!loc) continue;
          const v = U[k];
          if (typeof v === 'number') gl.uniform1f(loc, v);
          else if (v.length === 5 || v.length === 9) gl.uniform1fv(loc, v);
          else if (v.length === 2) gl.uniform2fv(loc, v);
          else if (v.length === 3) gl.uniform3fv(loc, v);
          else gl.uniform4fv(loc, v);
        }
        if (!es && u.uSharp) gl.uniform4f(u.uSharp, 0, 0, 0, 0);
        if (u.uApLod) gl.uniform1f(u.uApLod, 0);
      }, j.x, j.y);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.atlas.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, this.atlas.h - this.ch, this.cw, this.atlas.h, 0, 0, this.cw, this.ch, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (const j of jobs) {
      j.ctx.clearRect(0, 0, j.out.w, j.out.h);
      j.ctx.drawImage(this.canvas, j.x, j.y, j.out.w, j.out.h, 0, 0, j.out.w, j.out.h);
    }
  }
}
