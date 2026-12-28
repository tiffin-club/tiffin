import { personOf } from '../account/auth.js';

/*
 * The talk over an ask (asks.ts) once its first words are said: the lines of the AI that has it, in the order they came, what
 * the person says after them, and what is given with either. An AI's own lines are its word on its work; what the person says
 * reaches that same AI by every way the first words did, and is read by it before anything it sends ends the ask.
 */
/** A picture or a file given with words. `image`: it is shown as it is; anything else by its name. */
export interface Given { n: number; name: string; image?: true; src: string }
/** One line of it. No `app`: the person's own. */
export interface Say { id: number; app?: string; said: string; at: number; files?: Given[] }
/** What the AI asks back, with the answers it can be given in one press. */
export interface Asking { said: string; answers: string[]; at: number }

export const FILES_MOST = 10, FILE_MOST = 10_000_000, ALL_MOST = 25_000_000, ANSWERS_MOST = 2, ANSWER_MAX = 40;
/** The lines of one ask that are kept, the last ones. */
const LINES_MOST = 100;
/** A file opens by its key while its ask is open, and this long after. */
const OPENS_MS = 24 * 60 * 60_000;
const at = (ask: string, n: number): string => `asks/${ask}/${n}`;
interface FileRow { ask_id: string; n: number; say_id: number | null; name: string; type: string; bytes: number; key: string }

