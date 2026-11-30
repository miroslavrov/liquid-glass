export type Variant = 'regular' | 'small' | 'clear' | 'knob';
export type Scheme = 'light' | 'dark' | 'auto';
export type Color = string | [number, number, number];

export interface GlassOptions {
  variant?: Variant;
  scheme?: Scheme;
  /** px or 'capsule' */
  radius?: number | 'capsule';
  /** Figma corner smoothing, 0 = circular .. 1 = full squircle */
  smoothing?: number;
  refraction?: number;
  depth?: number;
  dispersion?: number;
  frost?: number;
  splay?: number;
  light?: { angle?: number; intensity?: number };
  /** colour for prominent glass */
  tint?: Color;
  saturation?: number;
  brightness?: number;
  contrast?: number;
  opacity?: number;
  /** element (or selector) this glass refracts instead of the default backdrop */
  backdrop?: Element | string;
  overflow?: number;
  maxDpr?: number;
  [key: string]: unknown;
}

export interface Deform { sx?: number; sy?: number; x?: number; y?: number; scale?: number }

export class Glass {
  constructor(el: Element | string, options?: GlassOptions);
  readonly el: HTMLElement;
  options: GlassOptions;
  group: GlassGroup | null;
  set(options: GlassOptions): this;
  setDeform(d: Deform): void;
  setTouch(x: number, y: number, amount: number): void;
  animate(fn: (dt: number, now: number) => boolean | void): () => void;
  invalidate(): void;
  destroy(): void;
  static all: Set<Glass>;
}

export class GlassGroup {
  constructor(options?: { spacing?: number });
  spacing: number;
  add(...glasses: Glass[]): this;
  remove(glass: Glass): void;
  invalidate(): void;
}

export function glass(el: Element | string, options?: GlassOptions): Glass;
export function autoInit(root?: ParentNode): Glass[];
export function setBackdrop(target: Element | string | null, options?: { content?: Element | string | null }): void;
export function refreshBackdrop(target?: Element): void;
export function invalidateAll(): void;

interface ControlBase { scheme?: Scheme; glass?: GlassOptions; jelly?: Record<string, unknown> }

export class GlassButton {
  constructor(node: HTMLElement, options?: GlassOptions & { tint?: Color; pressScale?: number; jelly?: Record<string, unknown> });
  readonly el: HTMLElement;
  glass: Glass;
  destroy(): void;
}
export class GlassSlider {
  constructor(node: HTMLElement, options?: ControlBase & { min?: number; max?: number; value?: number; step?: number; onInput?: (value: number) => void });
  readonly el: HTMLElement;
  value: number;
  set(value: number): void;
  destroy(): void;
}
export class GlassToggle {
  constructor(node: HTMLElement, options?: ControlBase & { checked?: boolean; onChange?: (checked: boolean) => void });
  readonly el: HTMLElement;
  checked: boolean;
  setChecked(value: boolean, emit?: boolean): void;
  destroy(): void;
}
export type SelectorItem = string | { html: string };
interface SelectorOptions extends ControlBase { items: SelectorItem[]; index?: number; onChange?: (index: number) => void }
export class GlassSegmented {
  constructor(node: HTMLElement, options: SelectorOptions);
  readonly el: HTMLElement;
  index: number;
  select(index: number, emit?: boolean): void;
  destroy(): void;
}
export class GlassTabBar {
  constructor(node: HTMLElement, options: SelectorOptions & { barGlass?: GlassOptions });
  readonly el: HTMLElement;
  index: number;
  select(index: number, emit?: boolean): void;
  destroy(): void;
}

export class GlassStepper {
  constructor(el: HTMLElement, options?: { value?: number; min?: number; max?: number; step?: number; onChange?: (value: number) => void });
  value: number; set(value: number): void; destroy(): void;
}

export class GlassProgress {
  constructor(el: HTMLElement, options?: { value?: number });
  value: number; set(value: number): void; destroy(): void;
}

export class Spring { constructor(value: number, params?: object); value: number; target: number }
export function springFromResponse(response: number, damping: number): { stiffness: number; damping: number };
export function squirclePath(w: number, h: number, r: number, smoothing?: number): string;
/** iOS 27 `.glassEffect()` inputs for a shape whose shorter side is `height` pt (GPU-read size law; pass as `apple` in Glass options, add `texel: 1 / 3`). */
export function appleCapsule(dark: boolean, height: number): Record<string, unknown>;
export const MATERIALS: Record<string, unknown>;
export const ENGINE: Record<string, number>;
export function resolveMaterial(variant: Variant, scheme: 'light' | 'dark', overrides?: GlassOptions): unknown;
export class Jelly { constructor(glass: Glass, options?: Record<string, unknown>); destroy(): void }

export interface GlassMenuItem { label: string; icon?: string | Element; role?: 'destructive'; }
export interface GlassMenuOptions { items: (GlassMenuItem | '-')[]; onSelect?: (index: number, item: GlassMenuItem) => void; scheme?: Scheme; width?: number; dx?: number; dy?: number; glass?: GlassOptions; button?: GlassOptions; }
export class GlassMenu {
  constructor(node: HTMLElement, options: GlassMenuOptions);
  readonly isOpen: boolean;
  open(options?: { immediate?: boolean }): void;
  close(): void;
  destroy(): void;
}

export class GlassLevel {
  constructor(node: HTMLElement, options?: ControlBase & { value?: number; icon?: string; radius?: number });
  readonly el: HTMLElement;
  setValue(value: number, emit?: boolean): void;
  destroy(): void;
}
export function appleControlCenter(dark: boolean): Record<string, unknown>;

export interface GlassSheetOptions { detent?: 'medium' | 'large'; medium?: number; largeTop?: number; toLarge?: number; dismiss?: number; reach?: number; handle?: number; container?: HTMLElement; glass?: GlassOptions }
export class GlassSheet {
  constructor(node: HTMLElement, options?: GlassSheetOptions);
  readonly el: HTMLElement;
  detent: 'medium' | 'large' | null;
  snap(detent: 'medium' | 'large', velocity?: number): void;
  dismiss(): void;
  destroy(): void;
}

export interface GlassSearchOptions { width?: number; focusWidth?: number; gap?: number; placeholder?: string; scheme?: Scheme; glass?: GlassOptions; jelly?: Record<string, unknown> }
export class GlassSearch {
  constructor(node: HTMLElement, options?: GlassSearchOptions);
  readonly el: HTMLElement;
  readonly input: HTMLInputElement;
  settle(): void;
  destroy(): void;
}
