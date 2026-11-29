// Materials taken from Apple's iOS 27 Figma UI kit (Materials page): the "Glass" effect
// parameters plus the layer stack Apple puts around it ("Fill + Shadow" below, inner
// shadows on top). Lengths are CSS px, Figma 0..100 values are kept as-is.
const RIM = (outline, side) => ({ outline, side, spread: 0.5, offset: 1.25 });
const HI = (v) => [
  { mode: 'linear-dodge', color: [v, v, v], offset: [0, -40], blur: 10, spread: -40 },
  { mode: 'linear-dodge', color: [v, v, v], offset: [0, 40], blur: 10, spread: -40 },
];
const BURN = { mode: 'linear-burn', color: [0.902, 0.902, 0.902], offset: [0, 40], blur: 30, spread: -40 };

// Measured on the iOS 27 simulator with tools/probe (ramp/flat backdrops):
// lens: the glass samples the backdrop r(e) = A * (1 - e/b)^3 pt further inward at
// distance e from the edge, A = min(aMax, aK * size), b = min(bMax, b0 + bK * size),
// size = shorter side. tone: 5- or 9-point curve on Rec.709 luma (evenly spaced inputs 0..255)
// for small (<=60pt) and large (>=150pt) shapes, chroma scaled by sat. No dispersion.
const LENS_CLEAR = { aK: 0.475, aMax: 42.5, b0: 7, bK: 0.27, bMax: 23.5 };
const LENS_REGULAR = { aK: 0.1, aMax: 17, b0: 27, bK: 0, bMax: 27 };
const TONE = {
  regular: {
    // 9-point flats (probe k0..k255, 40 pt and 180 pt glass). The old content refit lifted dark tones
    // only because the blur was far too small: ambient probes (gen_ambient.py) show the centre mixes
    // with the surroundings like a ~12 pt Gaussian at every size.
    light: { small: [132, 148, 164, 179, 195, 210, 224, 239, 253], large: [136, 153, 171, 187, 203, 218, 232, 244, 254], sat: 0.875 },
    dark: { small: [32, 62, 89, 113, 134, 151, 166, 177, 184], large: [32, 57, 81, 101, 116, 125, 129, 127, 122], sat: 1.05, satLarge: 0.9 },
  },
  // 9-point flats (reference/probe k0..k255): out = 32 + 0.88 * in, clipped at 255 from ~232 in
  clear: {
    light: { small: [32, 62, 93, 124, 154, 185, 215, 246, 255], large: [32, 62, 93, 124, 154, 185, 215, 246, 255], sat: 1.06 },
    dark: { small: [32, 62, 93, 124, 154, 185, 215, 246, 255], large: [32, 62, 93, 124, 154, 185, 215, 246, 255], sat: 1.06 },
  },
};
// blur: backdrop sigma (pt) = clamp(min + (size - start) * slope, min, max)
// Regular (ambient probes: patch weight at the centre vs size): light ~12-13.5 pt, dark 10.5 (40 pt) .. 21 (180 pt)
const BLUR_REGULAR = [12, 90, 0.025, 13.5];
// probe-lv: 1 px lines stay visible under Regular glass up to ~60 pt as a sharp dip (light 4, dark 13 levels), gone by ~84 pt
// dark keeps a ~10% sharp layer at every size (SCREEN=merge 80 pt circle: 1 px line dips 13 of 150 levels)
const SHARP_REGULAR = { sigma: 0.5, light: [60, 0.13, 84, 0], dark: [60, 0.1, 84, 0.1] };
const BLUR_REGULAR_DARK = [11, 60, 0.083, 21];
const BLUR_CLEAR = [0.6, 0, 0, 0.6];
export const MEASURED = {
  regular: { lens: LENS_REGULAR, tone: TONE.regular, blur: BLUR_REGULAR, blurDark: BLUR_REGULAR_DARK, sharp: SHARP_REGULAR },
  small: { lens: LENS_REGULAR, tone: TONE.regular, blur: BLUR_REGULAR, blurDark: BLUR_REGULAR_DARK, sharp: SHARP_REGULAR },
  clear: { lens: { ...LENS_CLEAR, edgeBlur: [4, 2] }, tone: TONE.clear, blur: BLUR_CLEAR },
  // iOS 27 held knob (slider.mp4): a Clear lens, the backdrop bends hard along its lower edge.
  // Tone and blur fitted on the same frames: no tone curve, no frost; the lift inside comes from the lens alone.
  knob: { lens: LENS_CLEAR, tone: { light: { small: [0, 64, 128, 192, 255], large: [0, 64, 128, 192, 255], sat: 1 }, dark: { small: [0, 64, 128, 192, 255], large: [0, 64, 128, 192, 255], sat: 1 } }, blur: [0, 0, 0, 0] },
};

