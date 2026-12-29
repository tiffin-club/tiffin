import { loungePages } from '../page/bundle.js';
import { keptIn, madeIn } from './keep.js';
import { namedIn, type Tongue } from './which.js';

/*
 * The tongue the app's own page says it is in (<html lang>), so that a viewer's browser offers to translate it, or does, where
 * it is set to (CONTEXT.md Translation). A browser goes by what the page says as it is parsed: one that says English is offered
 * to nobody who reads English, whatever plays in it. So where there is something to translate, the page says the tongue of that;
 * the app's own words are English, and say so themselves (web/index.html #root).
 */
/** The html with that tongue on it. */
export const saying = (html: string, tongue: Tongue | null): string => (tongue ? html.replace('<html lang="en">', `<html lang="${tongue}">`) : html);

/** For how long the Lounge is taken to be as it was read. */
export const LOUNGE_FOR_MS = 5 * 60_000;
/** What was read, and never what is being read: a read ends with the request that began it. */
const read = new WeakMap<D1Database, Map<string, { at: number; tongue: Tongue | null }>>();
/** The tongue the Lounge says it is in to a viewer of `to`: that of most of its works they have only as they were written. `later` holds what goes on after the answer. */
export async function loungeIn(db: D1Database, to: Tongue, place: string, since: number, later?: (p: Promise<unknown>) => void, now = Date.now()): Promise<Tongue | null> {
  const kept = read.get(db) ?? new Map<string, { at: number; tongue: Tongue | null }>(), key = `${place}:${to}`, had = kept.get(key);
  read.set(db, kept);
  if (had && now - had.at < LOUNGE_FOR_MS) return had.tongue;
  const reads = Promise.all([loungePages(db, place, since), keptIn(db, to)]).then(([works, done]) => {
    const n = new Map<Tongue, number>();
    for (const p of works) { const from = namedIn([p.title, p.subtitle ?? '']); if (from !== to && !done.has(p.id)) n.set(from, (n.get(from) ?? 0) + 1); }
    const tongue = [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    kept.set(key, { at: now, tongue });
    return tongue;
  }).catch(() => had?.tongue ?? null); // Not read, it is as it was before, or English.
  if (!had || !later) return reads;
  had.at = now;
  later(reads);
  return had.tongue;
}

/** The start of a work's html, which says its tongue. */
const START = 2048;
/** What a work's link tells a viewer of `to` before the app is there. */
export interface Told { /** The tongue the page says it is in; null where the work has words kept in theirs. */ says: Tongue | null; /** Its name in theirs. */ title?: string; /** Theirs, where its first screen is kept in it (front.ts). */ front?: Tongue }
/** What the page of a work's link says to a viewer of `to`. What it takes is asked for at once, beside the work's own row, and said of the work once that is read. */
export function linkIn(db: D1Database, r2: R2Bucket | undefined, id: string, to: Tongue): (work: { title: string; subtitle: string | null }) => Promise<Told | null> {
  const asked = Promise.all([
    madeIn(db, [id], to).then((made) => made.get(id)),
    r2?.get(`pages/${id}/index.html`, { range: { offset: 0, length: START } }).then((o) => o?.text()).then((html) => /<html\b[^>]*\slang\s*=\s*["']?([\w-]+)/i.exec(html ?? '')?.[1] ?? null) ?? null,
  ]).catch(() => null);
  return async (work) => {
    const got = await asked;
    if (!got) return null;
    const [made] = got;
    if (made) return { says: null, ...(made.title ? { title: made.title } : {}), ...(made.front ? { front: to } : {}) };
    // A name in Latin letters may stand on a work in any tongue.
    const by = namedIn([work.title, work.subtitle ?? '']), from = by === 'en' ? namedIn([work.title], got[1]) : by;
    return { says: from === to ? null : from };
  };
}
