import { isTwin, type GateEnv } from '../gate.js';

/*
 * How fast the app answers a hand on a real device (web/src/pace.ts), told to a twin alone: times, the build and the kind of device.
 * Whose it is and what they looked at is neither sent nor kept. Kept PACE_DAYS.
 */
export interface PaceEnv extends GateEnv { DB?: D1Database; RELEASE?: string }
export const PACE_DAYS = 30;
const DAY = 86_400_000, MOST = 24, LONGEST = 8000;
const KIND = /^[a-z][a-z ]{0,11}$/, NUMBERS = ['d', 'p', 'g', 's', 'f', 'w', 'n'] as const;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const word = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[^\w .@-]+/g, '').slice(0, max) : '');

/** The moves as they are kept: a known shape and whole numbers, and nothing else that came with them. */
export function movesOf(v: unknown): Record<string, string | number>[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, MOST).flatMap((x: unknown) => {
    const m = x && typeof x === 'object' ? x as Record<string, unknown> : null;
    if (!m || typeof m.m !== 'string' || !KIND.test(m.m)) return [];
    const n = NUMBERS.map((k) => m[k]); if (!n.every((y): y is number => typeof y === 'number' && Number.isFinite(y) && y >= 0 && y < 6e5)) return [];
    return [{ m: m.m, ...Object.fromEntries(NUMBERS.map((k, i) => [k, Math.round(n[i]!)])) }];
  });
}

/** POST /api/pace {build, device, moves}. */
export async function pace(request: Request, env: PaceEnv): Promise<Response | null> {
  if (new URL(request.url).pathname !== '/api/pace') return null;
  if (!env.DB || !isTwin(env)) return json({ error: 'NOT_FOUND' }, 404);
  if (request.method !== 'POST') return json({ error: 'METHOD' }, 405);
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const text = await request.text(); if (text.length > LONGEST) return json({ error: 'TOO_LONG' }, 413);
  const b = ((): { build?: unknown; device?: unknown; moves?: unknown } | null => { try { return JSON.parse(text) as { moves?: unknown } | null; } catch { return null; } })();
  const moves = movesOf(b?.moves); if (!moves.length) return json({ error: 'BAD_PACE' }, 400);
  await env.DB.prepare('INSERT INTO paces (at, release, build, device, moves) VALUES (?, ?, ?, ?, ?)').bind(Date.now(), env.RELEASE ?? null, word(b?.build, 40), word(b?.device, 60), JSON.stringify(moves)).run();
  return json({ ok: moves.length });
}

export const forgetPaces = async (db: D1Database, now = Date.now()): Promise<void> => { await db.prepare('DELETE FROM paces WHERE at < ?').bind(now - PACE_DAYS * DAY).run(); };
