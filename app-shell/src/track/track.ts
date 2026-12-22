import { personOf } from '../account/auth.js';
import { roomForTiffin, type QuotaEnv } from './quota.js';
import { placeOf } from '../page/place.js';

/*
 * A track: something a person keeps coming back to, through the agents they use (tiffin is the app that
 * helps when someone tracks a thing again and again; the curator's board keeps them on it, and stores are an add-on).
 * Their AI app sees the repeat and hands it to tiffin (keep_track over MCP), or the app keeps one. Asking again is
 * counted, never a second track.
 */
export interface TrackEnv extends QuotaEnv { DB?: D1Database; PLACE?: string }

export const CADENCES = ['daily', 'weekly'] as const;
export type Cadence = (typeof CADENCES)[number];
export interface Track { id: string; subject: string; field: string | null; cadence: Cadence; asked: number }

const MAX = 80;
const tidy = (s: string): string => s.normalize('NFKC').replace(/\s+/g, ' ').trim();

/** The same subject however it is written: case, width and spacing do not make a new track. */
export const keyOf = (subject: string): string => tidy(subject).toLowerCase();

/**
 * The key a tiffin is kept under in its place: Hermes's own begin `hermes:`, so a person's Weather there and their Weather
 * on staging are two tiffins and UNIQUE (person_id, key) holds as it is. A subject that itself reads so on the database's
 * own host ("Hermes: the myth") is set one colon apart, so it is never taken for Hermes's "the myth".
 */
export const trackKey = (place: string, subject: string): string => {
  const key = keyOf(subject);
  return place ? `${place}:${key}` : key.replace(/^:*hermes:/, ':$&');
};

/** A name that credits tiffin as its maker ("From tiffin", "by tiffin", "tiffin") instead of saying what it is about. */
const MAKER = /^(?:(?:made\s+)?by\s+|from\s+)?tiffin$/i;

/**
 * A subject as it is kept, or null when it is not one. The subject is the tiffin's name, so the one rule on it is the
 * basic one: it says what the tiffin is about (Weather, 날씨, Knit happens 🧶), never who made it. Its
 * wording, language and wit stay the maker's.
 */
export function subjectOf(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = tidy(raw);
  return s && [...s].length <= MAX && !MAKER.test(s) ? s : null;
}

const id = (): string => 'tr_' + Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('');

/** Keeps a track for a person, or counts it again: a field or cadence given replaces the old one. */
export async function keepTrack(db: D1Database, personId: string, b: { subject?: unknown; field?: unknown; cadence?: unknown }, place: string, env: QuotaEnv = {}): Promise<[{ track: Track } | { error: string }, number]> {
  const subject = subjectOf(b.subject);
  if (!subject) return [{ error: 'BAD_SUBJECT' }, 400];
  const field = b.field === undefined || b.field === null ? null : subjectOf(b.field);
  if (b.field !== undefined && b.field !== null && !field) return [{ error: 'BAD_FIELD' }, 400];
  if (b.cadence !== undefined && !CADENCES.includes(b.cadence as Cadence)) return [{ error: 'BAD_CADENCE' }, 400];
  const key = trackKey(place, subject);
  if (!(await roomForTiffin(db, personId, key, env))) return [{ error: 'TIFFIN_LIMIT' }, 429];
  const now = Date.now();
  const track = await db.prepare(`INSERT INTO tracks (id, person_id, key, subject, field, cadence, made_at, asked_at, place) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (person_id, key) DO UPDATE SET asked = tracks.asked + 1, asked_at = excluded.asked_at,
      field = COALESCE(?, tracks.field), cadence = COALESCE(?, tracks.cadence)
    RETURNING id, subject, field, cadence, asked`)
    .bind(id(), personId, key, subject, field, (b.cadence as Cadence | undefined) ?? 'daily', now, now, place, field, (b.cadence as Cadence | undefined) ?? null)
    .first<Track>();
  return [{ track: track! }, 200];
}

/** A person's tracks in one place, the one asked for last first. */
export async function tracksOf(db: D1Database, personId: string, place: string): Promise<Track[]> {
  return (await db.prepare('SELECT id, subject, field, cadence, asked FROM tracks WHERE person_id = ? AND place = ? ORDER BY asked_at DESC, rowid DESC').bind(personId, place).all<Track>()).results;
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** The app's track routes; null for anything else. */
export async function tracks(request: Request, env: TrackEnv): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path === '/api/tracks' && request.method === 'GET') {
    const p = env.DB ? await personOf(request, env.DB) : null;
    return p ? json({ tracks: await tracksOf(env.DB!, p.id, placeOf(env)) }) : json({ error: 'SIGN_IN' }, 401);
  }
  if (path === '/api/track' && request.method === 'POST') {
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const p = env.DB ? await personOf(request, env.DB) : null;
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const [body, status] = await keepTrack(env.DB!, p.id, (await request.json().catch(() => ({}))) as Record<string, unknown>, placeOf(env));
    return json(body, status);
  }
  return null;
}