export const MATERIALS = {
  regular: {
    light: { angle: 0, intensity: 25 }, refraction: 70, depth: 30, dispersion: 20, frost: 16, splay: 20,
    light_: {
      // fitted to the iOS 27 simulator (tools/calibrate.py)
      params: {frost: 21.0, refraction: 18.0, depth: 38.0, fillStrength: 0.7, saturation: 1.6, brightness: 1.14, glare: 1.6, rimWidth: 1.1, light: {intensity: 1.0}},
      fills: [['lighten', '#ffffff', 0.7], ['darken', '#bfbfbf', 0.1]],
      inner: HI(0.157), rim: RIM(0.859, 0.859), shadow: [0.02, 48, 0, 8],
    },
    dark_: {
      // fitted to the iOS 27 simulator (tools/calibrate.py)
      params: {frost: 28.0, refraction: 24.0, depth: 36.0, fillStrength: 0.1, saturation: 1.25, brightness: 1.06, glare: 0, rimWidth: 1.4, light: {intensity: 13.0}},
      fills: [['luminosity', '#1a1a1a', 0.7], ['luminosity', '#1a1a1a', 0.9], ['lighten', '#1a1a1a', 1]],
      inner: HI(0.102), rim: RIM(0.651, 0.651), shadow: [0.08, 48, 0, 8],
    },
  },
  // Buttons, tab bars, toolbars ("Liquid Glass - Regular - Small").
  small: {
    light: { angle: 0, intensity: 25 }, refraction: 70, depth: 30, dispersion: 20, frost: 6, splay: 20, glare: 0,
    light_: {
      fills: [['normal', '#000000', 0.25], ['normal', '#ffffff', 0.25], ['linear-dodge', '#444444', 0.6], ['luminosity', '#f8f8f8', 0.2]],
      inner: [BURN, ...HI(0.157)], rim: RIM(0.91, 0.816), shadow: [0.02, 15, 0, 8],
    },
    dark_: {
      fills: [['luminosity', '#999999', 0.17]],
      inner: [BURN, ...HI(0.102)], rim: RIM(0.651, 0.651), shadow: [0.04, 15, 0, 8],
    },
  },
  clear: {
    light: { angle: 0, intensity: 40 }, refraction: 70, depth: 30, dispersion: 20, frost: 6, splay: 20,
    light_: {
      // fitted to the iOS 27 simulator (tools/calibrate.py)
      params: {frost: 7.0, refraction: 100, depth: 26.0, fillStrength: 1.25, saturation: 1.1, brightness: 1, glare: 0, rimWidth: 2.0, light: {intensity: 16.0}},
      fills: [['linear-dodge', '#101010', 1], ['luminosity', '#ffffff', 0.04]],
      inner: HI(0.157), rim: RIM(0.8, 0.816), shadow: [0.02, 15, 0, 8],
    },
    dark_: {
      // fitted to the iOS 27 simulator (tools/calibrate.py)
      params: {frost: 7.0, refraction: 100, depth: 26.0, fillStrength: 1.25, saturation: 1.1, brightness: 1, glare: 0, rimWidth: 2.3, light: {intensity: 20.0}},
      fills: [['linear-dodge', '#101010', 1], ['luminosity', '#ffffff', 0.04]],
      inner: HI(0.102), rim: RIM(0.651, 0.651), shadow: [0.04, 15, 0, 8],
    },
  },
  // Pressed slider / toggle knob. iOS 27 draws no outline stroke on it (slider/toggle videos, both schemes).
  knob: {
    light: { angle: 0, intensity: 0 }, refraction: 80, depth: 7, dispersion: 0, frost: 0, splay: 0,
    light_: { fills: [], inner: [], rim: RIM(1, 1), shadow: [0.12, 13, 0, 6] },
    dark_: { fills: [], inner: [], rim: RIM(1, 1), shadow: [0.12, 13, 0, 6] },
  },
};
// Prominent / tinted glass: opaque white backing with the tint linear-burned on top (btn2.mp4 interior 12,138,251 for #0088ff).
export function tintedFills(tint) {
  return [['normal', '#ffffff', 1], ['linear-burn', tint, 1]];
}

