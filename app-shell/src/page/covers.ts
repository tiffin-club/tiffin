/*
 * Every kept page has a picture for its card. A page made by the house's make gets its look's front when it is made
 * (src/page/make.ts coverFromLook); a page kept another way (a briefing, the keeper's next page, a connected app, a page
 * kept before that) has none. Each tick of the clock shoots a few of those the same way (src/make/critic.ts frontOf) and
 * keeps the front as their cover. Only where a cover is still missing, so it can run any number of times; a page its shot
 * fails is left for a week, not tried every tick, and a page whose shot failed twice is not tried by the clock again
 * (issue #546: retries kept the box up). Dropping its held rows (`cover:` and `cover-fails:` + its id) tries it again.
 */
import { NO_DRAFT } from '../carried/visit.js';
import { nextAsset } from './next.js';
import { drop, held, hold } from '../account/held.js';
import { frontOf } from '../make/critic.js';
import type { CSideEnv } from '../make/capture.js';
import type { LookFile } from '../make/box.js';
import { TEST_DOMAIN } from '../gate.js';
import { DARK_NAME } from './shots.js';
import { bytesOf, keepShot, versionsOf } from './versions.js';

export interface CoversEnv extends CSideEnv { DB?: D1Database; R2?: R2Bucket; PLACE?: string }
export interface Covered { shot: string[]; failed: string[]; left: number; down?: string }

/** Pages shot in one tick, one after another in one box (the box's name picks its container): each one load, a few seconds.
 *  Thirty: a person's whole Mine of pages with no picture in one tick, not a day of ticks (owner 12-21, "1시간 이내로 다 찍어"). */
export const COVERS_PER_TICK = 30;
/** A page is shot once it has stood this long: a make still running gives it its own look's front first. */
export const SETTLED_MS = 5 * 60_000;
/** A page whose shot failed waits this long before it is tried again. */
const FAILED_S = 7 * 24 * 3600;
/** A page the box could not play in COVER_MS (a heavy WebGL page in a box with no GPU) waits a day, so it does not block every tick. */
const SLOW_S = 24 * 3600;
/** The most of a page's own files sent with it: under what the box takes (src/make/box.ts RAW_MAX), with room for the page. */
const FILES_BYTES = 40_000_000;
/** A page whose shot failed this many times, a day or a week apart, is not tried again by the clock. */
export const GIVE_UP_AFTER = 2;
const FOREVER_S = 100 * 365 * 24 * 3600;
/** The cover's name: the front at 1.5 s (critic.ts frontOf), shot in the box Focus tells a page (FOCUS_BOX), so its card and its first frame in Focus match (12-20). */
export const COVER_NAME = 'tiffin-front.jpg';
/** The names tiffin's covers had before: with no box (look-front), then at 6 s, the back of a page that tells on (front-focus,
 *  KINETIC ZERO). Shot again, a few a tick. A name an uploader chose is never one of them. */
export const OLD_COVERS = ['look-front.jpg', 'front-focus.jpg'] as const;
/** How a front is kept, with the box it was shot in: the whole width (FOCUS_BOX), which one from before does not say (widen). */
export const FRONT_AS = { httpMetadata: { contentType: 'image/jpeg' }, customMetadata: { box: 'wide' } };
/** Puts a front tiffin shot as the page's cover. The one a dark phone was shown is of the screen before, so it goes: the clock
 *  shoots it again where it does (dark.ts), and this one answers for both until then. */
export const putFront = async (r2: R2Bucket, id: string, front: Uint8Array): Promise<void> => {
  await Promise.all([r2.put(`pages/${id}/assets/${COVER_NAME}`, front, FRONT_AS), r2.delete(`pages/${id}/assets/${DARK_NAME}`)]);
};
/*
 * A page changed since tiffin shot its cover keeps that picture until its look shoots the new one (checks.ts), or the clock does
 * once it has settled: a page changed ten times is shot once.
 */
const oldKey = (id: string): string => 'cover-old:' + id;
export const frontIsOld = (db: D1Database, id: string): Promise<void> => hold(db, oldKey(id), 1, FOREVER_S, Date.now());
export const frontIsNow = (db: D1Database, id: string): Promise<void> => drop(db, oldKey(id));
/** Whether a page has no cover, or one tiffin shot of it as it was. */
export const wantsFront = async (db: D1Database, id: string): Promise<boolean> => {
  const p = await db.prepare('SELECT cover FROM pages WHERE id = ?').bind(id).first<{ cover: string | null }>();
  return !!p && (p.cover === null || (p.cover === COVER_NAME && (await held(db, oldKey(id), Date.now())) !== null));
};
/** A cover tiffin shot (or none yet): shot again when the page's first screen changes; any other name is the uploader's and stays. */
export const shotByTiffin = (cover: string | null): boolean => cover === null || cover === COVER_NAME || (OLD_COVERS as readonly string[]).includes(cover);
/**
 * The box Focus tells a page on a phone (web/src/Pages.tsx measure): the island at the top, the way
 * out at the foot on the left and the air above it, and the whole width (owner 12-20: "왜 화면이 전채에서 작아지는가": the card and Focus must be the same work).
 */
