# liquid-glass

Zero-dependency Apple **Liquid Glass** for the web (iOS 27 / macOS 27 look): WebGL2 refraction,
chromatic dispersion, frost, Figma-accurate layer stack, superellipse corners and velocity-driven
"jelly" controls. Chrome, Safari (macOS + iOS) and Firefox via WebGL2; CSS `backdrop-filter`
fallback elsewhere.

Calibrated against two sources:

- **Device**: a SwiftUI app on the iOS 27 Simulator (`reference/ios-app`) rendering `.glassEffect`,
  native buttons, sliders, toggles, segmented controls and tab bars over deterministic backgrounds
  (`reference/shots`).
- **Figma**: the numbers of the iOS 27 UI kit's Glass effect and the layers around it
  (`reference/figma-recipe.txt`, numeric values only — no Apple assets are included).

How every parameter was measured on the iOS 27 Simulator, the comparison figures and what still
differs: [docs/RESEARCH.md](docs/RESEARCH.md).

## Install

```sh
npm i @miroslavrov/liquid-glass
```

Zero runtime dependencies. `@miroslavrov/liquid-glass` is the framework-free core (ES modules),
`@miroslavrov/liquid-glass/react` the React bindings (React 18+, peer dependency).

### React / Next.js

The React entry is marked `'use client'`, so it can be used straight from Next.js App Router pages:
components render as plain elements on the server and the glass attaches on hydration.

```tsx
import { GlassBackdrop, Glass, GlassGroup, GlassButton, GlassSlider, GlassToggle,
  GlassSegmented, GlassTabBar } from '@miroslavrov/liquid-glass/react';

export default function Page() {
  return (
    <GlassBackdrop style={{ position: 'fixed', inset: 0, background: 'url(/photo.jpg) center/cover' }}>
      <GlassGroup spacing={40}>{/* like SwiftUI GlassEffectContainer(spacing: 40) */}
        <Glass variant="regular" radius={34} style={{ width: 200, height: 140 }} />
        <Glass radius="capsule" style={{ width: 80, height: 80 }} />
      </GlassGroup>
      <GlassButton>Glass</GlassButton>
      <GlassButton tint="#0088ff">Prominent</GlassButton>
    </GlassBackdrop>
  );
}
```

Controlled or uncontrolled (pass the callbacks from a client component):

| component | props |
|---|---|
| `GlassBackdrop` | `as`, `content` (ref/element/selector rasterised over the backdrop so glass refracts it) |
| `Glass` | `as`, `variant`, `radius`, `scheme`, `tint`, `smoothing`, `options` (any `Glass` option) |
| `GlassGroup` | `spacing` |
| `GlassButton` | `tint`, `scheme`, `glass`, all `<button>` props |
| `GlassSlider` | `value` / `defaultValue`, `min`, `max`, `step`, `onChange(value)` |
| `GlassToggle` | `checked` / `defaultChecked`, `onChange(checked)` |
| `GlassStepper` | `value` / `defaultValue`, `min`, `max`, `step`, `onChange(value)` |
| `GlassProgress` | `value` (0–1) |
| `GlassSegmented`, `GlassTabBar` | `items`, `index` / `defaultIndex`, `onChange(index)` |
| `GlassMenu` | `items` (`{ label, icon, role }` or `'-'`), `onSelect(index, item)`, `glass`, `button`; children are the button label |
| `GlassLevel` | Control Center bar: `value` / `defaultValue` (0–1), `onChange(value)`, `icon`, `radius` |
| `GlassSheet` | `detent` / `defaultDetent` (`'medium'`, `'large'`), `onDismiss()`, `glass`, children |
| `GlassSearch` | `placeholder`, `width`, `focusWidth`, `inputProps` (passed to the inner `<input>`) |

Hooks: `useGlass(ref, options)` returns the `Glass` instance, `useGlassBackdrop(ref, { content })`.
A complete Next.js app is in `examples/next`. Every control also has `destroy()` in the core API.

## Quick start

