/*
 * Light or dark (owner 12-09), the choice alone: no page globals, so the worker's typecheck can read it through its test.
 * The page side (reading the phone, setting the attribute) is look.ts.
 */
export type Look = 'light' | 'dark';
export const LOOK = 'tiffin.look';

/** The choice kept, or the phone's own setting. */
export function lookOf(kept: string | null, systemLight: boolean): Look {
  return kept === 'light' || kept === 'dark' ? kept : systemLight ? 'light' : 'dark';
}
