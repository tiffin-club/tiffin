/*
 * Light or dark, the choice alone: no page globals, so the worker's typecheck can read it through its test.
 * The page side (reading the phone, setting the attribute) is look.ts.
 */
export type Look = 'light' | 'dark';
/** What a person picks: one of the two, or as their device stands. */
export type Choice = Look | 'system';
export const LOOK = 'tiffin.look';

/** The choice kept, else dark: tiffin is dark by nature, whatever the phone says, until a person picks the phone's. */
export const choiceOf = (kept: string | null): Choice => (kept === 'light' || kept === 'system' ? kept : 'dark');
/** What stands on the screen for it. */
export const lookOf = (kept: string | null, device: Look = 'dark'): Look => { const c = choiceOf(kept); return c === 'system' ? device : c; };
