/*
 * Light or dark (owner 12-09), the choice alone: no page globals, so the worker's typecheck can read it through its test.
 * The page side (reading the phone, setting the attribute) is look.ts.
 */
export type Look = 'light' | 'dark';
export const LOOK = 'tiffin.look';

/** The choice kept, else dark: tiffin is dark by nature (owner 12-10), whatever the phone says. */
export function lookOf(kept: string | null): Look {
  return kept === 'light' ? 'light' : 'dark';
}
