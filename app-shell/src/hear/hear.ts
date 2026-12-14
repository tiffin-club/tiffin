import { personOf } from '../account/auth.js';
import { randomId } from '../account/google.js';
import { hold, take } from '../account/held.js';

/*
 * Hearing the person in the talk (the owner 12-13): speech becomes words on ElevenLabs' servers (Scribe, realtime), never in
 * the browser. The app holds the microphone button; this worker gives it a single-use token, and the app streams the
 * audio to Scribe itself with it, so the API key never leaves the server.
 *
 * Hearing costs money, so a person has seconds a day (HEAR_DAY_SECONDS, the owner: 100 minutes) and a hold has a most
 * (HEAR_HOLD_SECONDS, the owner: one minute). The worker never hears the audio, so a token keeps its whole hold against the
 * day when it is given, ElevenLabs closes the session at that hold (max_session_duration_seconds), and the app says
 * afterwards how long it really held: what it did not use is given back, once. With no key or no day set, there is no
 * hearing, and the app shows no microphone.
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

interface Held { person: string; day: string; seconds: number }

export async function hear(request: Request, env: HearEnv, fetcher: typeof fetch = fetch): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path !== '/api/hear' && path !== '/api/hear/done' && path !== '/api/hear/log') return null;
  const perDay = seconds(env.HEAR_DAY_SECONDS), most = seconds(env.HEAR_HOLD_SECONDS) || 60;
  const db = env.DB;
  if (!db || !env.ELEVENLABS_API_KEY || !perDay) return json({ error: 'NOT_HERE' }, 404);
  if (path === '/api/hear' && request.method === 'GET') return json({ ok: true });
  if (request.method !== 'POST') return json({ error: 'NOT_HERE' }, 405);
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, db);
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
    const used = Math.min(h.seconds, Math.max(0, Math.ceil(Number(b.seconds) || 0)));
    if (used < h.seconds) await add(db, p.id, h.day, used - h.seconds);
    return json({ ok: true });
  }

  // The whole hold is kept first, in one step, so two holds at once cannot both take the last minute.
  const d = day();
  const after = await add(db, p.id, d, most);
  const over = Math.max(0, after - perDay);
  const grant = most - over;
  if (grant <= 0) { await add(db, p.id, d, -most); return json({ error: 'HEAR_LIMIT' }, 429); }
  if (over) await add(db, p.id, d, -over);

  // A key pasted with a space or a line break at its end makes the request throw before it leaves: the key is used trimmed.
  let thrown = '';
  const r = await fetcher(`${API}/v1/single-use-token/realtime_scribe?max_session_duration_seconds=${grant}`, { method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY.trim() } }).catch((e: unknown) => { thrown = e instanceof Error ? e.message.slice(0, 120) : 'threw'; return null; });
  const token = r?.ok ? ((await r.json().catch(() => ({}))) as { token?: unknown }).token : null;
  if (typeof token !== 'string' || !token) {
    await add(db, p.id, d, -grant);
    // What ElevenLabs said (its status and the reason it gives, never the key) goes to the log and back to the app.
    const why = r ? ((await r.text().catch(() => '')).slice(0, 200)) : `no answer: ${thrown}`;
    console.error(JSON.stringify({ level: 'warn', event: 'hear.token_failed', status: r?.status ?? 0, why }));
    return json({ error: 'HEAR_DOWN', upstream: r?.status ?? 0, why }, 502);
  }
  const id = randomId(12);
  await hold(db, 'hear:' + id, { person: p.id, day: d, seconds: grant } satisfies Held, SETTLE_S);
  const q = new URLSearchParams({ model_id: SCRIBE.model, token, audio_format: SCRIBE.format, commit_strategy: 'vad' });
  return json({ id, seconds: grant, rate: SCRIBE.rate, url: `wss://api.elevenlabs.io/v1/speech-to-text/realtime?${q}` });
}
