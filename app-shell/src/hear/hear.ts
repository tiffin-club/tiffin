import { personOf } from '../account/auth.js';
import { randomId } from '../account/google.js';
import { hold, take } from '../account/held.js';
import { tvPerson } from '../tv/tv.js';

/*
 * Hearing the person in the talk: speech becomes words on ElevenLabs' servers (Scribe, realtime), never in
 * the browser. The app holds the microphone button; this worker gives it a single-use token, and the app streams the
 * audio to Scribe itself with it, so the API key never leaves the server.
 *
 * A person has seconds a day (HEAR_DAY_SECONDS) and a hold has a most (HEAR_HOLD_SECONDS). The worker never hears the audio, so a token keeps its whole hold against the
 * day when it is given, ElevenLabs closes the session at that hold (max_session_duration_seconds), and the app says
 * afterwards how long it really held: what it did not use is given back, once. With no key or no day set, there is no
 * hearing, and the app shows no microphone.
 *
 * What the app says it held is its word alone, and the token it has stays good at ElevenLabs for the whole hold whatever
 * is given back (pentest 12-24: a token settled at nothing, over and over, was hearing without end). So two things are
 * the server's own: a hold is never settled below the time that passed since its token was given, and a day has so many
 * holds (holdsADay), given back or not. The most a day can then be heard is those holds at their full length.
 */
export interface HearEnv { DB?: D1Database; ELEVENLABS_API_KEY?: string; HEAR_DAY_SECONDS?: string; HEAR_HOLD_SECONDS?: string }

const API = 'https://api.elevenlabs.io';
/** Scribe's live model; the language is left for it to find, since people mix Korean and English in one breath. */
export const SCRIBE = { model: 'scribe_v2_realtime', format: 'pcm_16000', rate: 16_000 } as const;
/** A token lives 15 minutes at ElevenLabs; what was held is kept a little past that, for the app to settle. */
const SETTLE_S = 20 * 60;

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const day = (now = Date.now()): string => new Date(now).toISOString().slice(0, 10);
const seconds = (v: string | undefined): number => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };

/** Adds `n` seconds (or takes them back, when negative) to a person's day; what the day holds after. */
const add = async (db: D1Database, person: string, d: string, n: number): Promise<number> =>
  (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, ?) ON CONFLICT(key, day) DO UPDATE SET n = MAX(0, n + excluded.n) RETURNING n').bind('hear:' + person, d, n).first<{ n: number }>())?.n ?? 0;

/** `at`: when the token was given, by this worker's clock. */
interface Held { person: string; day: string; seconds: number; at?: number }

/** A day's holds are this many times what the day would be in full holds. */
const HOLDS_FOR_ONE = 4;
/** How many holds a day has, whatever each gave back: the owner's 100 minutes at a minute a hold is 400. */
export const holdsADay = (perDay: number, most: number): number => Math.ceil(perDay / most) * HOLDS_FOR_ONE;

/** One more hold (or one fewer) on a person's day; how many the day has after. Its own key, apart from the day's seconds. */
const count = async (db: D1Database, person: string, d: string, n: 1 | -1): Promise<number> =>
  (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, ?) ON CONFLICT(key, day) DO UPDATE SET n = MAX(0, n + excluded.n) RETURNING n').bind('holds:' + person, d, n).first<{ n: number }>())?.n ?? 0;

