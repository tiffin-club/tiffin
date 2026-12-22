import { personOf } from '../account/auth.js';

/*
 * A person's own signals (migrations/0046_signals.sql; owner 2026-12-20, Phase 3): what they read, which plays of their
 * own pages they saw, how much each page drew them and where they left off. Kept per person, not per browser, so a second
 * device does not show old works as new. The device works the numbers out (web/src/signals.ts); the server keeps them as
 * sent, checked only for shape, and never reads them for anyone else. DELETE wipes a page's signal or all of them.
 */
export interface SignalsEnv { DB?: D1Database }
export interface Signal { page: string; read_at: number | null; used: number | null; w: number; w_at: number | null; h: number | null; left_at: number | null; done: boolean }

const PAGE = /^(?:weather|[tf]-[a-z0-9-]{1,48}(?:\.[1-9]\d?)?|pg_[a-z0-9]{12,32})$/;
const MAX = 2000;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const at = (v: unknown, now: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 1.5e12 && v <= now + 6e4 ? Math.round(v) : null);
const int = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null);

type Row = { page_id: string; read_at: number | null; used: number | null; w: number; w_at: number | null; h: number | null; left_at: number | null; done: number };
const out = (r: Row): Signal => ({ page: r.page_id, read_at: r.read_at, used: r.used, w: r.w, w_at: r.w_at, h: r.h, left_at: r.left_at, done: r.done === 1 });

/** One page's signal as sent, or null when it says nothing that can be kept. */
export function signalOf(b: Record<string, unknown>, now = Date.now()): Omit<Signal, 'done'> & { done: boolean | null } | null {
  const page = String(b.page ?? '');
  if (!PAGE.test(page)) return null;
  // A weight counts only with the time it was given; a device's copy with no weight yet sends w 0 and no w_at, and says nothing of it.
  const given = b.w_at !== null && b.w_at !== undefined;
  const w = given && typeof b.w === 'number' && Number.isFinite(b.w) ? Math.max(-50, Math.min(50, Math.round(b.w * 1000) / 1000)) : null;
  const s = { page, read_at: at(b.read_at, now), used: int(b.used, 0, 1e9), w: w ?? 0, w_at: w === null ? null : at(b.w_at, now), h: int(b.h, 0, 23), left_at: at(b.left_at, now), done: typeof b.done === 'boolean' ? b.done : null };
  if (given && s.w_at === null) return null;
  return s.read_at === null && s.used === null && w === null && s.left_at === null && s.done === null ? null : s;
}

export async function signals(request: Request, env: SignalsEnv): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== '/api/signals') return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  const p = await personOf(request, env.DB);
  if (request.method === 'GET') {
    if (!p) return json({ signals: [] });
    const rows = (await env.DB.prepare(`SELECT page_id, read_at, used, w, w_at, h, left_at, done FROM signals WHERE person_id = ? ORDER BY COALESCE(left_at, w_at, read_at) DESC LIMIT ${MAX}`).bind(p.id).all<Row>()).results;
    return json({ signals: rows.map(out) });
  }
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  if (request.method === 'POST') {
    const b = (await request.json().catch(() => null)) as { signals?: unknown } | null;
    const list = Array.isArray(b?.signals) ? b!.signals.slice(0, 50) : [];
    const now = Date.now(), ok = list.flatMap((x) => { const s = x && typeof x === 'object' ? signalOf(x as Record<string, unknown>, now) : null; return s ? [s] : []; });
    if (!ok.length) return json({ error: 'BAD_SIGNAL' }, 400);
    // The first read stays the first, plays seen only grow, a newer weight replaces an older one, and so does a later leaving.
    await env.DB.batch(ok.map((s) => env.DB!.prepare(`INSERT INTO signals (person_id, page_id, read_at, used, w, w_at, h, left_at, done) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (person_id, page_id) DO UPDATE SET
        read_at = COALESCE(MIN(signals.read_at, excluded.read_at), signals.read_at, excluded.read_at),
        used = COALESCE(MAX(signals.used, excluded.used), signals.used, excluded.used),
        w = CASE WHEN excluded.w_at IS NOT NULL AND (signals.w_at IS NULL OR excluded.w_at >= signals.w_at) THEN excluded.w ELSE signals.w END,
        h = CASE WHEN excluded.w_at IS NOT NULL AND (signals.w_at IS NULL OR excluded.w_at >= signals.w_at) THEN COALESCE(excluded.h, signals.h) ELSE signals.h END,
        w_at = CASE WHEN excluded.w_at IS NOT NULL AND (signals.w_at IS NULL OR excluded.w_at >= signals.w_at) THEN excluded.w_at ELSE signals.w_at END,
        done = CASE WHEN excluded.left_at IS NOT NULL AND (signals.left_at IS NULL OR excluded.left_at >= signals.left_at) THEN excluded.done ELSE signals.done END,
        left_at = COALESCE(MAX(signals.left_at, excluded.left_at), signals.left_at, excluded.left_at)`)
      .bind(p.id, s.page, s.read_at, s.used, s.w, s.w_at, s.h, s.left_at, s.done ? 1 : 0)));
    return json({ ok: ok.length });
  }
  if (request.method === 'DELETE') {
    // Dragged away in Mine: the page's signal is forgotten (its weight and hour), what was read stays read.
    const page = url.searchParams.get('page');
    if (page === null) await env.DB.prepare('DELETE FROM signals WHERE person_id = ?').bind(p.id).run();
    else if (PAGE.test(page)) await env.DB.prepare('UPDATE signals SET w = 0, w_at = NULL, h = NULL WHERE person_id = ? AND page_id = ?').bind(p.id, page).run();
    else return json({ error: 'BAD_SIGNAL' }, 400);
    return json({ ok: true });
  }
  return json({ error: 'NOT_FOUND' }, 404);
}
