import { stripGps } from '../make/gps.js';
import { capturedOf, idOf, seoulDay, sha256 } from './day.js';
import type { Kind } from './types.js';

/*
 * What a shortcut, a vault script or an agent drops in (spec §3-1-2): a photo, a note, a vault document or a voice memo.
 * Each is checked in order (size first, then its bytes against what it says it is), kept once, and put in its day's
 * bucket in Seoul. No model is here: nothing is judged on the way in.
 */
export interface IngestEnv { DB?: D1Database; R2?: R2Bucket; INGEST_DAY_MAX?: string }

export const PHOTO_MAX = 10 * 1024 * 1024;
export const AUDIO_MAX = 8 * 1024 * 1024;
export const AUDIO_MS_MAX = 180_000;
export const TEXT_MAX = 200 * 1024;
export const NOTE_CHARS = 4000;
const REPLAY_MS = 600_000;

export type Fail = { error: string; status: number };
const fail = (error: string, status: number): Fail => ({ error, status });

const PHOTO_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
const AUDIO_TYPES = { 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'audio/x-m4a': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg' } as const;

const ascii = (b: Uint8Array, at: number, s: string): boolean => [...s].every((c, i) => b[at + i] === c.charCodeAt(0));

/** What the bytes are, read from their first bytes: a type tiffin keeps, 'heic' for the iPhone's own format, or null. */
export function sniff(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && ascii(b, 1, 'PNG')) return 'image/png';
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP')) return 'image/webp';
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WAVE')) return 'audio/wav';
  if (ascii(b, 0, 'OggS')) return 'audio/ogg';
  if (ascii(b, 0, 'ID3') || (b[0] === 0xff && (b[1] === 0xfb || b[1] === 0xf3 || b[1] === 0xf2))) return 'audio/mpeg';
  if (ascii(b, 4, 'ftyp')) {
    const brand = String.fromCharCode(...b.slice(8, 12));
    if (/^(heic|heix|hevc|heim|heis|mif1|msf1|avif)$/.test(brand)) return 'heic';
    if (/^(M4A |M4B |mp42|isom|mp41|3gp)/.test(brand)) return 'audio/mp4';
  }
  return null;
}
const sameKind = (said: string, found: string): boolean => found === said || (found === 'audio/mp4' && /^audio\/(mp4|m4a|x-m4a)$/.test(said)) || (found === 'audio/wav' && said === 'audio/x-wav');

function unbase64(s: string): Uint8Array | null {
  const t = s.replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(t)) return null;
  try {
    const bin = atob(t.replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch { return null; }
}

/** The body as fields and one file, from JSON (base64) or a multipart form; the size is checked before it is read. */
async function bodyOf(request: Request, part: 'photo' | 'audio', most: number): Promise<{ f: Record<string, unknown>; bytes: Uint8Array | null; type: string } | Fail> {
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > most * 1.4 + 65_536) return fail('TOO_BIG', 413);
  const ct = request.headers.get('content-type') ?? '';
  if (ct.startsWith('multipart/form-data')) {
    const form = await request.formData().catch(() => null);
    if (!form) return fail('BAD_JSON', 400);
    const file = form.get(part);
    const f: Record<string, unknown> = {};
    for (const [k, v] of form.entries()) if (typeof v === 'string') f[k] = v;
    if (!file || typeof file === 'string') return { f, bytes: null, type: '' };
    if (file.size > most) return fail('TOO_BIG', 413);
    return { f, bytes: new Uint8Array(await file.arrayBuffer()), type: file.type };
  }
  const f = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!f || typeof f !== 'object') return fail('BAD_JSON', 400);
  const m = f[part] as { base64?: unknown; type?: unknown } | undefined;
  if (!m || typeof m.base64 !== 'string') return { f, bytes: null, type: '' };
  if (m.base64.length > most * 1.37 + 16) return fail('TOO_BIG', 413);
  const bytes = unbase64(m.base64);
  if (!bytes) return fail('BAD_TYPE', 400);
  return { f, bytes, type: typeof m.type === 'string' ? m.type.toLowerCase() : '' };
}

