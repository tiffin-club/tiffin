/*
 * The microphone is tapped, not held (owner 12-13). One tap starts hearing; while it hears, the line shows the words as
 * they come and the row is ✕ (drop), the voice's wave, ■ (stop, the words stay in the line) and ↑ (send now). A hearing
 * stops by itself at a minute (Scribe's tokens and the day's seconds cost money: src/hear/hear.ts), as ■ does.
 */

/** The longest one hearing lasts before it stops by itself, keeping its words. */
export const HEAR_MAX_MS = 60_000;
/** A tap on ↑ this soon after the start is the start's own double tap, not a send. */
export const START_MS = 400;

/** How a hearing ends: dropped, stopped with its words kept in the line, or sent at once. */
export type MicEnd = 'cancel' | 'keep' | 'send';

const join = (base: string, words: string): string => [base.trim(), words.trim()].filter(Boolean).join(' ');

/** What the line holds after a hearing ends, and what is sent (null: nothing). `base` was in the line when it began. */
export function ended(how: MicEnd, base: string, heard: string): { draft: string; send: string | null } {
  if (how === 'cancel') return { draft: base, send: null };
  const line = join(base, heard);
  return how === 'keep' ? { draft: line, send: null } : { draft: '', send: line };
}

/** How many bars the wave keeps, newest at the end, and each bar's height from a level (0..1): never flat, never past the line. */
export const WAVE = 18;
export const barOf = (level: number): number => Math.round((0.14 + 0.86 * Math.min(1, Math.max(0, level))) * 100) / 100;
