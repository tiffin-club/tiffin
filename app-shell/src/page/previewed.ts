import { held, hold } from '../account/held.js';
import type { Seen } from './delta.js';

/*
 * Before and after (2026-12-28, src/page/delta.ts): the numbers the last preview of a work measured, kept per person and
 * work (its title) for a week, so the next preview of that work says what changed since. Not the page's record: a
 * snapshot of what was measured, read back and replaced by each preview that measured the page.
 */
export const SEEN_S = 7 * 24 * 3600;
const seenKey = (person: string, title: string): string => `preview-seen:${person}:${title}`;

/** The work as the comparison names it: its <title>, else its first heading, lower-cased and folded to one line; '' where it has neither. */
export function seenTitleOf(html: string): string {
  const t = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1]?.replace(/<[^>]+>/g, ' ') ?? '';
  return t.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
}

/** What the last preview of this work measured, where one was kept within the week. */
export async function lastSeen(db: D1Database, person: string, title: string, now = Date.now()): Promise<Seen | null> {
  return title ? held<Seen>(db, seenKey(person, title), now) : null;
}

/** Keeps this preview's numbers for the next one of the same work (a week at most). */
export async function keepSeen(db: D1Database, person: string, title: string, seen: Seen, now = Date.now()): Promise<void> {
  if (title) await hold(db, seenKey(person, title), seen, SEEN_S, now);
}
