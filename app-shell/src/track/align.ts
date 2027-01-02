import { personOf } from '../account/auth.js';
import { CADENCES, subjectOf, trackKey, type Cadence } from './track.js';
import { nextKeep, storedUpkeep, upkeepOf, type Upkeep } from './upkeep.js';
import { roomForTiffin, type QuotaEnv } from './quota.js';
import { ANY_PLACE, placeOf, type InPlace } from '../page/place.js';

/*
 * A tiffin is the curator's board for one of a person's tracks (like a channel, its pages like threads).
 * How it grows is not fixed in code: some tiffins keep one page up to date, some add a page at a time like a catalog,
 * some both. That is judged by the agent, so it is agreed with the person, not assumed: the curator asks, the person
 * answers (in the app, or from inside a page), and the curator writes down how it will keep the tiffin (upkeep).
 * Whichever agent keeps it next (tiffin's own, or the person's Claude, ChatGPT, Gemini…) reads that and goes on.
 */
export interface AlignEnv { DB?: D1Database; PLACE?: string }
/** A tiffin with its upkeep contract, who kept it last, and when tiffin's agent keeps it next (null: not agreed yet). */
export interface Tiffin { id: string; subject: string; field: string | null; cadence: Cadence; upkeep: Upkeep | null; keptBy: string | null; keptAt: number | null; next: number | null }
type TiffinRow = Omit<Tiffin, 'upkeep' | 'keptBy' | 'keptAt' | 'next'> & { upkeep: string | null; kept_by: string | null; kept_at: number | null };
const tiffinOf = ({ kept_by, kept_at, ...r }: TiffinRow): Tiffin => {
  const upkeep = storedUpkeep(r.upkeep);
  return { ...r, upkeep, keptBy: kept_by, keptAt: kept_at, next: nextKeep({ upkeep, cadence: r.cadence, keptAt: kept_at }) };
};
export interface Line { who: 'curator' | 'person'; text: string; page: string | null; state: string | null; at: number }

const MAX_LINE = 1000;
const line = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s && s.length <= MAX_LINE ? s : null;
};
const newId = (): string => 'tr_' + Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('');
const COLS = 'id, subject, field, cadence, upkeep, kept_by, kept_at';

/**
 * The person's tiffin, by its id or by its subject (found however it is written, or made). Making a page into a
 * subject is not asking for it again, so it is never counted as asked. One of another place is NOT_FOUND; one found or made
 * by its subject is always in a place, so ANY_PLACE finds by id alone.
 */
export async function tiffinFor(db: D1Database, personId: string, by: { id?: unknown; subject?: unknown; field?: unknown }, place: InPlace, env: QuotaEnv = {}): Promise<Tiffin | { error: string }> {
  if (typeof by.id === 'string' && by.id) {
    const r = await db.prepare(`SELECT ${COLS} FROM tracks WHERE id = ? AND person_id = ? AND place = COALESCE(?, place)`).bind(by.id, personId, place).first<TiffinRow>();
    return r ? tiffinOf(r) : { error: 'NOT_FOUND' };
  }
  const subject = subjectOf(by.subject);
  if (!subject || place === ANY_PLACE) return { error: 'BAD_SUBJECT' };
  const key = trackKey(place, subject);
  const field = typeof by.field === 'string' ? subjectOf(by.field) : null;
  if (!(await roomForTiffin(db, personId, key, env))) return { error: 'TIFFIN_LIMIT' };
  const now = Date.now();
  const [, kept] = await db.batch<TiffinRow>([
    db.prepare('INSERT INTO tracks (id, person_id, key, subject, field, made_at, asked_at, place) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (person_id, key) DO NOTHING').bind(newId(), personId, key, subject, field, now, now, place),
    db.prepare(`SELECT ${COLS} FROM tracks WHERE person_id = ? AND key = ?`).bind(personId, key)]);
  return tiffinOf(kept!.results[0]!);
}

/** Adds a line to a tiffin's alignment. The tiffin must be the person's. */
export async function say(db: D1Database, trackId: string, who: Line['who'], text: string, page: string | null = null, state: string | null = null): Promise<void> {
  await db.prepare('INSERT INTO alignment (track_id, who, text, page_id, state, made_at) VALUES (?, ?, ?, ?, ?, ?)').bind(trackId, who, text, page, state, Date.now()).run();
}