type Item = { kind: Kind; source: string; captured: number; caption?: string | null; text?: string | null; path?: string | null; bytes?: Uint8Array; type?: string; ext?: string; idem?: string | null; status?: string; error?: string | null };
export type Kept = { itemId: string; kind: Kind; sha256: string; replay: boolean; status: string };

/** Keeps one item, or answers the one already kept: the same idem in ten minutes, or the same bytes the same day. */
export async function keepItem(env: IngestEnv, person: string, it: Item, now = Date.now()): Promise<Kept | Fail> {
  const db = env.DB!, day = seoulDay(it.captured);
  // A photo is kept without where it was taken (src/make/gps.ts).
  if (it.kind === 'photo' && it.bytes) stripGps(it.bytes);
  const sha = await sha256(it.bytes ?? `${it.kind}\n${it.path ?? ''}\n${it.text ?? ''}`);
  const old = await db.prepare(`SELECT id, status FROM squirrel_items WHERE person_id = ? AND kind = ? AND ((sha256 = ? AND day = ?) OR (idem IS NOT NULL AND idem = ? AND received_at > ?)) ORDER BY received_at LIMIT 1`)
    .bind(person, it.kind, sha, day, it.idem ?? null, now - REPLAY_MS).first<{ id: string; status: string }>();
  if (old) return { itemId: old.id, kind: it.kind, sha256: sha, replay: true, status: old.status };
  const most = Number(env.INGEST_DAY_MAX ?? 200) || 200, utc = new Date(now).toISOString().slice(0, 10);
  const used = (await db.prepare('SELECT n FROM spend WHERE key = ? AND day = ?').bind('ingest:' + person, utc).first<{ n: number }>())?.n ?? 0;
  if (used >= most) return fail('INGEST_LIMIT', 429);
  const id = idOf('it_'), key = it.bytes ? `squirrel/${person}/items/${id}/orig.${it.ext}` : null;
  if (key) {
    if (!env.R2) return fail('NOT_HERE', 404);
    await env.R2.put(key, it.bytes!, { httpMetadata: { contentType: it.type! } });
  }
  const status = it.status ?? 'new';
  await db.batch([
    db.prepare(`INSERT INTO squirrel_items (id, person_id, day, source, kind, captured_at, received_at, caption, text, path, media_key, media_type, media_bytes, sha256, idem, status, error)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, person, day, it.source, it.kind, it.captured, now, it.caption ?? null, it.text ?? null, it.path ?? null, key, it.type ?? null, it.bytes?.length ?? null, sha, it.idem ?? null, status, it.error ?? null),
    db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1').bind('ingest:' + person, utc),
  ]);
  return { itemId: id, kind: it.kind, sha256: sha, replay: false, status };
}

const idemOf = (v: unknown): string | null => (typeof v === 'string' && v.trim() && v.length <= 128 ? v.trim() : null);

/** POST /api/ingest/photo: one JPEG, PNG or WebP of at most 10 MB, with when it was taken and a caption. */
export async function ingestPhoto(request: Request, env: IngestEnv, person: string): Promise<Kept | Fail> {
  const got = await bodyOf(request, 'photo', PHOTO_MAX);
  if ('error' in got) return got;
  if ('personId' in got.f) return fail('BAD_PERSON', 400);
  const captured = capturedOf(got.f.capturedAt);
  if (captured === null) return fail('BAD_CAPTURE', 400);
  if (!got.bytes?.length) return fail('BAD_TYPE', 400);
  if (got.bytes.length > PHOTO_MAX) return fail('TOO_BIG', 413);
  const found = sniff(got.bytes);
  if (found === 'heic' || !found || !(found in PHOTO_TYPES)) return fail('UNSUPPORTED_MEDIA', 415);
  if (got.type && !sameKind(got.type, found)) return fail('BAD_TYPE', 400);
  const caption = typeof got.f.caption === 'string' ? got.f.caption.trim() : '';
  if (caption.length > 500) return fail('BAD_TEXT', 422);
  return keepItem(env, person, { kind: 'photo', source: got.f.source === 'manual' ? 'manual' : 'shortcut_photo', captured, caption: caption || null, bytes: got.bytes, type: found, ext: PHOTO_TYPES[found as keyof typeof PHOTO_TYPES], idem: idemOf(got.f.idem) });
}

/** POST /api/ingest/note: a note of at most 4,000 characters, or a vault document of at most 200 KB with its path in the vault. */
export async function ingestNote(request: Request, env: IngestEnv, person: string): Promise<Kept | Fail> {
  if (Number(request.headers.get('content-length') ?? 0) > TEXT_MAX * 1.2 + 4096) return fail('TOO_BIG', 413);
  const f = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!f || typeof f !== 'object') return fail('BAD_JSON', 400);
  if ('personId' in f) return fail('BAD_PERSON', 400);
  const source = f.source ?? 'shortcut_note';
  if (source !== 'shortcut_note' && source !== 'vault' && source !== 'manual') return fail('BAD_TEXT', 422);
  const captured = capturedOf(f.capturedAt);
  if (captured === null) return fail('BAD_CAPTURE', 400);
  const text = typeof f.text === 'string' ? f.text : '';
  const doc = source === 'vault';
  if (!text.trim() || new TextEncoder().encode(text).length > TEXT_MAX || (!doc && [...text].length > NOTE_CHARS)) return fail('BAD_TEXT', 422);
  let path: string | null = null;
  if (doc) {
    path = typeof f.path === 'string' ? f.path.trim() : '';
    // A path inside the vault only: never absolute, never climbing out.
    if (!path || path.length > 200 || /^([/\\]|[a-z]:)/i.test(path) || /(^|[/\\])\.\.([/\\]|$)/.test(path)) return fail('BAD_TEXT', 422);
  }
  return keepItem(env, person, { kind: doc ? 'doc' : 'note', source, captured, text, path, idem: idemOf(f.idem) });
}

/** What turns a voice memo into words on the server (spec §3-1-3). */
export interface Transcriber { transcribe(audio: { bytes: Uint8Array; type: string; ms?: number }, stop?: AbortSignal): Promise<{ text: string; lang?: string } | null> }

/**
 * None yet, by the owner's choice (Open Decision 1, 2026-12-20): a memo is first turned into words on the phone (the
 * shortcut's Dictate Text sends it as a note); a voice memo sent as audio is kept and waits, marked STT_OFF, for the
 * server's batch transcriber that comes later.
 */
export function transcriberOf(_env: IngestEnv): Transcriber | null { return null; }

/** POST /api/ingest/voice: one memo of at most 8 MB and three minutes, kept as it came. */
export async function ingestVoice(request: Request, env: IngestEnv, person: string): Promise<Kept | Fail> {
  const got = await bodyOf(request, 'audio', AUDIO_MAX);
  if ('error' in got) return got;
  if ('personId' in got.f) return fail('BAD_PERSON', 400);
  const captured = capturedOf(got.f.capturedAt);
  if (captured === null) return fail('BAD_CAPTURE', 400);
  if (!got.bytes?.length) return fail('BAD_TYPE', 400);
  if (got.bytes.length > AUDIO_MAX) return fail('TOO_BIG', 413);
  const ms = Number((got.f.audio as { ms?: unknown } | undefined)?.ms ?? got.f.ms ?? 0);
  if (ms > AUDIO_MS_MAX) return fail('TOO_BIG', 413);
  const found = sniff(got.bytes);
  if (!found || !(found in AUDIO_TYPES)) return fail('UNSUPPORTED_MEDIA', 415);
  if (got.type && !sameKind(got.type, found)) return fail('BAD_TYPE', 400);
  const stt = transcriberOf(env);
  const kept = await keepItem(env, person, { kind: 'voice', source: 'voice', captured, bytes: got.bytes, type: found, ext: AUDIO_TYPES[found as keyof typeof AUDIO_TYPES], idem: idemOf(got.f.idem), status: stt ? 'transcribing' : 'new', error: stt ? null : 'STT_OFF' });
  return kept;
}