export const BLEND_MODES = ['normal', 'lighten', 'darken', 'luminosity', 'linear-dodge', 'linear-burn', 'multiply', 'screen'];

// Engine tuning that turns Figma's 0..100 controls into shader quantities.
export const ENGINE = { ior: 1.5, refractionGain: 1.4, dispersionGain: 0.75, frostToSigma: 1 / 28, rim: 1.1, glare: 1.6, lightGain: 0.8, fillStrength: 0.55 };

// Flatten a material (+ user overrides) into the parameter set the renderer consumes.
export function resolveMaterial(variant = 'regular', scheme = 'light', over = {}) {
  const m = MATERIALS[variant] || MATERIALS.regular;
  const look = { ...(scheme === 'dark' ? m.dark_ : m.light_) };
  const tuned = look.params || {};
  const light = { ...m.light, ...(tuned.light || {}), ...(over.light || {}) };
  const q = { ...m, ...tuned, ...over, light };
  if (over.tint) { look.fills = tintedFills(over.tint); look.fillStrength = 1; }
  const fills = over.fills || look.fills;
  return {
    variant, scheme,
    refraction: q.refraction, depth: q.depth, dispersion: q.dispersion, frost: q.frost, splay: q.splay, light,
    fills, inner: over.inner || look.inner, innerOver: !!over.inner, rim: { ...look.rim, ...(over.rim || {}) },
    shadow: over.shadow || look.shadow, fillStrength: over.fillStrength ?? (over.tint ? 1 : q.fillStrength ?? look.fillStrength), stroke: over.stroke || look.stroke || null,
    saturation: q.saturation ?? (variant === "clear" ? 1.2 : variant === "knob" ? 1 : 1.5), brightness: q.brightness ?? 1, contrast: q.contrast ?? 1,
    ior: q.ior ?? ENGINE.ior, glare: q.glare ?? ENGINE.glare, rimWidth: q.rimWidth ?? ENGINE.rim,
    measured: over.measured === false || over.tint ? null : MEASURED[variant] ? { lens: { ...MEASURED[variant].lens, ...(over.lens || {}) }, tone: { ...MEASURED[variant].tone[scheme], ...(over.tone || {}) }, blur: over.blur, blurLaw: over.blurLaw || (scheme === 'dark' && MEASURED[variant].blurDark) || MEASURED[variant].blur, gain: (over.refraction ?? 70) / 70, sharp: MEASURED[variant].sharp && { sigma: MEASURED[variant].sharp.sigma, at: MEASURED[variant].sharp[scheme === 'dark' ? 'dark' : 'light'] } } : null,
  };
}

const named = {
  white: [1, 1, 1], black: [0, 0, 0], blue: [0, 0.533, 1], red: [1, 0.22, 0.235], green: [0.204, 0.78, 0.349],
  orange: [1, 0.553, 0.157], yellow: [1, 0.8, 0], pink: [1, 0.176, 0.333], purple: [0.796, 0.188, 0.878], teal: [0, 0.765, 0.816],
};

// Accepts [r,g,b,a] (0..1), '#rrggbb[aa]', 'rgba(...)', or a named iOS colour.
export function toRGBA(v, alpha = 1) {
  if (!v) return [0, 0, 0, 0];
  if (Array.isArray(v)) return v.length === 4 ? v : [...v, alpha];
  if (named[v]) return [...named[v], alpha];
  if (v[0] === '#') {
    let h = v.slice(1);
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    const n = parseInt(h, 16);
    if (h.length === 8) return [((n >>> 24) & 255) / 255, ((n >>> 16) & 255) / 255, ((n >>> 8) & 255) / 255, (n & 255) / 255];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, alpha];
  }
  const m = /rgba?\(([^)]+)\)/.exec(v);
  if (m) {
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat);
    return [p[0] / 255, p[1] / 255, p[2] / 255, p.length > 3 ? p[3] : alpha];
  }
  return [0, 0, 0, 0];
}
