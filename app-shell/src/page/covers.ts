/*
 * Every kept page has a picture for its card. A page made by the house's make gets its look's front when it is made
 * (src/page/make.ts coverFromLook); a page kept another way (a briefing, the keeper's next page, a connected app, a page
 * kept before that) has none. Each tick of the clock shoots a few of those the same way (src/make/critic.ts frontOf) and
 * keeps the front as their cover. Only where a cover is still missing, so it can run any number of times; a page its shot
 * fails is left for a week, not tried every tick, and a page whose shot failed twice is not tried by the clock again
 * (issue #546: retries kept the box up). Dropping its held rows (`cover:` and `cover-fails:` + its id) tries it again.
 */
import { held, hold } from '../account/held.js';
import { frontOf } from '../make/critic.js';
import type { CSideEnv } from '../make/capture.js';

export interface CoversEnv extends CSideEnv { DB?: D1Database; R2?: R2Bucket }
export interface Covered { shot: string[]; failed: string[]; left: number; down?: string }

/** Pages shot in one tick, one after another in one box (the box's name picks its container): each one load, a few seconds. */
export const COVERS_PER_TICK = 12;
/** A page is shot once it has stood this long: a make still running gives it its own look's front first. */
export const SETTLED_MS = 5 * 60_000;
/** A page whose shot failed waits this long before it is tried again. */
const FAILED_S = 7 * 24 * 3600;
/** A page the box could not play in COVER_MS (a heavy WebGL page in a box with no GPU) waits a day, so it does not block every tick. */
const SLOW_S = 24 * 3600;
/** The most of a page's own files sent with it, as base64, so the request stays well under the box's body limit (cside/box/server.mjs MAX_BODY, 24 MB) with room for the page. */
const FILES_BYTES = 5_000_000;
/** A page whose shot failed this many times, a day or a week apart, is not tried again by the clock. */
export const GIVE_UP_AFTER = 2;
const FOREVER_S = 100 * 365 * 24 * 3600;
export const COVER_NAME = 'look-front.jpg';
/** A box asleep wakes in up to a minute (cside/src/index.ts), then plays the page for about fifteen seconds. */
export const COVER_MS = 90_000;

const b64 = (bytes: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

/** The page's own files, as the look inlines them; pictures the look made are not the page's. */
export async function filesOf(r2: R2Bucket, id: string): Promise<{ name: string; base64: string; type?: string }[]> {
  const listed = (await r2.list({ prefix: `pages/${id}/assets/` })).objects.filter((o) => !/^look-/.test(o.key.split('/').pop()!));
  const out: { name: string; base64: string; type?: string }[] = [];
  let bytes = 0;
  for (const o of listed) {
    if ((bytes += Math.ceil(o.size / 3) * 4) > FILES_BYTES) break;
    const got = await r2.get(o.key);
    if (got) out.push({ name: o.key.split('/').pop()!, base64: b64(new Uint8Array(await got.arrayBuffer())), ...(got.httpMetadata?.contentType ? { type: got.httpMetadata.contentType } : {}) });
  }
  return out;
}

/** Counts a failed shot against the page and holds it `wait` seconds, or for good once it has failed GIVE_UP_AFTER times. */
async function failed(db: D1Database, id: string, wait: number, now: number): Promise<void> {
  const n = ((await held<number>(db, 'cover-fails:' + id, now)) ?? 0) + 1;
  await hold(db, 'cover-fails:' + id, n, FOREVER_S, now);
  await hold(db, 'cover:' + id, n, n >= GIVE_UP_AFTER ? FOREVER_S : wait, now);
}

/** Shoots up to `n` kept pages that have no cover and keeps each front as its cover. */
export async function coverMissing(env: CoversEnv, n = COVERS_PER_TICK, now = Date.now()): Promise<Covered> {
  const done: Covered = { shot: [], failed: [], left: 0 };
  if (!env.CSIDE || !env.DB || !env.R2) return done;
  const db = env.DB, r2 = env.R2;
  let stop = false;
  const rows = (await db.prepare('SELECT id FROM pages WHERE cover IS NULL AND hidden_at IS NULL AND disabled_at IS NULL AND made_at <= ? ORDER BY made_at DESC').bind(now - SETTLED_MS).all<{ id: string }>()).results;
  for (const { id } of rows) {
    if (await held(db, 'cover:' + id, now)) continue;
    if (stop || done.shot.length + done.failed.length >= n) { done.left++; continue; }
    const html = await (await r2.get(`pages/${id}/index.html`))?.text();
    let front: string | null = null;
    // A box that did not answer (asleep, starting, busy) is no fault of the page: nothing is held, the tick stops and says why.
    try { front = html ? await frontOf(env, 'covers', html, await filesOf(r2, id), COVER_MS) : null; } catch (e) {
      done.down = (e as Error).message; stop = true;
      if (/timeout/i.test(done.down)) { done.failed.push(id); await failed(db, id, SLOW_S, now); } else done.left++;
      continue;
    }
    if (!front) {
      // The box goes on with a load it was not answered for, so the next page would only wait behind it: the rest wait a tick.
      done.failed.push(id); await failed(db, id, FAILED_S, now);
      stop = true; continue;
    }
    await r2.put(`pages/${id}/assets/${COVER_NAME}`, Uint8Array.from(atob(front), (c) => c.charCodeAt(0)), { httpMetadata: { contentType: 'image/jpeg' } });
    await db.prepare('UPDATE pages SET cover = ? WHERE id = ? AND cover IS NULL').bind(COVER_NAME, id).run();
    done.shot.push(id);
  }
  return done;
}
