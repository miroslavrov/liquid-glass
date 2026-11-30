import type { ComponentPropsWithoutRef, ElementType, ForwardRefExoticComponent, ReactNode, RefAttributes, RefObject } from 'react';
import type { Color, Glass as GlassInstance, GlassOptions, Scheme, SelectorItem, Variant } from '../index.js';

export type { GlassOptions, Scheme, Variant, Color, SelectorItem } from '../index.js';
export { setBackdrop, refreshBackdrop, invalidateAll, MATERIALS } from '../index.js';

type Div = Omit<ComponentPropsWithoutRef<'div'>, 'onChange' | 'defaultValue' | 'defaultChecked'>;
type ContentTarget = RefObject<HTMLElement | null> | HTMLElement | string | null;

export function useGlass(ref: RefObject<HTMLElement | null>, options?: GlassOptions): GlassInstance | null;
export function useGlassBackdrop(ref: RefObject<HTMLElement | null>, options?: { content?: ContentTarget }): void;

export interface GlassBackdropProps extends ComponentPropsWithoutRef<'div'> {
  as?: ElementType;
  /** element rasterised over the backdrop (text, icons, boxes) so glass refracts it too */
  content?: ContentTarget;
}
export const GlassBackdrop: ForwardRefExoticComponent<GlassBackdropProps & RefAttributes<HTMLElement>>;

export interface GlassProps extends ComponentPropsWithoutRef<'div'> {
  as?: ElementType;
  variant?: Variant;
  radius?: number | 'capsule';
  scheme?: Scheme;
  tint?: Color;
  smoothing?: number;
  options?: GlassOptions;
}
export const Glass: ForwardRefExoticComponent<GlassProps & RefAttributes<HTMLElement>>;

export function GlassGroup(props: { spacing?: number; children?: ReactNode }): JSX.Element;

export interface GlassButtonProps extends ComponentPropsWithoutRef<'button'> { tint?: Color; scheme?: Scheme; glass?: GlassOptions }
export const GlassButton: ForwardRefExoticComponent<GlassButtonProps & RefAttributes<HTMLButtonElement>>;

export interface GlassSliderProps extends Div {
  value?: number; defaultValue?: number; min?: number; max?: number; step?: number;
  onChange?: (value: number) => void; scheme?: Scheme; glass?: GlassOptions;
}
export const GlassSlider: ForwardRefExoticComponent<GlassSliderProps & RefAttributes<HTMLDivElement>>;

export interface GlassToggleProps extends Div {
  checked?: boolean; defaultChecked?: boolean; onChange?: (checked: boolean) => void; scheme?: Scheme; glass?: GlassOptions;
}
export const GlassToggle: ForwardRefExoticComponent<GlassToggleProps & RefAttributes<HTMLDivElement>>;

export interface GlassStepperProps extends Div {
  value?: number; defaultValue?: number; min?: number; max?: number; step?: number; onChange?: (value: number) => void;
}
export const GlassStepper: ForwardRefExoticComponent<GlassStepperProps & RefAttributes<HTMLDivElement>>;

export interface GlassProgressProps extends Div { value?: number }
export const GlassProgress: ForwardRefExoticComponent<GlassProgressProps & RefAttributes<HTMLDivElement>>;

export interface GlassSelectorProps extends Div {
  items: SelectorItem[]; index?: number; defaultIndex?: number; onChange?: (index: number) => void; scheme?: Scheme; glass?: GlassOptions;
}
export const GlassSegmented: ForwardRefExoticComponent<GlassSelectorProps & RefAttributes<HTMLDivElement>>;
export const GlassTabBar: ForwardRefExoticComponent<GlassSelectorProps & RefAttributes<HTMLDivElement>>;

export interface GlassMenuProps extends Omit<ComponentPropsWithoutRef<'button'>, 'onSelect'> {
  items: (import('../index.js').GlassMenuItem | '-')[];
  onSelect?: (index: number, item: import('../index.js').GlassMenuItem) => void;
  scheme?: Scheme; glass?: GlassOptions; button?: GlassOptions;
}
export const GlassMenu: ForwardRefExoticComponent<GlassMenuProps & RefAttributes<HTMLButtonElement>>;

export interface GlassLevelProps extends Div {
  value?: number; defaultValue?: number; onChange?: (value: number) => void; icon?: string; radius?: number; scheme?: Scheme; glass?: GlassOptions;
}
export const GlassLevel: ForwardRefExoticComponent<GlassLevelProps & RefAttributes<HTMLDivElement>>;

export interface GlassSheetProps extends Div {
  detent?: 'medium' | 'large'; defaultDetent?: 'medium' | 'large'; onDismiss?: () => void; glass?: GlassOptions; children?: ReactNode;
}
export const GlassSheet: ForwardRefExoticComponent<GlassSheetProps & RefAttributes<HTMLDivElement>>;

export interface GlassSearchProps extends Div {
  placeholder?: string; width?: number; focusWidth?: number; scheme?: Scheme; glass?: GlassOptions; inputProps?: ComponentPropsWithoutRef<'input'>;
}
export const GlassSearch: ForwardRefExoticComponent<GlassSearchProps & RefAttributes<HTMLDivElement>>;
