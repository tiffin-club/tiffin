import { loungePages } from '../page/bundle.js';
import { inTongue } from './keep.js';
import { namedIn, type Tongue } from './which.js';

/*
 * The tongue the app's own page says it is in (<html lang>), so that a viewer's browser offers to translate it, or does, where
 * it is set to (CONTEXT.md Translation). A browser goes by what the page says as it is parsed: one that says English is offered
 * to nobody who reads English, whatever plays in it. So where there is something to translate, the page says the tongue of that;
 * the app's own words are English, and say so themselves (web/index.html #root).
 */
type Work = { id: string; title: string; subtitle?: string };
/** The html with that tongue on it. */
export const saying = (html: string, tongue: Tongue | null): string => (tongue ? html.replace('<html lang="en">', `<html lang="${tongue}">`) : html);

/** The works of these that a viewer of `to` has only as they were written, in another tongue: the tongue most of them are in. */
async function most(db: D1Database, works: readonly Work[], to: Tongue): Promise<Tongue | null> {
  const n = new Map<Tongue, number>();
  for (const p of await inTongue(db, works, to)) { const from = namedIn([p.title, p.subtitle ?? '']); if (!(p as { tongue?: true }).tongue && from !== to) n.set(from, (n.get(from) ?? 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** For how long the Lounge is taken to be as it was read. */
export const LOUNGE_FOR_MS = 5 * 60_000;
const read = new WeakMap<D1Database, Map<string, { at: number; tongue: Promise<Tongue | null> }>>();
/** The tongue the Lounge says it is in to a viewer of `to`. */
export function loungeIn(db: D1Database, to: Tongue, place: string, since: number, now = Date.now()): Promise<Tongue | null> {
  const kept = read.get(db) ?? new Map<string, { at: number; tongue: Promise<Tongue | null> }>(), key = `${place}:${to}`, had = kept.get(key);
  read.set(db, kept);
  if (had && now - had.at < LOUNGE_FOR_MS) return had.tongue;
  // Not read, it is as it always was: the page says English.
  const tongue = loungePages(db, place, since).then((works) => most(db, works, to)).catch(() => { kept.delete(key); return null; });
  kept.set(key, { at: now, tongue });
  return tongue;
}

/** The start of a work's html, which says its tongue. */
const START = 2048;
/** The tongue the page of a work's link says it is in to a viewer of `to`; none where the work has words kept in that tongue. */
export async function linkIn(db: D1Database, r2: R2Bucket | undefined, work: { id: string; title: string; subtitle: string | null }, to: Tongue): Promise<Tongue | null> {
  const [p] = await inTongue(db, [{ id: work.id, title: work.title } as Work & { tongue?: true }], to);
  if (p!.tongue) return null;
  let from = namedIn([work.title, work.subtitle ?? '']);
  // A name in Latin letters may stand on a work in any tongue.
  if (from === 'en') from = namedIn([work.title], await r2?.get(`pages/${work.id}/index.html`, { range: { offset: 0, length: START } }).then((o) => o?.text()).then((html) => /<html\b[^>]*\slang\s*=\s*["']?([\w-]+)/i.exec(html ?? '')?.[1] ?? null) ?? null);
  return from === to ? null : from;
}