export const FOCUS_BOX = { top: 59, right: 0, bottom: 110, left: 0 } as const;
/** A page's html, told the Focus box from its first frame, as the bridge tells it in the app. */
export function inFocusBox(html: string): string {
  const b = FOCUS_BOX, css = `<style data-tiffin="box">:root{--tf-safe-top:${b.top}px;--tf-safe-right:${b.right}px;--tf-safe-bottom:${b.bottom}px;--tf-safe-left:${b.left}px;--tf-top:${b.top}px}</style>`;
  const head = html.match(/<head[^>]*>/i);
  return head?.index !== undefined ? html.slice(0, head.index + head[0].length) + css + html.slice(head.index + head[0].length) : css + html;
}
/** A box asleep wakes in up to WAKES_MS (cside/src/index.ts), then plays the page: about fifteen seconds, far longer for heavy 3D. Under what the pool lets a load take (cside/src/pool.ts LOAD_MS). */
export const COVER_MS = 120_000;

/** The page's own files as the look takes them, each read from R2 only as it is sent; pictures the look made are not the page's. */
export async function filesOf(r2: R2Bucket, id: string, /** With a change's own files over the page's (src/page/next.ts). */ next: string | null = null): Promise<(LookFile & { read: () => Promise<Uint8Array> })[]> {
  const out: (LookFile & { read: () => Promise<Uint8Array> })[] = [], had = new Set<string>();
  let bytes = 0;
  for (const under of [...(next ? [nextAsset(id, next, '')] : []), `pages/${id}/assets/`]) {
    for (let cursor: string | undefined, more = true; more;) {
      const l = await r2.list({ prefix: under, include: ['httpMetadata'], ...(cursor ? { cursor } : {}) });
      for (const o of l.objects) {
        if (/^(?:look-|tiffin-front|tiffin-slide-)/.test(o.key.split('/').pop()!) || had.has(o.key.slice(under.length))) continue;
        had.add(o.key.slice(under.length));
        if ((bytes += o.size) > FILES_BYTES) return out;
        const type = o.httpMetadata?.contentType;
        out.push({ name: o.key.slice(under.length), size: o.size, ...(type ? { type } : {}), read: async () => {
          const got = await r2.get(o.key);
          if (!got) throw new Error(`${o.key} is gone`);
          return new Uint8Array(await got.arrayBuffer());
        } });
      }
      more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
    }
  }
  return out;
}

/** Counts a failed shot against the page and holds it `wait` seconds, or for good once it has failed GIVE_UP_AFTER times. */
async function failed(db: D1Database, id: string, wait: number, now: number): Promise<void> {
  const n = ((await held<number>(db, 'cover-fails:' + id, now)) ?? 0) + 1;
  await hold(db, 'cover-fails:' + id, n, FOREVER_S, now);
  await hold(db, 'cover:' + id, n, n >= GIVE_UP_AFTER ? FOREVER_S : wait, now);
}

/** The waits, one after another, of a page the box failed for reasons not its own: an hour, then six, then a day. */
export const BOX_WAIT_S = [3600, 6 * 3600, 24 * 3600] as const;
/**
 * A page the box did not play, and not because the page ran out of its time: a box that was down, or would not take the
 * page. It waits (`waitKey`), longer each time, and is never given up for the box's fault; its count starts again once
 * the box plays it (boxPlayed). Without the wait the clock asked for the same page again at every tick, waking a box
 * every half hour for as long as the box kept failing it.
 */
export async function boxFailed(db: D1Database, page: string, waitKey: string, now: number): Promise<void> {
  const n = ((await held<number>(db, 'box-fails:' + page, now)) ?? 0) + 1;
  await hold(db, 'box-fails:' + page, n, 30 * 86_400, now);
  await hold(db, waitKey, n, BOX_WAIT_S[Math.min(n, BOX_WAIT_S.length) - 1]!, now);
}
/** The box played the page: its next wait starts again at the first. */
export async function boxPlayed(db: D1Database, page: string): Promise<void> { await drop(db, 'box-fails:' + page); }

