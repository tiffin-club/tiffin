import { NO_DRAFT } from '../carried/visit.js';
import { held, hold } from '../account/held.js';
import { boxBody } from '../make/box.js';
import { forLook } from '../make/critic.js';
import { filesOf, boxFailed, boxPlayed, type CoversEnv } from './covers.js';

/*
 * A work of slides: a deck, or cards made to be swiped. Its upload says how many there are and the size each is drawn at, and
 * slide n stands alone at the page's address with #n. tiffin shows the one in the middle as it plays, and its neighbours by
 * their pictures, so each is shot once the page is up and again as it changes. A page whose numbers bring up nothing of their
 * own is played as any other: what the upload says is not taken for so.
 */
export const SLIDES_MAX = 40, SIDE_LEAST = 240, SIDE_MOST = 4000;
export interface Slides { count: number; width: number; height: number }
/** As the app is told of them: how many, their size, and what their pictures were shot for. */
export interface SlidesShown { n: number; w: number; h: number; v: number }

export function slidesOf(v: unknown): Slides | null {
  if (typeof v === 'string') try { v = JSON.parse(v); } catch { return null; }
  if (!v || typeof v !== 'object') return null;
  const { count, width, height } = v as Record<string, unknown>, whole = (x: unknown, a: number, b: number): x is number => Number.isInteger(x) && (x as number) >= a && (x as number) <= b;
  return whole(count, 2, SLIDES_MAX) && whole(width, SIDE_LEAST, SIDE_MOST) && whole(height, SIDE_LEAST, SIDE_MOST) && width / height <= 4 && height / width <= 4 ? { count, width, height } : null;
}
export const slideName = (n: number): string => `tiffin-slide-${n}.jpg`;

/** The slides of each of these pages, where they opened by their numbers. */
export async function slidesFor(db: D1Database, ids: readonly string[]): Promise<Map<string, SlidesShown>> {
  const out = new Map<string, SlidesShown>();
  for (let i = 0; i < ids.length; i += 90) {
    const part = ids.slice(i, i + 90);
    for (const r of (await db.prepare(`SELECT page_id, slides, slides_at FROM page_terms WHERE slides_ok = 1 AND slides IS NOT NULL AND page_id IN (${part.map(() => '?').join(',')})`).bind(...part).all<{ page_id: string; slides: string; slides_at: number }>()).results) {
      const s = slidesOf(r.slides); if (s) out.set(r.page_id, { n: s.count, w: s.width, h: s.height, v: r.slides_at });
    }
  }
  return out;
}

/** Whether the numbers bring up slides: `moved` is how much each picture changed from the one before, the first of them with nothing asked. A page that moves by itself moves as much then. */
export function byNumber(moved: readonly (number | null)[]): boolean {
  const [own, ...turns] = moved; if (own == null || !turns.length) return false;
  return turns.filter((m) => m !== null && m > Math.max(.003, own * 2)).length >= turns.length * .8;
}

