export const VERT = `#version 300 es
in vec2 aPos;
out vec2 vPos;
void main() {
  vPos = aPos;
  gl_Position = vec4(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0, 0.0, 1.0);
}`;

// Copies the visible part of the backdrop (in screen space) into a region texture.
export const COPY = `#version 300 es
precision highp float;
in vec2 vPos;
out vec4 o;
uniform sampler2D uImg;
uniform vec4 uRegion;   // region rect, screen css px
uniform vec4 uImgRect;  // where the image is drawn, screen css px
uniform vec4 uFill;     // colour behind the image (premultiplied)
uniform sampler2D uCont; // page content drawn over the image (DomLayer)
uniform vec4 uContRect;
uniform float uHasCont;
uniform vec4 uScrim;    // dimming layer over everything (premultiplied), e.g. the sheet scrim
void main() {
  vec2 s = uRegion.xy + vPos * uRegion.zw;
  vec2 uv = (s - uImgRect.xy) / uImgRect.zw;
  vec4 c = texture(uImg, clamp(uv, vec2(0.0), vec2(1.0)));
  o = c + uFill * (1.0 - c.a);
  if (uHasCont > 0.5) {
    vec2 cu = (s - uContRect.xy) / uContRect.zw;
    if (all(greaterThanEqual(cu, vec2(0.0))) && all(lessThanEqual(cu, vec2(1.0)))) {
      vec4 k = texture(uCont, cu);
      o = k + o * (1.0 - k.a);
    }
  }
  o = uScrim + o * (1.0 - uScrim.a);
}`;

// Places one finished glass (atlas sub-rect) at its screen rect inside a region texture,
// so glass painted above it refracts it like any other backdrop.
export const PLACE = `#version 300 es
precision highp float;
in vec2 vPos;
out vec4 o;
uniform sampler2D uTex;
uniform vec4 uRegion;    // region rect, screen css px
uniform vec4 uJob;       // finished glass canvas rect, screen css px
uniform vec4 uAtlas;     // its sub-rect in the atlas, px (top-left origin)
uniform vec2 uAtlasSize;
uniform float uFade;     // 1 - opacity, so an unset uniform draws fully
void main() {
  vec2 q = (uRegion.xy + vPos * uRegion.zw - uJob.xy) / uJob.zw;
  if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) { o = vec4(0.0); return; }
  vec2 px = vec2(uAtlas.x + q.x * uAtlas.z, uAtlasSize.y - uAtlas.y - q.y * uAtlas.w);
  o = texture(uTex, px / uAtlasSize) * (1.0 - uFade);
}`;

// Separable gaussian blur.
export const BLUR = `#version 300 es
precision highp float;
in vec2 vPos;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uTexel;     // direction * 1/size
uniform float uSigma;    // in texels
uniform vec2 uScale;     // used fraction of the target
void main() {
  vec2 uv = vec2(vPos.x * uScale.x, 1.0 - vPos.y * uScale.y);
  if (uSigma < 0.35) { o = texture(uTex, uv); return; }
  float radius = ceil(uSigma * 3.0);
  float stepPx = max(1.0, radius / 32.0);
  vec4 acc = vec4(0.0);
  float wsum = 0.0;
  for (int i = -64; i <= 64; i++) {
    float x = float(i) * stepPx;
    if (abs(x) > radius) continue;
    float w = exp(-0.5 * x * x / (uSigma * uSigma));
    acc += texture(uTex, uv + uTexel * x) * w;
    wsum += w;
  }
  o = acc / wsum;
}`;

// iOS 27 glass source pyramid. AP_DS: 4 bilinear taps at +-1 device px (a 4x4 box per texel).
export const AP_DS = `#version 300 es
precision highp float;
in vec2 vPos;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uScale;
uniform vec2 uOff;
void main() {
  vec2 uv = vec2(vPos.x * uScale.x, 1.0 - vPos.y * uScale.y);
  o = 0.25 * (texture(uTex, uv - uOff) + texture(uTex, uv + uOff) + texture(uTex, uv + vec2(uOff.x, -uOff.y)) + texture(uTex, uv + vec2(-uOff.x, uOff.y)));
}`;