/** Not one whose look is on its way, which shoots its first screen too: due, or due once its ten minutes are over (byitself.ts). */
const LOOKED_AT_SOON = "NOT EXISTS (SELECT 1 FROM page_checks c WHERE c.page_id = p.id AND c.state = 'waiting' AND c.next IS NULL) AND NOT EXISTS (SELECT 1 FROM lounge_auto a WHERE a.page_id = p.id AND a.state = 'goes')";
/** Shoots up to `n` kept pages that have no cover, or whose cover is of the page as it was, and keeps each front as its cover. */
export async function coverMissing(env: CoversEnv, n = COVERS_PER_TICK, now = Date.now()): Promise<Covered> {
  const done: Covered = { shot: [], failed: [], left: 0 };
  if (!env.CSIDE || !env.DB || !env.R2) return done;
  const db = env.DB, r2 = env.R2;
  let stop = false;
  // A person's pages before a test person's (TEST_DOMAIN): the release's runs upload the same fixtures many times a day,
  // and newest first gave them the covers' share before anyone's own pages (staging 12-21: 53 of them ahead of 29).
  const rows = (await db.prepare(`SELECT p.id FROM pages p LEFT JOIN people pe ON pe.id = p.made_by WHERE (p.cover IS NULL OR p.cover IN (?, ?) OR (p.cover = ? AND p.updated_at <= ? AND EXISTS (SELECT 1 FROM held h WHERE h.key = 'cover-old:' || p.id))) AND ${LOOKED_AT_SOON} AND ${NO_DRAFT} AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.made_at <= ? ORDER BY p.cover IS NOT NULL, COALESCE(pe.email LIKE ?, 0), p.made_at DESC`).bind(...OLD_COVERS, COVER_NAME, now - SETTLED_MS, now - SETTLED_MS, '%@' + TEST_DOMAIN).all<{ id: string }>()).results;
  for (const { id } of rows) {
    if (await held(db, 'cover:' + id, now)) continue;
    if (stop || done.shot.length + done.failed.length >= n) { done.left++; continue; }
    const html = await (await r2.get(`pages/${id}/index.html`))?.text();
    let front: string | null = null;
    // A box that did not answer (asleep, starting, busy) is no fault of the page: it is not given up, only waited for longer
    // each time, so the same page does not wake a box at every tick while the box keeps failing it.
    try { front = html ? await frontOf(env, 'covers', inFocusBox(html), await filesOf(r2, id), COVER_MS, true) : null; } catch (e) {
      done.down = (e as Error).message; stop = true;
      if (/timeout/i.test(done.down)) { done.failed.push(id); await failed(db, id, SLOW_S, now); } else { await boxFailed(db, id, 'cover:' + id, now); done.left++; }
      continue;
    }
    if (!front) {
      // The box goes on with a load it was not answered for, so the next page would only wait behind it: the rest wait a tick.
      done.failed.push(id); await failed(db, id, FAILED_S, now);
      stop = true; continue;
    }
    await putFront(r2, id, Uint8Array.from(atob(front), (c) => c.charCodeAt(0)));
    await db.prepare('UPDATE pages SET cover = ? WHERE id = ? AND (cover IS NULL OR cover IN (?, ?))').bind(COVER_NAME, id, ...OLD_COVERS).run();
    done.shot.push(id); await boxPlayed(db, id); await frontIsNow(db, id);
  }
  return done;
}

/** First versions shot in one tick, for pages changed before their pictures were kept. */
export const FIRSTS_PER_TICK = 5;
/** Shoots a page's first version where tiffin's picture of it was not kept, for its maker to see beside the page now (web/src/More.tsx). */
export async function firstMissing(env: CoversEnv, at = Date.now()): Promise<Covered> {
  const done: Covered = { shot: [], failed: [], left: 0 };
  if (!env.CSIDE || !env.DB || !env.R2) return done;
  const db = env.DB, r2 = env.R2;
  const rows = (await db.prepare(`SELECT v.page_id AS id FROM page_versions v JOIN pages p ON p.id = v.page_id LEFT JOIN people pe ON pe.id = p.made_by
    WHERE p.cover = ? AND v.shot IS NULL AND p.deleted_at IS NULL AND p.disabled_at IS NULL AND v.version = (SELECT MIN(version) FROM page_versions w WHERE w.page_id = v.page_id)
      AND EXISTS (SELECT 1 FROM page_versions w WHERE w.page_id = v.page_id AND w.html_sha != v.html_sha) AND COALESCE(pe.email, '') NOT LIKE ?
      AND NOT EXISTS (SELECT 1 FROM held h WHERE h.key = 'first:' || v.page_id AND h.expires_at > ?) ORDER BY p.updated_at DESC LIMIT ?`)
    .bind(COVER_NAME, '%@' + TEST_DOMAIN, at, FIRSTS_PER_TICK).all<{ id: string }>()).results ?? [];
  for (const { id } of rows) {
    const all = await versionsOf(db, id), now = all[0]!, first = all[all.length - 1]!;
    const html = await (await bytesOf(r2, id, 'index.html', first.html, now))?.text();
    const files: (LookFile & { read: () => Promise<Uint8Array> })[] = [];
    let bytes = 0;
    for (const [name, f] of Object.entries(first.files)) {
      const o = await bytesOf(r2, id, 'assets/' + name, f, now), b = o ? new Uint8Array(await o.arrayBuffer()) : null;
      if (!b || (bytes += b.byteLength) > FILES_BYTES) break;
      files.push({ name, size: b.byteLength, ...(o!.httpMetadata?.contentType ? { type: o!.httpMetadata.contentType } : {}), read: async () => b });
    }
    let front: string | null = null;
    try { front = html ? await frontOf(env, 'covers', inFocusBox(html), files, COVER_MS) : null; } catch (e) {
      done.down = (e as Error).message;
      // Not the page's fault for certain, but it waits (boxFailed), so the same page never stands before the others tick after tick.
      if (!/timeout/i.test(done.down)) { await boxFailed(db, id, 'first:' + id, at); done.failed.push(id); done.left = rows.length - done.shot.length - 1; return done; }
    }
    if (front) { await keepShot({ DB: db, R2: r2 }, id, first.html, Uint8Array.from(atob(front), (c) => c.charCodeAt(0))); done.shot.push(id); await boxPlayed(db, id); continue; }
    // Tried once: a first version that cannot be shot is not tried again.
    await db.prepare("UPDATE page_versions SET shot = '' WHERE page_id = ? AND version = ?").bind(id, first.version).run();
    done.failed.push(id);
    return done;
  }
  return done;
}

