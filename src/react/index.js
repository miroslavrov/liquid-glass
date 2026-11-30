'use client';
// React / Next.js bindings over the zero-dependency core. The core only touches the DOM inside effects,
// so every component renders on the server as a plain element and comes alive on hydration.
import { createContext, createElement, forwardRef, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as core from '../index.js';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const GroupContext = createContext(null);

function setRef(ref, v) {
  if (typeof ref === 'function') ref(v);
  else if (ref) ref.current = v;
}
function useMergedRef(a, b) {
  const cb = useRef(null);
  cb.current = (v) => { setRef(a, v); setRef(b, v); };
  return useRef((v) => cb.current(v)).current;
}
function useLatest(v) {
  const r = useRef(v);
  r.current = v;
  return r;
}
const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const keyOf = (o) => JSON.stringify(o, (k, v) => (typeof v === 'function' ? undefined : v && typeof v === 'object' && v.nodeType === 1 ? `#${v.id}` : v));
const resolve = (t) => (t && typeof t === 'object' && 'current' in t ? t.current : t);

/** Attach a `Glass` to `ref.current` for the component's lifetime; returns the instance (null on the server). */
export function useGlass(ref, options = {}) {
  const group = useContext(GroupContext);
  const [glass, setGlass] = useState(null);
  const opts = useLatest(options);
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const g = new core.Glass(el, opts.current);
    group?.add(g);
    setGlass(g);
    return () => { g.destroy(); setGlass(null); };
  }, [group]);
  const key = keyOf(options);
  useIsoLayoutEffect(() => { glass?.set(opts.current); }, [glass, key]);
  return glass;
}

/** Make `ref.current` the default backdrop every glass refracts; `content` is rasterised on top of it. */
export function useGlassBackdrop(ref, { content } = {}) {
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    core.setBackdrop(el, { content: resolve(content) || null });
  }, [content]);
}

export const GlassBackdrop = forwardRef(function GlassBackdrop({ as = 'div', content, children, ...rest }, fwd) {
  const ref = useRef(null);
  useGlassBackdrop(ref, { content });
  return createElement(as, { ...rest, ref: useMergedRef(ref, fwd) }, children);
});

export const Glass = forwardRef(function Glass({ as = 'div', variant, radius, scheme, tint, smoothing, options, children, ...rest }, fwd) {
  const ref = useRef(null);
  useGlass(ref, defined({ variant, radius, scheme, tint, smoothing, ...options }));
  return createElement(as, { ...rest, ref: useMergedRef(ref, fwd) }, children);
});

/** Glass elements inside merge with each other like SwiftUI's `GlassEffectContainer(spacing:)`. */
export function GlassGroup({ spacing = 40, children }) {
  const [group] = useState(() => new core.GlassGroup({ spacing }));
  useIsoLayoutEffect(() => { group.spacing = spacing; group.invalidate(); }, [spacing]);
  return createElement(GroupContext.Provider, { value: group }, children);
}

// Mount an imperative control on a host element; `deps` recreate it, callbacks always see the latest props.
function useControl(Ctor, ref, options, deps) {
  const [ctl, setCtl] = useState(null);
  const opts = useLatest(options);
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = { ...opts.current };
    for (const k of Object.keys(o)) if (typeof o[k] === 'function') o[k] = (...a) => opts.current[k]?.(...a);
    const c = new Ctor(el, o);
    setCtl(c);
    return () => { c.destroy(); setCtl(null); };
  }, deps);
  return ctl;
}

export const GlassButton = forwardRef(function GlassButton({ tint, scheme, glass, children, type = 'button', ...rest }, fwd) {
  const ref = useRef(null);
  useControl(core.GlassButton, ref, defined({ tint, scheme, ...glass }), [tint, scheme, keyOf(glass ?? {})]);
  return createElement('button', { type, ...rest, ref: useMergedRef(ref, fwd) }, children);
});

export const GlassSlider = forwardRef(function GlassSlider({ value, defaultValue = 0.5, min = 0, max = 1, step = 0, onChange, scheme, glass, ...rest }, fwd) {
  const ref = useRef(null);
  const ctl = useControl(core.GlassSlider, ref, { value: value ?? defaultValue, min, max, step, onInput: onChange, ...defined({ scheme, glass }) }, [min, max, step, scheme]);
  useIsoLayoutEffect(() => { if (ctl && value !== undefined && ctl.value !== value) ctl.set(value); }, [ctl, value]);
  return createElement('div', { 'aria-valuemin': min, 'aria-valuemax': max, ...rest, ref: useMergedRef(ref, fwd) });
});

export const GlassToggle = forwardRef(function GlassToggle({ checked, defaultChecked = false, onChange, scheme, glass, ...rest }, fwd) {
  const ref = useRef(null);
  const ctl = useControl(core.GlassToggle, ref, { checked: checked ?? defaultChecked, onChange, ...defined({ scheme, glass }) }, [scheme]);
  useIsoLayoutEffect(() => { if (ctl && checked !== undefined && ctl.checked !== checked) ctl.setChecked(checked); }, [ctl, checked]);
  return createElement('div', { ...rest, ref: useMergedRef(ref, fwd) });
});

