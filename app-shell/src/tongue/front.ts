import type { CSideEnv } from '../make/capture.js';
import { frontOf } from '../make/critic.js';
import { COVER_MS, filesOf, inFocusBox, shotByTiffin } from '../page/covers.js';
import { withTongue } from '../play/tongue.js';
import { frontAt, frontDue, LAID, saidIn, tongueAt, type Dictionary, type Made, type WordsEnv } from './keep.js';
import type { Tongue } from './which.js';

/*
 * A work's picture in the tongue its viewer reads (CONTEXT.md Translation). Until a work has drawn, its first screen stands in
 * its place, as tiffin shot it (src/page/covers.ts), with the words its maker wrote: whoever opened a link in another tongue
 * read those first. So where a work has words in a tongue, its first screen is shot with them over it too, and kept beside
 * them. Shot once: as its maker's agent sends the words (sent.ts), or as the first person opens the work in that tongue
 * (keep.ts wordsFor). Until it is there the picture is the one shot of the work as it was written.
 *
 * page_words.made says which there are (Made.shot). It is said of the words as they were when the shot was begun: words that
 * changed meanwhile, or a work that did, have a shot of their own. Where the words come to be laid over works another way
 * (keep.ts LAID), it is shot again as the work is next opened in that tongue; one that does not come out leaves the one before.
 */
/** The most shot in a day, for everyone together: a work is opened in any tongue by whoever has its link. */
export const FRONTS_A_DAY = 300;
const day = (now: number): string => new Date(now).toISOString().slice(0, 10);

/** Shoots a page's first screen in a tongue. `none`: there is none to keep, and it is not tried again for these words. Throws where the box did not answer. */
export async function shootFront(env: WordsEnv & CSideEnv, id: string, to: Tongue, now = Date.now()): Promise<'shot' | 'none' | 'idle'> {
  if (!env.DB || !env.R2 || !env.CSIDE) return 'idle';
  const db = env.DB, r2 = env.R2;
  const row = await db.prepare(`SELECT w.at, w.made, p.cover FROM page_words w JOIN pages p ON p.id = w.page_id
    WHERE w.page_id = ? AND p.deleted_at IS NULL AND p.disabled_at IS NULL AND w.version = COALESCE((SELECT MAX(v.version) FROM page_versions v WHERE v.page_id = w.page_id), 0)`).bind(id).first<{ at: number; made: string; cover: string | null }>();
  const has = row ? (JSON.parse(row.made) as Partial<Record<Tongue, Made>>)[to] : undefined;
  if (!row || !frontDue(has)) return 'idle';
  const say = (shot: number): Promise<unknown> => db.prepare('UPDATE page_words SET made = json_set(made, ?3, ?4) WHERE page_id = ?1 AND at = ?2').bind(id, row.at, `$."${to}".shot`, shot).run();
  // A picture its maker chose is one for all.
  if (!shotByTiffin(row.cover)) { await say(0); return 'none'; }
  const [html, words] = await Promise.all([r2.get(`pages/${id}/index.html`).then((o) => o?.text()), r2.get(tongueAt(id, to)).then((o) => o?.json<Dictionary>() ?? null)]);
  if (!html) return 'idle';
  const spent = await db.prepare("INSERT INTO spend (key, day, n) VALUES ('fronts', ?1, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n").bind(day(now)).first<{ n: number }>();
  if ((spent?.n ?? 0) > FRONTS_A_DAY) return 'idle';
  let shot: string | null = null;
  try { shot = await frontOf(env, 'covers', inFocusBox(html), await filesOf(r2, id), COVER_MS, false, (h) => withTongue(h, { to, words: saidIn(words), wait: false })); }
  // Only a page the box began and did not finish is the page's own doing; a box that is down is asked again.
  catch (e) { if (!/timeout/i.test((e as Error).message)) throw e; }
  if (!shot) { await say(has.shot ? LAID : 0); return 'none'; }
  if (!(await db.prepare('SELECT 1 FROM page_words WHERE page_id = ? AND at = ?').bind(id, row.at).first())) return 'idle';
  await r2.put(frontAt(id, to), Uint8Array.from(atob(shot), (c) => c.charCodeAt(0)), { httpMetadata: { contentType: 'image/jpeg' } });
  await say(LAID);
  return 'shot';
}