/** Pages looked at in one tick by `widen`, and shot. */
const WIDEN_LOOKED = 60, WIDEN_SHOT = 10;
/**
 * A picture shot while Focus kept the rail's strip clear is shot once more, so the page opens in its picture's very place: only
 * where the page itself reads that edge (the rest stand the same in both), and once. Where the shot fails its picture stays.
 */
export async function widen(env: CoversEnv, at = Date.now()): Promise<Covered> {
  const done: Covered = { shot: [], failed: [], left: 0 };
  if (!env.CSIDE || !env.DB || !env.R2) return done;
  const db = env.DB, r2 = env.R2, seen = (id: string, s = FOREVER_S): Promise<void> => hold(db, 'wide:' + id, 1, s, at);
  const rows = (await db.prepare(`SELECT p.id FROM pages p LEFT JOIN people pe ON pe.id = p.made_by WHERE p.cover = ? AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND COALESCE(pe.email, '') NOT LIKE ?
      AND NOT EXISTS (SELECT 1 FROM held h WHERE h.key = 'wide:' || p.id AND h.expires_at > ?) ORDER BY p.updated_at DESC LIMIT ?`)
    .bind(COVER_NAME, '%@' + TEST_DOMAIN, at, WIDEN_LOOKED).all<{ id: string }>()).results ?? [];
  for (const { id } of rows) {
    if (done.shot.length >= WIDEN_SHOT) break;
    const wide = (await r2.head(`pages/${id}/assets/${COVER_NAME}`))?.customMetadata?.box === FRONT_AS.customMetadata.box;
    const html = wide ? undefined : await (await r2.get(`pages/${id}/index.html`))?.text();
    if (!html?.includes('--tf-safe-right')) { await seen(id); continue; }
    let front: string | null = null;
    try { front = await frontOf(env, 'covers', inFocusBox(html), await filesOf(r2, id), COVER_MS); } catch (e) {
      // The box did not answer, or not in time: the page waits a day, so it never stands before the others tick after tick.
      done.down = (e as Error).message; done.failed.push(id); await seen(id, SLOW_S);
      return done;
    }
    await seen(id);
    if (!front) { done.failed.push(id); return done; }
    await putFront(r2, id, Uint8Array.from(atob(front), (c) => c.charCodeAt(0)));
    done.shot.push(id);
  }
  return done;
}

/** A page just uploaded with no picture of its own: its first screen is shot now, in the Focus box, not on the next tick. */
export async function coverNow(env: CoversEnv, id: string): Promise<boolean> {
  if (!env.CSIDE || !env.DB || !env.R2) return false;
  const html = await (await env.R2.get(`pages/${id}/index.html`))?.text();
  if (!html) return false;
  const front = await frontOf(env, 'covers', inFocusBox(html), await filesOf(env.R2, id), COVER_MS).catch(() => null);
  if (!front) return false;
  await putFront(env.R2, id, Uint8Array.from(atob(front), (c) => c.charCodeAt(0)));
  await env.DB.prepare('UPDATE pages SET cover = ? WHERE id = ? AND cover IS NULL').bind(COVER_NAME, id).run();
  return true;
}