```html
<div id="bg" style="position:fixed;inset:0;background:url(photo.jpg) center/cover"></div>
<div id="card" style="width:260px;height:160px"></div>
<script type="module">
  import { Glass, setBackdrop, GlassSlider } from '@miroslavrov/liquid-glass';
  setBackdrop('#bg', { content: '#page' }); // what the glass refracts: img/video/canvas/CSS background + page content (text, icons, boxes)
  new Glass('#card', { variant: 'regular', radius: 34 });
  new GlassSlider(document.querySelector('#slider'), { value: 0.4, onInput: console.log });
</script>
```

Or declaratively: `<div data-glass="clear" data-glass-radius="capsule"></div>` + `autoInit()`.

Open `demo/index.html` (any static server, e.g. `python3 -m http.server`) for the playground and
`demo/compare.html` for the side-by-side iOS comparison.

## Materials

| variant | use | Figma Glass (light, refraction, depth, dispersion, frost, splay) |
|---|---|---|
| `regular` | large surfaces, cards | 0° 25%, 70, 30, 20, 16, 20 |
| `small` | buttons, tab bars, toolbars | 0° 25%, 70, 30, 20, 6, 20 |
| `clear` | over media | 0° 40%, 70, 30, 20, 6, 20 |
| `knob` | pressed slider/toggle knob | 0° 0%, 80, 7, 0, 0, 0 |

## `new Glass(el, options)`

| option | default | meaning |
|---|---|---|
| `variant` | `'regular'` | material preset above |
| `scheme` | `'light'` | `'light'`, `'dark'` or `'auto'` |
| `radius` | `'capsule'` | px or `'capsule'` |
| `smoothing` | `0.6` | Figma corner smoothing (0 = circular, 1 = full squircle) |
| `refraction`, `depth`, `dispersion`, `frost`, `splay` | preset | Figma Glass controls (0–100, depth in px) |
| `light` | preset | `{ angle, intensity }` (degrees, 0–100) |
| `tint` | – | colour for prominent glass (`'#0088ff'`, `'blue'`, `[r,g,b]`) |
| `saturation`, `brightness`, `contrast`, `ior`, `fillStrength` | preset | fine tuning |
| `fills`, `inner`, `shadow`, `rim`, `stroke` | preset | Figma layer stack overrides |
| `opacity`, `backdrop`, `overflow`, `maxDpr` | – | rendering |

Methods: `set(options)`, `setDeform({ sx, sy, x, y, scale })`, `setTouch(x, y, amount)`, `invalidate()`, `destroy()`, `path()`.
Globals: `setBackdrop(target, { content })` (`content`: element whose subtree is rasterised into the backdrop; glass inside it is skipped, other glass is refracted via document order), `refreshBackdrop()`, `invalidateAll()`, `resolveMaterial()`, `ENGINE`.

## Components

`GlassButton`, `GlassSlider`, `GlassToggle`, `GlassSegmented`, `GlassTabBar`, `GlassMenu`,
`GlassLevel`, `GlassSheet`, `GlassSearch` and the `Jelly`
helper. `Jelly` tracks pointer velocity: slow drags barely deform the shape, fast flicks stretch it
along the motion and the under-damped springs wobble back on release (`response`, `damping`,
`stretch`, `maxStretch`, `lag`).

Press-and-drag gestures follow iOS: a held button grows, lights up under the finger and leans
toward it with rubber-band resistance (`jelly.pull(dx, dy)`, `pullMax`, `pullStretch`); slider
and toggle knobs turn into a lens and stretch when dragged past the ends; segmented controls and
tab bars let you slide the selection and the bar itself follows a finger that leaves it.

## Tools

- `reference/ios-app/build.sh` — builds the SwiftUI reference app (Xcode 27).
- `tools/shot.sh <path> <out.png>` — headless Chrome screenshot of a demo page.
- `tools/diff.sh <ios.png> <web.png>` — per-element RMSE between a simulator shot and `demo/compare.html`.
- `tools/calibrate.py <dark 0|1>` — fits material parameters to the simulator shots by coordinate descent.
- `demo/index.html?bench` — scrolls the playground and reports the render cost per frame.

Live demo: https://miroslavrov.github.io/liquid-glass/

Side-by-side with the iOS 27 Simulator, every screen in light and dark, plus frame-by-frame motion: https://miroslavrov.github.io/liquid-glass/demo/ios.html