/**
 * What the curator does to align a tiffin: asks the person something, writes down how it will be kept, or changes how
 * often. Any of them, at least one.
 */
export async function align(db: D1Database, personId: string, b: { tiffin?: unknown; subject?: unknown; ask?: unknown; upkeep?: unknown; cadence?: unknown }, place: InPlace): Promise<Tiffin | { error: string }> {
  const t = await tiffinFor(db, personId, b.tiffin !== undefined ? { id: b.tiffin } : { subject: b.subject }, place);
  if ('error' in t) return t;
  const ask = b.ask === undefined ? undefined : line(b.ask);
  if (ask === null) return { error: 'BAD_TEXT' };
  const upkeep = b.upkeep === undefined ? undefined : upkeepOf(b.upkeep);
  if (upkeep && 'error' in upkeep) return upkeep;
  if (b.cadence !== undefined && !CADENCES.includes(b.cadence as Cadence)) return { error: 'BAD_CADENCE' };
  if (ask === undefined && upkeep === undefined && b.cadence === undefined) return { error: 'BAD_TEXT' };
  if (upkeep !== undefined || b.cadence !== undefined) {
    await db.prepare('UPDATE tracks SET upkeep = COALESCE(?, upkeep), cadence = COALESCE(?, cadence) WHERE id = ?').bind(upkeep ? JSON.stringify(upkeep) : null, (b.cadence as string | undefined) ?? null, t.id).run();
  }
  if (ask) await say(db, t.id, 'curator', ask);
  return (await tiffinFor(db, personId, { id: t.id }, place)) as Tiffin;
}

/** A tiffin's alignment, oldest first (the last 50 lines); empty for a tiffin that is not the person's. */
export async function alignmentOf(db: D1Database, personId: string, trackId: string): Promise<Line[]> {
  const rows = (await db.prepare(`SELECT a.who, a.text, a.page_id AS page, a.state, a.made_at AS at FROM alignment a JOIN tracks t ON t.id = a.track_id
    WHERE a.track_id = ? AND t.person_id = ? ORDER BY a.id DESC LIMIT 50`).bind(trackId, personId).all<Line>()).results;
  return rows.reverse();
}

/** The person's tiffins in one place, latest first: how each is kept, how many pages it has, and the curator's question waiting, if any. */
export async function tiffinsOf(db: D1Database, personId: string, place: string): Promise<(Tiffin & { asked: number; pages: number; waiting: string | null })[]> {
  return (await db.prepare(`SELECT t.id, t.subject, t.field, t.cadence, t.upkeep, t.kept_by, t.kept_at, t.asked,
      (SELECT COUNT(*) FROM pages p WHERE p.track_id = t.id AND p.place = t.place) AS pages,
      (SELECT CASE WHEN a.who = 'curator' THEN a.text END FROM alignment a WHERE a.track_id = t.id ORDER BY a.id DESC LIMIT 1) AS waiting
    FROM tracks t WHERE t.person_id = ? AND t.place = ? ORDER BY t.asked_at DESC, t.rowid DESC`).bind(personId, place).all<TiffinRow & { asked: number; pages: number; waiting: string | null }>()).results
    .map((r) => ({ ...tiffinOf(r), asked: r.asked, pages: r.pages, waiting: r.waiting }));
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** The app's tiffin routes: the person's tiffins, and the alignment of one. Null for anything else. */
export async function tiffins(request: Request, env: AlignEnv): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const one = path.match(/^\/api\/tiffins\/(tr_[a-z0-9]{12,32})\/align$/);
  if (path !== '/api/tiffins' && !one) return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  if (request.method === 'POST' && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  if (!one) return request.method === 'GET' ? json({ tiffins: await tiffinsOf(env.DB, p.id, placeOf(env)) }) : json({ error: 'NOT_FOUND' }, 404);
  const t = await tiffinFor(env.DB, p.id, { id: one[1] }, placeOf(env));
  if ('error' in t) return json(t, 404);
  if (request.method === 'GET') return json({ ...t, lines: await alignmentOf(env.DB, p.id, t.id) });
  if (request.method !== 'POST') return json({ error: 'NOT_FOUND' }, 404);
  const text = line(((await request.json().catch(() => ({}))) as { text?: unknown }).text);
  if (!text) return json({ error: 'BAD_TEXT' }, 400);
  await say(env.DB, t.id, 'person', text);
  return json({ ok: true });
}
