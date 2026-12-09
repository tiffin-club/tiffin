/*
 * Light or dark (owner 12-09). The phone's own setting is where it starts; a person's choice, kept here, wins over it.
 * Without the DOM, so the worker's typecheck can hold it through the tests (look.ts does the painting).
 */
export type Look = 'light' | 'dark';
export const LOOK = 'tiffin.look';

/** The choice kept, or the phone's own setting. */
export function lookOf(kept: string | null, systemLight: boolean): Look {
  return kept === 'light' || kept === 'dark' ? kept : systemLight ? 'light' : 'dark';
}
