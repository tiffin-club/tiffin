import { GL } from './glass.js';

/*
 * The glass as a person likes it, from clear (0) to solid (1), kept on the device. The bending glass reads it from GL, the plain
 * one from --z, and both draw again as it is slid.
 */
const KEPT = 'tiffin.glass', SIZE = 'tiffin.buttons', EVENT = 'tiffin:glass';
const held = (x: number): number => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);
export const glassKept = (kept: string | null): number => held(Number(kept ?? 0));
const show = (): void => { const r = document.documentElement; r.style.setProperty('--z', String(GL.z)); r.toggleAttribute('data-frost', GL.z > .04); dispatchEvent(new Event(EVENT)); };
/** How large the buttons are, .92 to 1.3 of what they are drawn at; 1 where nothing is kept. */
export const buttonsKept = (kept: string | null): number => { const x = Number(kept ?? 1); return Number.isFinite(x) && x > 0 ? Math.min(1.3, Math.max(.92, x)) : 1; };
const size = (): void => document.documentElement.style.setProperty('--q', String(GL.q));
export function startGlass(): void { GL.z = glassKept(localStorage.getItem(KEPT)); GL.q = buttonsKept(localStorage.getItem(SIZE)); size(); show(); }
/** While it slides it only shows; let go, it is kept. */
export function slideGlass(z: number, keep = false): void { GL.z = held(z); show(); if (keep) localStorage.setItem(KEPT, String(GL.z)); }
/** The screens that place their buttons by number (sidework.ts) are laid again when it is let go. */
export function slideButtons(q: number, keep = false): void { GL.q = buttonsKept(String(q)); size(); show(); if (keep) { localStorage.setItem(SIZE, String(GL.q)); dispatchEvent(new Event('resize')); } }
export const onGlass = (f: () => void): (() => void) => { addEventListener(EVENT, f); return () => removeEventListener(EVENT, f); };
/** Whether a mark over glass is dark: how bright what stands under it is, the glass's own tint and how solid it is counted in. */
export const under = (l: number, light: boolean, z = GL.z): number => { const f = z * .86; return (light ? l * .8 + .2 : l * .93 + .07) * (1 - f) + (light ? 1 : .12) * f; };
