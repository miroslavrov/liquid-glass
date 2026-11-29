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
void main() {
  vec2 q = (uRegion.xy + vPos * uRegion.zw - uJob.xy) / uJob.zw;
  if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) { o = vec4(0.0); return; }
  vec2 px = vec2(uAtlas.x + q.x * uAtlas.z, uAtlasSize.y - uAtlas.y - q.y * uAtlas.w);
  o = texture(uTex, px / uAtlasSize);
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
uniform vec4 uNb[3];       // grouped neighbours: offset from uCenter xy, half size
uniform vec4 uNbC[3];      // neighbour corner extent, n, active, smooth-union radius
uniform float uNbK;        // smooth-union radius (GlassEffectContainer spacing)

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
float sdfSelf(vec2 p) { return shapeSdf(p, uHalf, uExtent, uN); }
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