/** Longest side of a picture, one slide's time to stand, and the most one load may take. */
const PICTURE = 1280, STANDS_MS = 700, OPENS_MS = 1800, LOAD_MS = 100_000, WAKES_MS = 45_000;
const SHOOT = { shot: { qualities: [78, 60, 45], maxChars: 420_000 } };
/** Shoots every slide in one load. Null where the page did not play; throws where the box did not answer. */
async function shoot(env: CoversEnv, id: string, s: Slides): Promise<{ shots: string[]; ok: boolean } | null> {
  const html = await (await env.R2!.get(`pages/${id}/index.html`))?.text(); if (!html) return null;
  const to = (n: number, ms: number): { eval: string } => ({ eval: `(location.hash='#${n}',Promise.race([Promise.all([].filter.call(document.images,function(i){return !i.complete}).map(function(i){return new Promise(function(r){i.onload=i.onerror=r})})),new Promise(function(r){setTimeout(r,3000)})]).then(function(){return new Promise(function(r){setTimeout(r,${ms})})}))` });
  const steps = [to(1, OPENS_MS), SHOOT, { eval: `new Promise(function(r){setTimeout(r,${STANDS_MS})})` }, SHOOT, ...Array.from({ length: s.count - 1 }, (_, i) => [to(i + 2, STANDS_MS), SHOOT]).flat()];
  const sent = boxBody({ loads: [{ html: forLook(html), net: 'work', settleMs: 1500, maxMs: LOAD_MS, compare: true, viewport: { width: s.width, height: s.height, deviceScaleFactor: Math.min(1, PICTURE / Math.max(s.width, s.height)) }, steps }] }, await filesOf(env.R2!, id));
  const r = await env.CSIDE!.fetch('https://cside/load', { method: 'POST', headers: { 'content-type': sent.type, 'x-box': 'covers' }, body: sent.body, signal: AbortSignal.timeout(LOAD_MS + WAKES_MS) });
  if (!r.ok) throw new Error(`C-Side ${r.status}`);
  const o = ((await r.json()) as { outs?: { ok?: boolean; outputs?: unknown[]; seen?: ({ moved?: number | null } | null)[] | null }[] }).outs?.[0], all = (o?.outputs ?? []).filter((_, i) => i % 2 === 1);
  if (!o?.ok || all.length !== s.count + 1 || !all.every((x): x is string => typeof x === 'string')) return null;
  const moved = (o.seen ?? []).map((x) => x?.moved ?? null);
  return { shots: all.slice(1), ok: byNumber(moved.length === all.length ? moved.slice(1) : moved) };
}

/** Shoots the slides of the pages that say they have them and changed since: this one, or the latest few. */
export async function slidesDue(env: CoversEnv, id: string | null = null, n = 4, now = Date.now()): Promise<{ shot: string[]; failed: string[]; down?: string }> {
  const out: { shot: string[]; failed: string[]; down?: string } = { shot: [], failed: [] }; if (!env.CSIDE || !env.DB || !env.R2) return out;
  const db = env.DB, r2 = env.R2, rows = (await db.prepare(`SELECT p.id, p.updated_at, t.slides FROM page_terms t JOIN pages p ON p.id = t.page_id WHERE t.slides IS NOT NULL AND ${NO_DRAFT} AND (t.slides_at IS NULL OR t.slides_at != p.updated_at) AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL${id ? ' AND p.id = ?' : ''} ORDER BY p.updated_at DESC LIMIT 40`).bind(...(id ? [id] : [])).all<{ id: string; updated_at: number; slides: string }>()).results;
  for (const row of rows) {
    if (out.shot.length + out.failed.length >= n) break;
    const s = slidesOf(row.slides), key = `slides:${row.id}:${row.updated_at}`; if (!s || await held(db, key, now)) continue;
    let got: Awaited<ReturnType<typeof shoot>> = null;
    try { got = await shoot(env, row.id, s); } catch (e) {
      out.down = (e as Error).message;
      // Not the page's own time that ran out: the page waits, longer each time, and is not asked for again at the next tick.
      if (!/timeout/i.test(out.down)) { await boxFailed(db, row.id, key, now); break; }
    }
    if (!got) { out.failed.push(row.id); await hold(db, key, 1, 24 * 3600, now); if (out.down) break; continue; }
    if (got.ok) await Promise.all(got.shots.map((b, i) => r2.put(`pages/${row.id}/assets/${slideName(i + 1)}`, Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), { httpMetadata: { contentType: 'image/jpeg' } })));
    await db.prepare('UPDATE page_terms SET slides_at = ?, slides_ok = ? WHERE page_id = ? AND slides = ?').bind(row.updated_at, got.ok ? 1 : 0, row.id, row.slides).run();
    out.shot.push(row.id); await boxPlayed(db, row.id);
  }
  return out;
}