export const GlassStepper = forwardRef(function GlassStepper({ value, defaultValue = 0, min, max, step, onChange, ...rest }, fwd) {
  const ref = useRef(null);
  const ctl = useControl(core.GlassStepper, ref, { value: value ?? defaultValue, onChange, ...defined({ min, max, step }) }, [min, max, step]);
  useIsoLayoutEffect(() => { if (ctl && value !== undefined && ctl.value !== value) ctl.set(value); }, [ctl, value]);
  return createElement('div', { role: 'group', ...rest, ref: useMergedRef(ref, fwd) });
});

export const GlassProgress = forwardRef(function GlassProgress({ value = 0, ...rest }, fwd) {
  const ref = useRef(null);
  const ctl = useControl(core.GlassProgress, ref, { value }, []);
  useIsoLayoutEffect(() => { if (ctl && ctl.value !== value) ctl.set(value); }, [ctl, value]);
  return createElement('div', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 1, 'aria-valuenow': value, ...rest, ref: useMergedRef(ref, fwd) });
});

function selector(Ctor, name) {
  const C = forwardRef(function Selector({ items, index, defaultIndex = 0, onChange, scheme, glass, ...rest }, fwd) {
    const ref = useRef(null);
    const ctl = useControl(Ctor, ref, { items, index: index ?? defaultIndex, onChange, ...defined({ scheme, glass }) }, [keyOf(items), scheme]);
    useIsoLayoutEffect(() => { if (ctl && index !== undefined && ctl.index !== index) ctl.select(index); }, [ctl, index]);
    return createElement('div', { role: 'tablist', ...rest, ref: useMergedRef(ref, fwd) });
  });
  C.displayName = name;
  return C;
}
// items: [{ label, icon (svg/html string), role: 'destructive' }, '-', ...]; the button's children are its label.
export const GlassMenu = forwardRef(function GlassMenu({ items, onSelect, scheme, glass, button, children, type = 'button', ...rest }, fwd) {
  const ref = useRef(null);
  useControl(core.GlassMenu, ref, { items, onSelect, ...defined({ scheme, glass, button }) }, [keyOf(items), scheme]);
  return createElement('button', { type, 'aria-haspopup': 'menu', ...rest, ref: useMergedRef(ref, fwd) }, children);
});

// Control Center level bar (brightness / volume); `icon` is an svg/html string.
export const GlassLevel = forwardRef(function GlassLevel({ value, defaultValue = 0.5, onChange, icon, radius, scheme, glass, ...rest }, fwd) {
  const ref = useRef(null);
  const cb = useLatest(onChange);
  const ctl = useControl(core.GlassLevel, ref, { value: value ?? defaultValue, ...defined({ icon, radius, scheme, glass }) }, [icon, radius, scheme, keyOf(glass ?? {})]);
  useIsoLayoutEffect(() => {
    if (!ctl) return;
    const on = (e) => cb.current?.(e.detail);
    ctl.el.addEventListener('input', on);
    return () => ctl.el.removeEventListener('input', on);
  }, [ctl]);
  useIsoLayoutEffect(() => { if (ctl && value !== undefined && ctl._v !== value) ctl.setValue(value); }, [ctl, value]);
  return createElement('div', { role: 'slider', 'aria-valuemin': 0, 'aria-valuemax': 1, ...rest, ref: useMergedRef(ref, fwd) });
});

// Bottom sheet with a draggable grabber; `detent` ('medium' | 'large') is controlled, `onDismiss` fires after a swipe down.
export const GlassSheet = forwardRef(function GlassSheet({ detent, defaultDetent = 'medium', onDismiss, glass, children, ...rest }, fwd) {
  const ref = useRef(null);
  const cb = useLatest(onDismiss);
  const ctl = useControl(core.GlassSheet, ref, { detent: detent ?? defaultDetent, ...defined({ glass }) }, [keyOf(glass ?? {})]);
  useIsoLayoutEffect(() => {
    if (!ctl) return;
    const on = () => cb.current?.();
    ctl.el.addEventListener('dismiss', on);
    return () => ctl.el.removeEventListener('dismiss', on);
  }, [ctl]);
  useIsoLayoutEffect(() => { if (ctl && detent && ctl.detent !== detent) { ctl.el.style.display = ''; ctl.snap(detent); } }, [ctl, detent]);
  return createElement('div', { role: 'dialog', ...rest, ref: useMergedRef(ref, fwd) }, children);
});

// Search field that narrows on focus and shows the round clear button; input props go to the inner <input>.
export const GlassSearch = forwardRef(function GlassSearch({ placeholder = 'Search', width, focusWidth, scheme, glass, inputProps, ...rest }, fwd) {
  const ref = useRef(null);
  useControl(core.GlassSearch, ref, defined({ placeholder, width, focusWidth, scheme, glass }), [width, focusWidth, scheme, keyOf(glass ?? {})]);
  return createElement('div', { role: 'search', ...rest, ref: useMergedRef(ref, fwd) }, createElement('input', { type: 'search', placeholder, ...inputProps }));
});

export const GlassSegmented = selector(core.GlassSegmented, 'GlassSegmented');
export const GlassTabBar = selector(core.GlassTabBar, 'GlassTabBar');

export { setBackdrop, refreshBackdrop, invalidateAll, MATERIALS } from '../index.js';
