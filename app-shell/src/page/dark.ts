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
import { COVER_MS, COVER_NAME, filesOf, inFocusBox, SETTLED_MS, type CoversEnv } from './covers.js';

export const DARK_NAME = 'tiffin-front-dark.jpg';
/** A picture tiffin shot of the page: never one of the maker's files. */
export const houseShot = (name: string): boolean => name === COVER_NAME || name === DARK_NAME;
/** Pages looked at in one tick, and shot at most: most follow no phone and cost a read. */
export const LOOKED_PER_TICK = 60, DARK_PER_TICK = 6;

const ASKS = /\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi, BOTH = /(["'\s;{]color-scheme["']?\s*(?::|content=)\s*["']?)(?:light dark|dark light)/gi;
/** Whether this html, style or script looks one way on a light phone and another on a dark one. */
export const followsPhone = (text: string): boolean => text.search(ASKS) >= 0 || text.search(BOTH) >= 0;
/** The same text as a dark phone reads it: what asks for dark holds, what asks for light does not. */
export const asDark = (text: string): string => text.replace(ASKS, (_, s: string) => (s.toLowerCase() === 'dark' ? '(min-width: 0px)' : '(max-width: 0px)')).replace(BOTH, '$1dark');

type Sent = Awaited<ReturnType<typeof filesOf>>;
const TEXT = /\.(?:css|js|mjs)$/i;
const read = (b64: string): string => new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
const write = (s: string): string => { const u = new TextEncoder().encode(s); let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(b); };

/** Settles one page's dark front: shot and kept, or none where it looks the same on every phone. Throws where the box did not answer. */
export async function darkFront(env: CoversEnv, id: string, at: number): Promise<'shot' | 'same' | 'failed'> {
  const db = env.DB!, r2 = env.R2!, name = `pages/${id}/assets/${DARK_NAME}`;
  const html = (await (await r2.get(`pages/${id}/index.html`))?.text()) ?? '', files: Sent = html ? await filesOf(r2, id) : [];
  const done = (): Promise<unknown> => db.prepare('UPDATE pages SET dark_at = ? WHERE id = ? AND updated_at = ?').bind(at, id, at).run();
  if (!followsPhone(html) && !files.some((f) => TEXT.test(f.name) && followsPhone(read(f.base64)))) { await r2.delete(name); await done(); return 'same'; }
  const front = await frontOf(env, 'covers', asDark(inFocusBox(html)), files.map((f) => (TEXT.test(f.name) ? { ...f, base64: write(asDark(read(f.base64))) } : f)), COVER_MS);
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
  const rows = (await db.prepare('SELECT id, updated_at FROM pages WHERE cover = ? AND (dark_at IS NULL OR dark_at != updated_at) AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL AND updated_at <= ? ORDER BY updated_at DESC LIMIT ?')
    .bind(COVER_NAME, now - SETTLED_MS, LOOKED_PER_TICK).all<{ id: string; updated_at: number }>()).results;
  for (const { id, updated_at } of rows) {
    if (out.shot.length + out.failed.length >= n) break;
    if (await held(db, 'dark:' + id, now)) continue;
    let got: 'shot' | 'same' | 'failed' = 'failed';
    try { got = await darkFront(env, id, updated_at); } catch (e) {
      out.down = (e as Error).message;
      // Only a page the box began and did not finish is the page's own fault; a box that is down stops the tick.
      if (!/timeout/i.test(out.down)) break;
    }
    if (got === 'shot') out.shot.push(id);
    if (got !== 'failed') continue;
    out.failed.push(id);
    // Tried once more a day later, then left with its one shot until it changes.
    if ((await held<number>(db, 'dark-failed:' + id, now)) !== null) await db.prepare('UPDATE pages SET dark_at = ? WHERE id = ? AND updated_at = ?').bind(updated_at, id, updated_at).run();
    else { await hold(db, 'dark-failed:' + id, 1, 30 * 86400, now); await hold(db, 'dark:' + id, 1, 86400, now); }
    if (out.down) break;
  }
  return out;
}
