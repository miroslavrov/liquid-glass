import { VERT, COPY, BLUR, GLASS } from './shaders.js';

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
    uniforms[info.name] = gl.getUniformLocation(p, info.name);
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
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.a = new Target(gl);
    this.b = new Target(gl);
    this.textures = new Map();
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

  draw(prog, target, w, h, setup) {
    const gl = this.gl;
    gl.useProgram(prog.p);
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(0, target.h - h, w, h);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, this.ch - h, w, h);
    }
    setup(prog.u, gl);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // job: { backdrop, region:{x,y,w,h}, regionScale, blur, out:{w,h}, uniforms:{...}, ctx }
  render(job) {
    const gl = this.gl;
    const { backdrop, region, regionScale, blur } = job;
    const rw = Math.max(1, Math.ceil(region.w * regionScale));
    const rh = Math.max(1, Math.ceil(region.h * regionScale));
    this.a.ensure(rw, rh);
    this.b.ensure(rw, rh);
    gl.disable(gl.BLEND);

    const tex = this.texture(backdrop);
    const img = backdrop.imageRect();
    // The targets may be larger than the region; texture coords are rescaled via uRegion.
    const fx = rw / this.a.w;
    const fy = rh / this.a.h;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this.draw(this.copy, this.a, rw, rh, (u) => {
      gl.uniform1i(u.uImg, 0);
      gl.uniform4f(u.uRegion, region.x, region.y, region.w, region.h);
      gl.uniform4f(u.uImgRect, img.x, img.y, img.w, img.h);
      gl.uniform4fv(u.uFill, backdrop.fill);
    });

    const sigma = blur * regionScale;
    if (sigma >= 0.35) {
      gl.bindTexture(gl.TEXTURE_2D, this.a.tex);
      this.draw(this.blur, this.b, rw, rh, (u) => {
        gl.uniform1i(u.uTex, 0);
        gl.uniform2f(u.uTexel, 1 / this.a.w, 0);
        gl.uniform1f(u.uSigma, sigma);
        gl.uniform2f(u.uScale, fx, fy);
      });
      gl.bindTexture(gl.TEXTURE_2D, this.b.tex);
      this.draw(this.blur, this.a, rw, rh, (u) => {
        gl.uniform1i(u.uTex, 0);
        gl.uniform2f(u.uTexel, 0, 1 / this.b.h);
        gl.uniform1f(u.uSigma, sigma);
        gl.uniform2f(u.uScale, fx, fy);
      });
    }

    // Blur samples use uv over the full target; map region into the sub-rect actually used.
    const { out } = job;
    if (out.w > this.cw || out.h > this.ch) {
      this.cw = Math.max(this.cw, out.w);
      this.ch = Math.max(this.ch, out.h);
      this.canvas.width = this.cw;
      this.canvas.height = this.ch;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.a.tex);
    gl.clearColor(0, 0, 0, 0);
    this.draw(this.glass, null, out.w, out.h, (u) => {
      gl.uniform1i(u.uTex, 0);
      // uRegion expressed so that region rect maps to [0,fx]x[1-fy,1] of the target.
      gl.uniform4f(u.uRegion, region.x, region.y, region.w / fx, region.h / fy);
      const U = job.uniforms;
      for (const k in U) {
        const loc = u[k];
        if (!loc) continue;
        const v = U[k];
        if (typeof v === 'number') gl.uniform1f(loc, v);
        else if (v.length === 2) gl.uniform2fv(loc, v);
        else if (v.length === 3) gl.uniform3fv(loc, v);
        else gl.uniform4fv(loc, v);
      }
    });

    const ctx = job.ctx;
    ctx.clearRect(0, 0, out.w, out.h);
    ctx.drawImage(this.canvas, 0, 0, out.w, out.h, 0, 0, out.w, out.h);
  }
}
