/*
 * A page that follows the phone (prefers-color-scheme) has two first screens, and C-Side's browser is a light one: on a dark
 * phone its cover was a white screen that turned dark as the page came up (12-24, the Lounge's first work). Where tiffin shot the
 * cover (covers.ts), such a page is shot a second time as a dark phone shows it, kept beside the first. The app asks for
 * the one its phone shows (web/src/badge.ts shotFor); a page that looks the same on both answers with its one shot.
 *
 * pages.dark_at is the page's updated_at this was last settled for: the clock takes what is new or changed since.
 */
import { held, hold } from '../account/held.js';
import { frontOf } from '../make/critic.js';
import type { LookFile } from '../make/box.js';
import { DARK_NAME } from './shots.js';
import { boxFailed, boxPlayed, COVER_MS, COVER_NAME, filesOf, inFocusBox, SETTLED_MS, type CoversEnv } from './covers.js';

/** Pages looked at in one tick, and shot at most: most follow no phone and cost a read. */
export const LOOKED_PER_TICK = 60, DARK_PER_TICK = 6;

const ASKS = /\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi, BOTH = /(["'\s;{]color-scheme["']?\s*(?::|content=)\s*["']?)(?:light dark|dark light)/gi;
/** Whether this html, style or script looks one way on a light phone and another on a dark one. */
export const followsPhone = (text: string): boolean => text.search(ASKS) >= 0 || text.search(BOTH) >= 0;
/** The same text as a dark phone reads it: what asks for dark holds, what asks for light does not. */
export const asDark = (text: string): string => text.replace(ASKS, (_, s: string) => (s.toLowerCase() === 'dark' ? '(min-width: 0px)' : '(max-width: 0px)')).replace(BOTH, '$1dark');

const TEXT = /\.(?:css|js|mjs)$/i;

/** Settles one page's dark front: shot and kept, or none where it looks the same on every phone. Throws where the box did not answer. */
export async function darkFront(env: CoversEnv, id: string, at: number): Promise<'shot' | 'same' | 'failed'> {
  const db = env.DB!, r2 = env.R2!, name = `pages/${id}/assets/${DARK_NAME}`;
  const html = (await (await r2.get(`pages/${id}/index.html`))?.text()) ?? '';
  // Its styles and scripts are read, as a dark phone's answers are written into them; its other files go to the box as they are.
  const files = await Promise.all((html ? await filesOf(r2, id) : []).map(async (f) => ({ ...f, text: TEXT.test(f.name) ? new TextDecoder().decode(await f.read()) : null })));
  const done = (): Promise<unknown> => db.prepare('UPDATE pages SET dark_at = ? WHERE id = ? AND updated_at = ?').bind(at, id, at).run();
  if (!followsPhone(html) && !files.some((f) => f.text !== null && followsPhone(f.text))) { await r2.delete(name); await done(); return 'same'; }
  const front = await frontOf(env, 'covers', asDark(inFocusBox(html)), files.map(({ text, ...f }): LookFile => (text === null ? f : { name: f.name, type: f.type, bytes: new TextEncoder().encode(asDark(text)) })), COVER_MS);
  if (!front) return 'failed';
  await r2.put(name, Uint8Array.from(atob(front), (c) => c.charCodeAt(0)), { httpMetadata: { contentType: 'image/jpeg' } });
  await done();
  return 'shot';
}

/** The pages whose cover tiffin shot and whose dark front is not settled since they last changed, the newest first. */
export async function darkMissing(env: CoversEnv, n = DARK_PER_TICK, now = Date.now()): Promise<{ shot: string[]; failed: string[]; down?: string }> {
  const out: { shot: string[]; failed: string[]; down?: string } = { shot: [], failed: [] };
  if (!env.CSIDE || !env.DB || !env.R2) return out;
  const db = env.DB;
  const rows = (await db.prepare('SELECT id, updated_at FROM pages WHERE cover = ? AND (dark_at IS NULL OR dark_at != updated_at) AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL AND updated_at <= ? AND place = COALESCE(?, place) ORDER BY updated_at DESC LIMIT ?')
    .bind(COVER_NAME, now - SETTLED_MS, env.PLACE ?? null, LOOKED_PER_TICK).all<{ id: string; updated_at: number }>()).results;
  for (const { id, updated_at } of rows) {
    if (out.shot.length + out.failed.length >= n) break;
    if (await held(db, 'dark:' + id, now)) continue;
    let got: 'shot' | 'same' | 'failed' = 'failed';
    try { got = await darkFront(env, id, updated_at); } catch (e) {
      out.down = (e as Error).message;
      // Only a page the box began and did not finish is the page's own fault; a box that is down stops the tick, and the
      // page it failed waits (boxFailed) rather than waking a box again at the next tick.
      if (!/timeout/i.test(out.down)) { await boxFailed(db, id, 'dark:' + id, now); break; }
    }
    if (got !== 'failed') { if (got === 'shot') out.shot.push(id); await boxPlayed(db, id); continue; }
    out.failed.push(id);
    // Tried once more a day later, then left with its one shot until it changes.
    if ((await held<number>(db, 'dark-failed:' + id, now)) !== null) await db.prepare('UPDATE pages SET dark_at = ? WHERE id = ? AND updated_at = ?').bind(updated_at, id, updated_at).run();
    else { await hold(db, 'dark-failed:' + id, 1, 30 * 86400, now); await hold(db, 'dark:' + id, 1, 86400, now); }
    if (out.down) break;
  }
  return out;
}
