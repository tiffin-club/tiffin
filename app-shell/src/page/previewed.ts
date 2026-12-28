import { held, hold } from '../account/held.js';
import type { Seen } from './delta.js';

/*
 * Whether a page has been played by preview_page before it goes up (2026-12-27): publish_page of an app's page, where
 * C-Side is bound, is refused until preview_page has played that same page for that same person.
 *
 * The record is the page itself, not a token to carry: the same html, data and files hash to one key, kept in the held
 * table for a day (an upload lives a day too), keyed by the person. A page sent as html and one sent as an upload of it
 * are the same page — fromUploads has put the pieces together by then — so the preview of either answers for both. It
 * says only that the agent looked (or asked, where the box did not answer or ran out of time: PREVIEW_DOWN and
 * PREVIEW_TIMEOUT say nothing about the page); what
 * the look found is preview_page's own answer.
 */
export const PREVIEW_S = 24 * 3600;

const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const sha256 = async (s: string): Promise<string> => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

/** The key of a page as it is sent (after fromUploads): its html, its data, and each file by name and content. */
export async function previewKeyOf(args: Record<string, unknown>): Promise<string> {
  const assets = Array.isArray(args.assets) ? args.assets as Record<string, unknown>[] : [];
  const rows = await Promise.all(assets.map(async (a) => ({
    n: typeof a?.name === 'string' ? a.name : null,
    u: typeof a?.url === 'string' ? a.url : null,
    c: typeof a?.capture === 'string' ? a.capture : null,
    b: typeof a?.base64 === 'string' ? await sha256(a.base64) : null,
    y: a?.bytes instanceof Uint8Array ? hex(await crypto.subtle.digest('SHA-256', a.bytes as Uint8Array<ArrayBuffer>)) : null,
  })));
  rows.sort((x, y) => (JSON.stringify(x) < JSON.stringify(y) ? -1 : JSON.stringify(x) > JSON.stringify(y) ? 1 : 0));
  return sha256(JSON.stringify({ html: typeof args.html === 'string' ? args.html : '', data: args.data ?? null, assets: rows }));
}

const keyFor = (person: string, key: string): string => `preview:${person}:${key}`;

/** Records that this person's preview_page played this page (a day at most). */
export async function rememberPreview(db: D1Database, person: string, args: Record<string, unknown>, now = Date.now()): Promise<void> {
  await hold(db, keyFor(person, await previewKeyOf(args)), 1, PREVIEW_S, now);
}

/** Whether this person's preview_page played this page, within the day. */
export async function wasPreviewed(db: D1Database, person: string, args: Record<string, unknown>, now = Date.now()): Promise<boolean> {
  return (await held<number>(db, keyFor(person, await previewKeyOf(args)), now)) !== null;
}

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
