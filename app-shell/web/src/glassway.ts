import { GL } from './glass.js';

/*
 * The glass as a person likes it, from clear (0) to solid (1), kept on the device. The bending glass reads it from GL, the plain
 * one from --z, and both draw again as it is slid.
 */
const KEPT = 'tiffin.glass', EVENT = 'tiffin:glass';
const held = (x: number): number => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);
export const glassKept = (kept: string | null): number => held(Number(kept ?? 0));
const show = (): void => { const r = document.documentElement; r.style.setProperty('--z', String(GL.z)); r.toggleAttribute('data-frost', GL.z > .04); dispatchEvent(new Event(EVENT)); };
export function startGlass(): void { GL.z = glassKept(localStorage.getItem(KEPT)); show(); }
/** While it slides it only shows; let go, it is kept. */
export function slideGlass(z: number, keep = false): void { GL.z = held(z); show(); if (keep) localStorage.setItem(KEPT, String(GL.z)); }
export const onGlass = (f: () => void): (() => void) => { addEventListener(EVENT, f); return () => removeEventListener(EVENT, f); };
/** Whether a mark over glass is dark: how bright what stands under it is, the glass's own tint and how solid it is counted in. */
export const under = (l: number, light: boolean, z = GL.z): number => { const f = z * .86; return (light ? l * .8 + .2 : l * .93 + .07) * (1 - f) + (light ? 1 : .12) * f; };