// AP_K: the 13-tap kernel used for level 0 and for every mip (taps at 1.960085 and 3.920676 texels).
export const AP_K = `#version 300 es
precision highp float;
in vec2 vPos;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uScale;
uniform vec2 uTexel;
vec4 S(vec2 uv, vec2 d) { return textureLod(uTex, uv + d, 0.0); }
void main() {
  vec2 uv = vec2(vPos.x * uScale.x, 1.0 - vPos.y * uScale.y);
  vec2 a = uTexel * 1.960085, b = uTexel * 3.920676;
  o = 0.105497 * S(uv, vec2(0.0))
    + 0.090186 * (S(uv, vec2(a.x, 0.0)) + S(uv, vec2(-a.x, 0.0)) + S(uv, vec2(0.0, a.y)) + S(uv, vec2(0.0, -a.y)))
    + 0.077098 * (S(uv, a) + S(uv, -a) + S(uv, vec2(a.x, -a.y)) + S(uv, vec2(-a.x, a.y)))
    + 0.056341 * (S(uv, vec2(b.x, 0.0)) + S(uv, vec2(-b.x, 0.0)) + S(uv, vec2(0.0, b.y)) + S(uv, vec2(0.0, -b.y)));
}`;

export const GLASS = `#version 300 es
precision highp float;
in vec2 vPos;
out vec4 o;
uniform sampler2D uTex;
uniform vec4 uRegion;
uniform vec2 uCanvasOrigin;
uniform vec2 uCanvasSize;
uniform vec2 uCenter;
uniform vec2 uHalf;
uniform float uExtent;
uniform float uN;
uniform vec4 uSC;          // w > 0: Apple continuous-corner SDF, x = corner radius, yz = circular-corner flags per axis
uniform vec4 uEl2a;        // second SDF element (iOS morph pivot): offset from uCenter xy, half size zw
uniform vec4 uEl2b;        // its corner radius, flags yz, w > 0 enables; joined by a plain min like iOS
uniform float uSE;          // > 0: the whole outline is the superellipse |x/a|^n + |y/b|^n = 1 (menu droplet)
uniform float uDpr;
uniform float uScale;      // css px -> screen px
uniform float uBezel;
uniform float uThickness;
uniform float uProfile;
uniform float uIor;
uniform float uRefract;
uniform float uDispersion;
uniform float uSaturation;
uniform float uBrightness;
uniform float uContrast;
uniform vec4 uF0; uniform vec4 uF1; uniform vec4 uF2; uniform vec4 uF3; // fill layers: rgb, opacity
uniform vec4 uFM;                                                       // blend mode per fill (-1 = off)
uniform vec4 uS0; uniform vec4 uS1; uniform vec4 uS2;                   // inner shadows: offset.xy, blur, spread
uniform vec4 uSC0; uniform vec4 uSC1; uniform vec4 uSC2;                // inner shadow rgb, mode
uniform vec4 uStroke;      // inside stroke rgb, opacity
uniform float uStrokeW;
uniform vec4 uRimBurn;     // outline value, side value, outline spread, side offset
uniform vec2 uLight;
uniform float uLightIntensity;
uniform float uRim;
uniform float uGlare;
uniform vec4 uShadow;
uniform float uOpacity;
uniform vec4 uLens;        // measured lens: A, b (screen px), exponent, enabled
uniform float uLut[9];     // measured tone curve on luma, inputs 0, 1/8 .. 1
uniform float uLutSat;
uniform float uLift;       // uniform brightening while touched (iOS tab bar: +11 levels)
uniform float uWash;       // mix toward white while touched (iOS .glassProminent)
uniform float uLensB;      // measured lens strength on the bottom rim (tab bar: ~0)
uniform vec3 uLensZ;       // measured lens interior: zoom - 1, shift x, shift y (screen px)
uniform vec2 uRimBlur;     // measured lens: footprint along the normal at the edge (px), falloff exponent
uniform vec3 uFade;        // opaque fade-in from a brightness (x) / contrast (y) tone of the backdrop; z=1 on
uniform vec4 uTouch;       // interactive glow: local xy, radius, strength
uniform vec4 uGlow;        // iOS press glow (apple path): local xy, LittleGlow radius, opacity
uniform vec2 uGlowK;       // unused, LittleGlow peak mix toward white
uniform vec4 uNb[3];       // grouped neighbours: offset from uCenter xy, half size
uniform vec4 uNbC[3];      // neighbour corner extent, n, active, smooth-union radius
uniform float uNbK;
uniform vec4 uAp[21];      // iOS 27 glass_background pipeline (see apGlass); uAp[18].w > 0 enables it
uniform float uApLod;      // log2(backdrop texels per source texel)        // smooth-union radius (GlassEffectContainer spacing)

float lenN(vec2 v, float n) {
  v = max(v, 0.0);
  if (v.x <= 0.0 && v.y <= 0.0) return 0.0;
  float m = max(v.x, v.y);
  v /= m;
  return m * pow(pow(v.x, n) + pow(v.y, n), 1.0 / n);
}
float shapeSdf(vec2 p, vec2 h, float ex, float n) {
  vec2 q = abs(p) - (h - vec2(ex));
  return lenN(q, n) + min(max(q.x, q.y), 0.0) - ex;
}
// first-order distance (L - 1) / |grad L| of the superellipse norm L; exact on the outline
float seSdf(vec2 p, vec2 h, float n) {
  vec2 q = max(abs(p) / h, vec2(1e-4));
  vec2 qn = pow(q, vec2(n));
  float g = qn.x + qn.y;
  float L = pow(g, 1.0 / n);
  vec2 dL = L / g * qn / q / h;
  return max((L - 1.0) / max(length(dL), 1e-6), -min(h.x, h.y));
}
// iOS 27 continuous corner: the corner spans 1.528665 r; flags blend each axis to a circular arc of radius r
float scSdf(vec2 p, vec2 h, float r, vec2 f) {
  r = abs(r);
  float E = 1.528665 * r;
  vec2 a = abs(p);
  vec2 q = max((a - h + E) / E, 0.0);
  float L = length(q);
  float mx = max(q.x, q.y);
  float t = mx > 0.0 ? clamp(min(q.x, q.y) / mx, 0.0, 1.0) : 0.0;
  float poly = (((-0.926054 * t + 3.15601) * t - 3.64122) * t + 1.26803) * t + 0.268531;
  float lb = L + 1.0 - 1.0 / (1.0 - t * t * clamp(L, 0.0, 1.0) * poly);
  float lc = length(max(q * 1.528665 - 0.528665, 0.0)) * 0.6541656 + 0.3458344;
  float s = q.y > q.x ? 1.0 : -1.0;
  float prof = mix(mix(lb, lc, f.x), mix(lb, lc, f.y), clamp(0.5 - s + s * t, 0.0, 1.0));
  float off = mix(E, r, max(f.x, f.y));
  return min(max(a.x - h.x + off, a.y - h.y + off), 0.0) + E * (prof - 1.0);
}
float sdfSelf(vec2 p) {
  float d = uSC.w > 0.0 ? scSdf(p, uHalf, uSC.x, uSC.yz) : uSE > 0.0 ? seSdf(p, uHalf, uSE) : shapeSdf(p, uHalf, uExtent, uN);
  return uEl2b.w > 0.0 ? min(d, scSdf(p - uEl2a.xy, uEl2a.zw, uEl2b.x, uEl2b.yz)) : d;
}
float sdfNb(vec2 p, int i) { return shapeSdf(p - uNb[i].xy, uNb[i].zw, uNbC[i].x, uNbC[i].y); }
// Grouped glass blends into one liquid body: polynomial smooth union with each neighbour.
float sdf(vec2 p) {
  float d = sdfSelf(p);
  if (uNbK > 0.0) {
    for (int i = 0; i < 3; i++) {
      if (uNbC[i].z < 0.5) continue;
      float b = sdfNb(p, i);
      float k = uNbC[i].w;
      float h = max(k - abs(d - b), 0.0) / k;
      d = min(d, b) - h * h * k * 0.25;
    }
  }
  return d;
}
uniform sampler2D uCont;   // blurred page content (DomLayer), scrolls with the page
uniform vec4 uContRect;    // its region, screen css px
uniform vec3 uContF;       // used fraction of its target, enabled
uniform sampler2D uTexS;   // lightly blurred backdrop + content for the sharp rim band
uniform sampler2D uContS;
uniform vec4 uRegionS;
uniform vec4 uContRectS;
uniform vec3 uContFS;
uniform sampler2D uPost;   // content drawn over the glass tone, still bent by the lens
uniform vec4 uPostRect;
uniform float uPostOn;
uniform vec4 uSharp;       // rim band px, exponent, sharp weight inside, at the rim
float gSharp = 0.0;
vec4 sampleAt(vec2 s);
// the lens compresses the backdrop at the rim: average its footprint along the normal
vec4 sampleRim(vec2 s, vec2 dir, float w) {
  if (w < 0.25) return sampleAt(s);
  return (sampleAt(s - dir * w) + sampleAt(s - dir * w * 0.5) + sampleAt(s) + sampleAt(s + dir * w * 0.5) + sampleAt(s + dir * w)) * 0.2;
}
vec4 sampleL(sampler2D T, vec4 R, sampler2D C, vec4 CR, vec3 CF, vec2 s) {
  vec2 uv = (s - R.xy) / R.zw;
  vec4 c = texture(T, vec2(uv.x, 1.0 - uv.y));
  if (CF.z > 0.5) {
    vec2 cu = (s - CR.xy) / CR.zw;
    if (all(greaterThanEqual(cu, vec2(0.0))) && all(lessThanEqual(cu, vec2(1.0)))) {
      vec4 k = texture(C, vec2(cu.x * CF.x, 1.0 - cu.y * CF.y));
      c = k + c * (1.0 - k.a);
    }
  }
  return c;
}
vec4 sampleAt(vec2 s) {
  vec4 c = sampleL(uTex, uRegion, uCont, uContRect, uContF, s);
  if (gSharp > 0.002) c = mix(c, sampleL(uTexS, uRegionS, uContS, uContRectS, uContFS, s), gSharp);
  return c;
}
float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
vec3 setLum(vec3 c, float l) {
  c += l - lum(c);
  float L = lum(c), n = min(min(c.r, c.g), c.b), x = max(max(c.r, c.g), c.b);
  if (n < 0.0) c = L + (c - L) * L / max(L - n, 1e-5);
  if (x > 1.0) c = L + (c - L) * (1.0 - L) / max(x - L, 1e-5);
  return c;
}
// Figma blend modes: 0 normal 1 lighten 2 darken 3 luminosity 4 linear dodge 5 linear burn 6 multiply 7 screen
vec3 blend(vec3 b, vec3 s, float m) {
  if (m < 0.5) return s;
  if (m < 1.5) return max(b, s);
  if (m < 2.5) return min(b, s);
  if (m < 3.5) return setLum(b, lum(s));
  if (m < 4.5) return min(b + s, 1.0);
  if (m < 5.5) return max(b + s - 1.0, 0.0);
  if (m < 6.5) return b * s;
  return 1.0 - (1.0 - b) * (1.0 - s);
}
vec3 layer(vec3 c, vec4 f, float m) {
  if (m < -0.5 || f.a <= 0.0) return c;
  return mix(c, blend(c, f.rgb, m), f.a);
}
// Figma inner shadow, evaluated analytically on the shape SDF.
vec3 innerShadow(vec3 c, vec2 p, vec4 s, vec4 sc) {
  if (sc.a < -0.5) return c;
  float sd = sdf(p - s.xy * uScale) + s.w * uScale;
  float sigma = max(s.z * 0.5 * uScale, 0.5 / uDpr);
  float cov = 1.0 - smoothstep(-2.0 * sigma, 2.0 * sigma, sd);
  return layer(c, vec4(sc.rgb, 1.0 - cov), sc.a);
}
// --- iOS 27 glass_background: depth-driven refraction, MIP blur, edge bleed, colour matrices ---
float apRamp(float x, float a, float b) { return abs(b - a) > 1e-6 ? clamp((x - a) / (b - a), 0.0, 1.0) : step(a, x); }
float apCirc(float s) { return 1.0 - sqrt(max((2.0 - s) * s, 0.0)); }
float apErfc(float x) { // 0.5 * erfc(x / sqrt 2): falls from 1 to 0
  float y = x * 0.70710678, y2 = y * y;
  float e = sqrt(1.0 - exp(-y2 * (1.2732395 + 0.147 * y2) / (1.0 + 0.147 * y2)));
  return 0.5 - 0.5 * sign(y) * e;
}
vec4 apTex(vec2 s, float r) {
  float lod = max(0.0, log2(r < 2.0 ? r * 0.5 + 1.0 : r)) + uApLod;
  vec2 uv = (s - uRegion.xy) / uRegion.zw;
  vec4 c = textureLod(uTex, vec2(uv.x, 1.0 - uv.y), max(lod, 0.0));
  if (uContF.z > 0.5) {
    vec2 cu = (s - uContRect.xy) / uContRect.zw;
    if (all(greaterThanEqual(cu, vec2(0.0))) && all(lessThanEqual(cu, vec2(1.0)))) {
      vec4 k = texture(uCont, vec2(cu.x * uContF.x, 1.0 - cu.y * uContF.y));
      c = k + c * (1.0 - k.a);
    }
  }
  return c;
}
vec3 apUn(vec4 c) { return c.a > 0.0 ? c.rgb / c.a : vec3(0.0); }
vec3 apM(vec3 c, int i) { return vec3(dot(uAp[i].rgb, c), dot(uAp[i + 1].rgb, c), dot(uAp[i + 2].rgb, c)) + vec3(uAp[i].w, uAp[i + 1].w, uAp[i + 2].w); }
float apLum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec2 apN(vec2 p) {
  float eps = 0.5;
  vec2 g = vec2(sdf(p + vec2(eps, 0.0)) - sdf(p - vec2(eps, 0.0)), sdf(p + vec2(0.0, eps)) - sdf(p - vec2(0.0, eps)));
  vec2 ng = length(g) > 1e-5 ? normalize(g) : vec2(0.0);
  vec2 ov = vec2(p.x, p.y * uHalf.x / max(uHalf.y, 1e-3));
  vec2 no = length(ov) > 1e-5 ? normalize(ov) : vec2(0.0);
  vec2 mixed = mix(ng, no, uAp[18].y);
  return length(mixed) > 1e-5 ? normalize(mixed) : vec2(0.0);
}
// face colour matrix with luma limit
vec3 apFace(vec3 c) {
  float l = apLum(c);
  float k = clamp(1.0 - l * uAp[12].w, 0.0, 1.0);
  vec3 cl = mix(vec3(k * l), k * c, (1.0 - k) * 0.3 + 1.0);
  return apM(cl, 6);
}
// key-fill highlight: two-sided band just outside the outline, strongest where the normal faces dir
// CASDFKeyFillHighlightEffect (UberShader::sdf_diffuse_kf_highlight): one light term, depth s inside the outline
float apKf(float s, float h, float sc, float b, float curv, float k, float fw) {
  float t = clamp(s / h, 0.0, 1.0);
  float w = mix(t < 1.0 ? 1.0 : 0.0, 1.0 - t, curv) * clamp(s / fw + 0.5, 0.0, 1.0) * clamp((h - s) / fw + 0.5, 0.0, 1.0)
    * clamp((k - sc) / max(1.0 - sc, 1e-6), 0.0, 1.0);
  return w / max(1.0 + (1.0 - w) * b, 1e-6);
}
float apRim(float d, float cov, vec2 n) {
  if (uAp[15].z <= 0.0 || cov >= 1.0) return 0.0;
  float fw = 1.0 / uDpr;
  float s = d + uAp[13].y;
  if (s >= 0.5 * fw) return 0.0;
  float w = (1.0 - cov) * clamp(-s / fw + 0.5, 0.0, 1.0);
  float k = dot(uAp[15].xy, n);
  vec2 x = clamp((vec2(k, -k) - uAp[15].w) / max(1.0 - uAp[15].w, 1e-6), 0.0, 1.0) * w;
  x /= max(uAp[13].x * (1.0 - x) + 1.0, 1e-6);
  return x.x + x.y;
}
vec3 apGlass(vec2 p, vec2 screen, float d) {
  vec2 n = apN(p);
  // inner refraction: displacement A * circ(depth / height) along the normal
  float r1 = uAp[0].x * apCirc(clamp(-d * uAp[0].y, 0.0, 1.0));
  vec2 s1 = screen + r1 * n;
  float x = r1 + d;
  float R = (uAp[2].x - uAp[2].y * apRamp(x, uAp[3].x, uAp[3].y) - uAp[2].z * apRamp(x, uAp[3].y, uAp[3].z) - uAp[2].w * apRamp(x, uAp[3].z, uAp[3].w)) * uAp[1].z;
  vec3 c = apUn(apTex(s1, R));
  if (uAp[17].w + uAp[17].y + uAp[17].z > 0.0) {
    vec3 F = apUn(apTex(screen, uAp[17].x));  // blur fill reads the undisplaced backdrop (glass_background IR %0)
    c = mix(uAp[17].y * max(c, F) + uAp[17].z * min(c, F) + (1.0 - uAp[17].y - uAp[17].z) * c, F, uAp[17].w);
  }
  // outer refraction only in the rim band refraction_threshold0..1
  float w2 = uAp[1].w * apRamp(d, uAp[1].x, uAp[1].y);
  if (w2 > 0.0) {
    float r2 = uAp[0].z * apCirc(clamp(-d * uAp[0].w, 0.0, 1.0));
    float x2 = r2 + d;  // the outer sample gets its own blur_alpha/blur_dist radius (IR %525), not the inner one
    float R2 = (uAp[2].x - uAp[2].y * apRamp(x2, uAp[3].x, uAp[3].y) - uAp[2].z * apRamp(x2, uAp[3].y, uAp[3].z) - uAp[2].w * apRamp(x2, uAp[3].z, uAp[3].w)) * uAp[1].z;
    c = mix(c, apUn(apTex(screen + r2 * n, R2)), w2);
  }
  c = mix(c, apFace(c), uAp[16].w);
  // edge bleed: a far-displaced, heavily blurred sample, weighted by luma^4
  float r3 = uAp[4].y * apCirc(clamp(-d * uAp[4].z, 0.0, 1.0));
  vec3 c3 = apM(apUn(apTex(screen + r3 * n, uAp[4].x)), 9);
  float q = uAp[5].z * apLum(c) + uAp[5].w;
  float amt = pow(q * q * apRamp(d, uAp[5].x, uAp[5].y), 2.0) * uAp[4].w;
  c = mix(c, c3, clamp(amt, 0.0, 1.0));
  return min(c, vec3(uAp[18].z));
}
float cover(float d) { return clamp(0.5 - d * uDpr, 0.0, 1.0); }

void main() {
  vec2 local = vPos * uCanvasSize;
  vec2 p = local - uCenter;
  vec2 screen = uCanvasOrigin + local;
  // each member draws only the part of the merged body closest to its own shape
  if (uNbK > 0.0) {
    float own = sdfSelf(p);
    for (int i = 0; i < 3; i++) {
      if (uNbC[i].z > 0.5 && sdfNb(p, i) < own) { o = vec4(0.0); return; }
    }
  }
  float d = sdf(p);
  float px = 1.0 / uDpr;
  float a = cover(d) * (uFade.z > 0.5 ? step(0.004, uOpacity) : uOpacity);

  // outside: drop shadow + linear-burn rim, both only where the glass is not
  vec4 outside = vec4(0.0);
  if (uShadow.x > 0.0) {
    float ds = sdf(p - uShadow.zw);
    float sg = max(uShadow.y * 0.5, 0.5);
    outside.a = uShadow.x * (1.0 - smoothstep(-2.0 * sg, 2.0 * sg, ds));
  }
  if (uRimBurn.x < 1.0 || uRimBurn.y < 1.0) {
    float k = (1.0 - uRimBurn.x) * cover(d - uRimBurn.z * uScale);
    vec2 so = vec2(uRimBurn.w * uScale, 0.0);
    float sp = 0.75 * uScale;
    k += (1.0 - uRimBurn.y) * (cover(sdf(p - so) + sp) + cover(sdf(p + so) + sp));
    vec3 bc = sampleAt(screen).rgb;
    float bl = max(max(bc.r, max(bc.g, bc.b)), 0.05);
    float ka = clamp(k / bl, 0.0, 1.0);
    outside.a = 1.0 - (1.0 - outside.a) * (1.0 - ka);
  }
  outside.a *= uOpacity;
  if (uAp[18].w > 0.5) {
    vec4 g = vec4(0.0);
    float kfw = max(fwidth(d), 1e-4);
    if (a > 0.0) {
      vec3 ca = apGlass(p, screen, d);
      // ring shadow: a blurred band inside the outline shifted by ring_shadow_offset, masked to the glass
      float ds = sdf(p + uAp[14].zw);
      float ring = uAp[14].x * max(apErfc(ds / uAp[13].w) - apErfc((ds + uAp[13].z) / uAp[13].w), 0.0);
      g = vec4(clamp(ca, 0.0, 1.0) * a, a) * (1.0 - ring) + vec4(0.0, 0.0, 0.0, ring * a);
    }
    // shadow: black at shadow_face_opacity * shadow_opacity, erfc falloff of the offset field over +-2 shadow radii
    if (uAp[16].x > 0.0 && a < 1.0) {
      float x = clamp(sdf(p + vec2(uAp[14].y, uAp[16].z)) * uAp[16].y, -2.0, 2.0), u = x * x;
      float e = (((0.002954 * u - 0.03445) * u + 0.1682) * u - 0.5605) * x + 0.5;
      g.a += uAp[16].x * clamp(e, 0.0, 1.0) * (1.0 - a) * uOpacity;
    }
    float rim = apRim(d, cover(d), apN(p));
    if (rim > 1e-6) {
      float A = g.a;
      vec3 sub = vec3(0.0);
      if (A < 1.0) {
        vec3 base = apUn(apTex(screen, 0.0));
        vec3 f = apFace(base);
        if (uAp[12].z > 0.5) f = uAp[12].x < 0.0 ? min(f, base) : max(f, base);
        g.rgb += mix(base, f, uAp[16].w * rim) * (1.0 - A);
        g.a = A + (1.0 - A) * rim * uAp[12].y;
        sub = base;
      }
      g.rgb = (1.0 + uAp[12].x * rim * (3.0 - 2.0 * g.rgb)) * g.rgb - (1.0 - g.a) * sub;
    }
    // key light from above + fill light from below, each with a wide diffuse twin; the CASDFKeyFillHighlightEffect layer
    // carries vibrantColorMatrix M (vib/buttons-d*.txt), so its weight blends the glass toward M c + .147 rather than adding white
    if (uAp[20].w > 0.0 && g.a > 0.0 && d < 5.0) {
      float k = apN(p).y, s = -d;
      float w = apKf(s, uAp[19].x, uAp[19].y, uAp[19].z, uAp[19].w, k, kfw) + apKf(s, uAp[19].x, uAp[19].y, uAp[19].z, uAp[19].w, -k, kfw)
        + apKf(s, uAp[20].x, uAp[20].y, uAp[20].z, 1.0, k, kfw) + apKf(s, uAp[20].x, uAp[20].y, uAp[20].z, 1.0, -k, kfw);
      vec3 c0 = g.rgb / g.a;
      vec3 v = mat3(1.12, -0.056, -0.056, -0.189, 0.987, -0.189, -0.019, -0.019, 1.157) * c0 + 0.147;
      g.rgb = mix(c0, clamp(v, 0.0, 1.0), clamp(uAp[20].w * w, 0.0, 1.0)) * g.a;
    }
    // Press glow (_UIFlexInteraction, jelly/n-s-hold.txt, navh-full-d*.txt): over the glass, under the content.
    // BigGlow: saturation 1.2 + 0.05 on the whole shape (layer-dump matrix). LittleGlow: a mix toward white,
    // uGlowK.y * exp(-(r / sigma)^2) around the finger (sigma = uGlow.z); fitted on navbar-held-d0/d1 (rms 0.015 / 0.021).
    if (uGlow.w > 0.001 && g.a > 0.0) {
      vec3 c = g.rgb;
      float Y = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(c, clamp(Y + 1.2 * (c - Y) + 0.05 * g.a, 0.0, g.a), uGlow.w);
      float q = length(local - uGlow.xy) / max(uGlow.z, 1.0);
      g.rgb = mix(c, vec3(g.a), uGlow.w * uGlowK.y * exp(-q * q));
    }
    o = g;
    return;
  }
  if (a <= 0.0) { o = vec4(0.0, 0.0, 0.0, outside.a); return; }

  float eps = 0.5;
  vec2 g = vec2(sdf(p + vec2(eps, 0.0)) - sdf(p - vec2(eps, 0.0)), sdf(p + vec2(0.0, eps)) - sdf(p - vec2(0.0, eps)));
  vec2 n = length(g) > 1e-5 ? normalize(g) : vec2(0.0);

  float e = max(-d, 0.0);
  if (uSharp.z + uSharp.w > 0.0) gSharp = mix(uSharp.z, uSharp.w, pow(max(1.0 - e / max(uSharp.x, 1e-3), 0.0), uSharp.y));
  float bez = max(uBezel, 0.001);
  float t = clamp(e / bez, 0.0, 1.0);
  float u = 1.0 - t;
  float up = pow(u, uProfile);
  float slope = pow(u, uProfile - 1.0) * pow(max(1.0 - up, 1e-3), (1.0 - uProfile) / uProfile) * (uThickness / bez);
  vec3 N = normalize(vec3(n * slope, 1.0));
  vec3 R = refract(vec3(0.0, 0.0, -1.0), N, 1.0 / uIor);
  vec2 disp = R.xy / max(-R.z, 0.08) * uThickness * uRefract;
  if (uLens.w > 0.5) disp = -n * uLens.x * pow(max(1.0 - e / max(uLens.y, 1e-3), 0.0), uLens.z) * mix(1.0, uLensB, max(n.y, 0.0));
  vec2 rimD = disp;
  if (uLens.w > 0.5) disp += p * uLensZ.x + uLensZ.yz;

  float rw = uLens.w > 0.5 ? uRimBlur.x * pow(max(1.0 - e / max(uLens.y, 1e-3), 0.0), uRimBlur.y) : 0.0;
  vec4 col;
  if (uDispersion > 0.001) {
    // measured lens: fringes only from the rim term, and only on top/bottom rims
    vec2 dk = uDispersion * (uLens.w > 0.5 ? rimD * n.y * abs(n.y) : disp);
    vec4 cr = sampleRim(screen + disp - dk, n, rw);
    vec4 cg = sampleRim(screen + disp, n, rw);
    vec4 cb = sampleRim(screen + disp + dk, n, rw);
    col = vec4(cr.r, cg.g, cb.b, (cr.a + cg.a + cb.a) / 3.0);
  } else {
    col = sampleRim(screen + disp, n, rw);
  }
  vec3 c = col.a > 0.0 ? col.rgb / col.a : vec3(0.0);
  vec3 raw = c;

  if (uLens.w > 0.5) {
    float Y = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float x = clamp(Y, 0.0, 1.0) * 8.0;
    int i = int(min(floor(x), 7.0));
    float Yo = mix(uLut[i], uLut[i + 1], x - float(i));
    c = clamp(Yo + uLift + (c - Y) * uLutSat, 0.0, 1.0);
  } else {
    c = mix(vec3(lum(c)), c, uSaturation);
    c = (c - 0.5) * uContrast + 0.5;
    c *= uBrightness;
    c = clamp(c, 0.0, 1.0);
  }

  c = layer(c, uF0, uFM.x);
  c = layer(c, uF1, uFM.y);
  c = layer(c, uF2, uFM.z);
  c = layer(c, uF3, uFM.w);
  c = innerShadow(c, p, uS0, uSC0);
  c = innerShadow(c, p, uS1, uSC1);
  c = innerShadow(c, p, uS2, uSC2);
  if (uPostOn > 0.5) {
    // averaged along the normal like the backdrop, so it smears where the rim compresses it
    vec4 k = vec4(0.0);
    for (int i = -2; i <= 2; i++) {
      vec2 cu = (screen + disp + n * rw * 0.5 * float(i) - uPostRect.xy) / uPostRect.zw;
      if (all(greaterThanEqual(cu, vec2(0.0))) && all(lessThanEqual(cu, vec2(1.0)))) k += texture(uPost, cu);
    }
    k *= 0.2;
    c = k.rgb + c * (1.0 - k.a);
  }
  if (uStrokeW > 0.0) c = mix(c, uStroke.rgb, uStroke.a * (1.0 - cover(d + uStrokeW * uScale)));

  // Figma "Light": angle + intensity drive the specular rim and glare
  float f = dot(n, uLight);
  float rimMask = 1.0 - smoothstep(0.0, uRim + px, e);
  float rim = rimMask * (0.22 + 0.78 * pow(abs(f), 1.6)) * (f > 0.0 ? 1.0 : 0.65);
  vec3 L3 = normalize(vec3(uLight, 0.45));
  vec3 refl = reflect(vec3(0.0, 0.0, -1.0), N);
  float spec = pow(max(dot(refl, L3), 0.0), 18.0) + 0.6 * pow(max(dot(refl, vec3(-L3.xy, L3.z)), 0.0), 18.0);
  float glare = spec * smoothstep(1.0, 0.0, t) * uGlare;
  c += vec3(1.0) * (rim + glare) * uLightIntensity;
  // Touch glow: soft light under the finger that also brightens the nearby rim.
  if (uTouch.w > 0.001) {
    float r = max(uTouch.z, 1.0);
    float q = length(local - uTouch.xy) / r;
    float glow = exp(-q * q * 2.0);
    c = mix(c, vec3(1.0), uTouch.w * (0.16 * glow + 0.5 * rimMask * exp(-q * q)));
  }
  c = mix(c, vec3(1.0), uWash);

  c = clamp(c, 0.0, 1.0);
  if (uFade.z > 0.5) c = mix(clamp((raw * uFade.x - 0.5) * uFade.y + 0.5, 0.0, 1.0), c, uOpacity);
  o = vec4(c * a, a) + outside * (1.0 - a);
}`;