export async function hear(request: Request, env: HearEnv, fetcher: typeof fetch = fetch, clock: () => number = Date.now): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path !== '/api/hear' && path !== '/api/hear/done' && path !== '/api/hear/log') return null;
  const perDay = seconds(env.HEAR_DAY_SECONDS), most = seconds(env.HEAR_HOLD_SECONDS) || 60;
  const db = env.DB;
  if (!db || !env.ELEVENLABS_API_KEY || !perDay) return json({ error: 'NOT_HERE' }, 404);
  if (path === '/api/hear' && request.method === 'GET') return json({ ok: true });
  if (request.method !== 'POST') return json({ error: 'NOT_HERE' }, 405);
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  // A packaged TV (the local .wgt) carries its paired session's bearer token instead of a cookie (src/tv/tv.ts).
  const p = (await personOf(request, db)) ?? await tvPerson(request, { ...env, DB: db });
  if (!p) return json({ error: 'SIGN_IN' }, 401);

  // Where a hold failed in the browser (microphone, token, socket, Scribe's own error), so a phone that hears nothing leaves a trace.
  if (path === '/api/hear/log') {
    const b = (await request.json().catch(() => ({}))) as { stage?: unknown; detail?: unknown };
    const clip = (v: unknown): string => String(v ?? '').slice(0, 120);
    console.error(JSON.stringify({ level: 'warn', event: 'hear.client_failed', stage: clip(b.stage), detail: clip(b.detail), ua: (request.headers.get('user-agent') ?? '').slice(0, 120) }));
    return json({ ok: true });
  }

  if (path === '/api/hear/done') {
    const b = (await request.json().catch(() => ({}))) as { id?: unknown; seconds?: unknown };
    const h = typeof b.id === 'string' ? await take<Held>(db, 'hear:' + b.id) : null;
    if (!h || h.person !== p.id) return json({ ok: true });
    // The longer of what the app says and what the clock saw since the token was given: the app's word alone gives nothing back.
    const passed = typeof h.at === 'number' ? Math.floor((clock() - h.at) / 1000) : h.seconds;
    const used = Math.min(h.seconds, Math.max(0, Math.ceil(Number(b.seconds) || 0), passed));
    if (used < h.seconds) await add(db, p.id, h.day, used - h.seconds);
    return json({ ok: true });
  }

  // The whole hold is kept first, in one step, so two holds at once cannot both take the last minute.
  const d = day(clock());
  // The day's holds first: past them there is no token, however much of the day was given back.
  if (await count(db, p.id, d, 1) > holdsADay(perDay, most)) { await count(db, p.id, d, -1); return json({ error: 'HEAR_LIMIT' }, 429); }
  const after = await add(db, p.id, d, most);
  const over = Math.max(0, after - perDay);
  const grant = most - over;
  if (grant <= 0) { await add(db, p.id, d, -most); await count(db, p.id, d, -1); return json({ error: 'HEAR_LIMIT' }, 429); }
  if (over) await add(db, p.id, d, -over);

  // A key pasted with a space or a line break at its end makes the request throw before it leaves: the key is used trimmed.
  let thrown = '';
  const r = await fetcher(`${API}/v1/single-use-token/realtime_scribe?max_session_duration_seconds=${grant}`, { method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY.trim() } }).catch((e: unknown) => { thrown = e instanceof Error ? e.message.slice(0, 120) : 'threw'; return null; });
  const token = r?.ok ? ((await r.json().catch(() => ({}))) as { token?: unknown }).token : null;
  if (typeof token !== 'string' || !token) {
    await add(db, p.id, d, -grant);
    // A hold that gave no token is not one of the day's.
    await count(db, p.id, d, -1);
    // What ElevenLabs said (its status and the reason it gives, never the key) goes to the log and back to the app.
    const why = r ? ((await r.text().catch(() => '')).slice(0, 200)) : `no answer: ${thrown}`;
    console.error(JSON.stringify({ level: 'warn', event: 'hear.token_failed', status: r?.status ?? 0, why }));
    return json({ error: 'HEAR_DOWN', upstream: r?.status ?? 0, why }, 502);
  }
  const id = randomId(12);
  await hold(db, 'hear:' + id, { person: p.id, day: d, seconds: grant, at: clock() } satisfies Held, SETTLE_S);
  const q = new URLSearchParams({ model_id: SCRIBE.model, token, audio_format: SCRIBE.format, commit_strategy: 'vad' });
  return json({ id, seconds: grant, rate: SCRIBE.rate, url: `wss://api.elevenlabs.io/v1/speech-to-text/realtime?${q}` });
}
