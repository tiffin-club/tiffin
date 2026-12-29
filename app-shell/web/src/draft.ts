/*
 * What someone wrote to have a work changed and has not sent, on this device and never told to tiffin: it is in the line over that work
 * again after the tab was loaded anew or closed, or the sign-in was left. Only their Send sends it. DOM-free.
 */
import { forgetKeys } from './tokeep.js';

/** How long it waits, of how many works, and the most that is said at once (src/ask/says.ts). */
export const KEPT_MS = 7 * 24 * 60 * 60_000, MANY = 20, MOST = 4000;
type Draft = [page: string, words: string, at: number];
const AT = 'tiffin.drafts';
/** For a browser that keeps nothing: there while the app is open. */
let here: Draft[] | null = null;

function all(now: number): Draft[] {
  let l: unknown = here;
  if (!here) try { l = JSON.parse(localStorage.getItem(AT) ?? '[]'); } catch { l = []; }
  return (Array.isArray(l) ? l as Draft[] : []).filter((d) => Array.isArray(d) && typeof d[1] === 'string' && now - d[2] < KEPT_MS);
}
export const draftOf = (page: string, now = Date.now()): string => all(now).find(([p]) => p === page)?.[1] ?? '';
/** Written, changed, or, with no words, sent or taken out. */
export function keepDraft(page: string, words: string, now = Date.now()): void {
  const was = all(now), rest = was.filter(([p]) => p !== page), next: Draft[] = words.trim() ? [[page, words.slice(0, MOST), now], ...rest].slice(0, MANY) as Draft[] : rest;
  if (!next.length && !was.length) return;
  try { localStorage.setItem(AT, JSON.stringify(next)); here = null; } catch { here = next; }
}
/** A comment begun on it is a draft of its own (Comments.tsx). */
export const saidOf = (page: string): string => `said ${page}`;
/** Signed out, or their data deleted: the next one at this device does not read it. */
export function forgetDrafts(): void { here = null; forgetKeys(); try { localStorage.removeItem(AT); } catch { /* It kept none. */ } }