const RASTER: readonly [string, (b: Uint8Array) => boolean][] = [
  ['image/png', (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47], ['image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['image/gif', (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46], ['image/webp', (b) => b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45],
];
/** What its bytes are: a picture a browser draws, or a file that is only ever handed over. What it calls itself is not taken for it. */
const typeOf = (b: Uint8Array): string => RASTER.find(([, is]) => is(b))?.[0] ?? 'application/octet-stream';
const nameOf = (name: string): string => [...name.replace(/[\p{C}/\\<>"'`?#%&]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(-80).join('') || 'file';

export interface Gift { name: string; bytes: Uint8Array }
/** What was sent with the words, where any was: `said` is the call's own body, `file` each of the files. */
export async function giftsOf(request: Request): Promise<{ body: Record<string, unknown> | null; gifts: Gift[] } | { error: 'TOO_MANY_FILES' | 'FILE_TOO_BIG' }> {
  if (!/^multipart\/form-data/i.test(request.headers.get('content-type') ?? '')) return { body: await request.json().catch(() => null) as Record<string, unknown> | null, gifts: [] };
  if (Number(request.headers.get('content-length') ?? 0) > ALL_MOST + 1_000_000) return { error: 'FILE_TOO_BIG' };
  const f = await request.formData().catch(() => null); if (!f) return { body: null, gifts: [] };
  const files = (f.getAll('file') as unknown[]).filter((x): x is File => typeof x === 'object' && x !== null && 'arrayBuffer' in x);
  if (files.length > FILES_MOST) return { error: 'TOO_MANY_FILES' };
  if (files.some((x) => x.size > FILE_MOST) || files.reduce((n, x) => n + x.size, 0) > ALL_MOST) return { error: 'FILE_TOO_BIG' };
  let body: Record<string, unknown> | null = null; try { body = JSON.parse(String(f.get('said') ?? 'null')) as Record<string, unknown> | null; } catch { /* Said wrong: nothing was said. */ }
  return { body, gifts: await Promise.all(files.filter((x) => x.size).map(async (x) => ({ name: nameOf(x.name), bytes: new Uint8Array(await x.arrayBuffer()) }))) };
}
/** What stands for the words where only something was given. */
export const wordsFor = (gifts: readonly Gift[]): string => (gifts.length ? (typeOf(gifts[0]!.bytes).startsWith('image/') ? 'With a picture' : 'With a file') : '');

/** Kept with the ask. */
export async function keepGifts(env: { DB: D1Database; R2: R2Bucket }, ask: string, say: number | null, gifts: readonly Gift[]): Promise<void> {
  if (!gifts.length) return;
  const from = ((await env.DB.prepare('SELECT MAX(n) AS n FROM ask_files WHERE ask_id = ?').bind(ask).first<{ n: number | null }>())?.n ?? 0) + 1;
  await Promise.all(gifts.map((g, i) => env.R2.put(at(ask, from + i), g.bytes, { httpMetadata: { contentType: typeOf(g.bytes) } })));
  await env.DB.batch(gifts.map((g, i) => env.DB.prepare('INSERT INTO ask_files (ask_id, n, say_id, name, type, bytes, key) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(ask, from + i, say, g.name, typeOf(g.bytes), g.bytes.byteLength, [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join(''))));
}
/** What was given over the asks that go is gone with them: called before their rows are. `which` picks them, by `?1`. */
export async function forgetGiven(env: { DB: D1Database; R2: R2Bucket }, which: string, by: string): Promise<void> {
  const keys = (await env.DB.prepare(`SELECT ask_id, n FROM ask_files WHERE ask_id IN (SELECT id FROM asks WHERE ${which})`).bind(by).all<{ ask_id: string; n: number }>()).results.map((r) => at(r.ask_id, r.n));
  for (let i = 0; i < keys.length; i += 500) await env.R2.delete(keys.slice(i, i + 500));
}

const givenOf = (f: FileRow): Given => ({ n: f.n, name: f.name, ...(f.type.startsWith('image/') ? { image: true as const } : {}), src: `/api/given/${f.key}/${encodeURIComponent(f.name)}` });
/** The talk of each of these asks, and what was given with its first words. */
export async function saysOf(db: D1Database, ids: readonly string[]): Promise<Map<string, { says: Say[]; files: Given[] }>> {
  if (!ids.length) return new Map();
  const list = JSON.stringify(ids), [lines, files] = await Promise.all([
    db.prepare('SELECT * FROM ask_says WHERE ask_id IN (SELECT value FROM json_each(?)) ORDER BY id').bind(list).all<{ id: number; ask_id: string; app: string | null; said: string; at: number }>(),
    db.prepare('SELECT * FROM ask_files WHERE ask_id IN (SELECT value FROM json_each(?)) ORDER BY n').bind(list).all<FileRow>(),
  ]);
  return new Map(ids.map((id) => [id, {
    files: files.results.filter((f) => f.ask_id === id && f.say_id === null).map(givenOf),
    says: lines.results.filter((l) => l.ask_id === id).map((l) => { const g = files.results.filter((f) => f.say_id === l.id).map(givenOf); return { id: l.id, ...(l.app ? { app: l.app } : {}), said: l.said, at: l.at, ...(g.length ? { files: g } : {}) }; }),
  }]));
}
export async function withSays<A extends { id: string }>(db: D1Database, asks: readonly A[]): Promise<(A & { says?: Say[]; files?: Given[] })[]> {
  const by = await saysOf(db, asks.map((a) => a.id));
  return asks.map((a) => { const t = by.get(a.id)!; return { ...a, ...(t.says.length ? { says: t.says } : {}), ...(t.files.length ? { files: t.files } : {}) }; });
}
/** One more line. An AI that says again what it just said has said nothing more. */
export async function putLine(db: D1Database, ask: string, app: string | null, said: string, now: number): Promise<number | null> {
  const last = app === null ? null : await db.prepare('SELECT app, said FROM ask_says WHERE ask_id = ? ORDER BY id DESC LIMIT 1').bind(ask).first<{ app: string | null; said: string }>();
  if (last && last.app === app && last.said === said) return null;
  const r = await db.prepare('INSERT INTO ask_says (ask_id, app, said, at) VALUES (?, ?, ?, ?) RETURNING id').bind(ask, app, said, now).first<{ id: number }>();
  await db.prepare('DELETE FROM ask_says WHERE ask_id = ?1 AND id <= (SELECT id FROM ask_says WHERE ask_id = ?1 ORDER BY id DESC LIMIT 1 OFFSET ?2)').bind(ask, LINES_MOST).run();
  return r?.id ?? null;
}
/** The one or two answers an AI gives to press, or null where they are not that. None is an answer too: it is then written. */
export function answersIn(v: unknown): string[] | null {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > ANSWERS_MOST) return null;
  const all = v.map((x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : ''));
  return all.every((x) => x && [...x].length <= ANSWER_MAX) ? all : null;
}

/** What the AI that takes an ask is given of it: each file by an address of its own, and what can be read in the answer itself. */
export async function giftsFor(env: { DB: D1Database; R2: R2Bucket }, ask: string, origin: string, most: number): Promise<{ lines: string[]; images: { bytes: Uint8Array; type: string }[] }> {
  const rows = (await env.DB.prepare('SELECT * FROM ask_files WHERE ask_id = ? ORDER BY n').bind(ask).all<FileRow>()).results, images: { bytes: Uint8Array; type: string }[] = [];
  let left = 2 * most;
  for (const r of rows) if (r.type.startsWith('image/') && r.bytes <= Math.min(most, left)) { const o = await env.R2.get(at(ask, r.n)); if (o) { images.push({ bytes: new Uint8Array(await o.arrayBuffer()), type: r.type }); left -= r.bytes; } }
  return { lines: rows.map((r) => origin + givenOf(r).src), images };
}

/** One file, by its key: to the AI that was given its address, while the ask is open and a day after; to the person themself, always. */
export async function given(request: Request, env: { DB?: D1Database; R2?: R2Bucket }): Promise<Response | null> {
  const key = /^\/api\/given\/([a-f0-9]{48})\/[^/]+$/.exec(new URL(request.url).pathname)?.[1];
  if (!key || !env.DB || !env.R2 || (request.method !== 'GET' && request.method !== 'HEAD')) return null;
  const none = new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  const r = await env.DB.prepare('SELECT f.*, k.person_id, k.ended_at FROM ask_files f JOIN asks k ON k.id = f.ask_id WHERE f.key = ?').bind(key).first<FileRow & { person_id: string; ended_at: number | null }>();
  if (!r || (r.ended_at !== null && r.ended_at < Date.now() - OPENS_MS && (await personOf(request, env.DB))?.id !== r.person_id)) return none;
  const o = await env.R2.get(at(r.ask_id, r.n)); if (!o) return none;
  return new Response(request.method === 'HEAD' ? null : await o.arrayBuffer(), { headers: { 'content-type': r.type, 'content-length': String(r.bytes), 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; sandbox", ...(r.type.startsWith('image/') ? {} : { 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(r.name)}` }) } });
}
