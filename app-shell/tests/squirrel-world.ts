import { account } from '../src/account/auth.js';
import { profile } from '../src/account/profile.js';
import { squirrel } from '../src/squirrel/routes.js';
import { pages } from '../src/page/bundle.js';
import { d1 } from './d1.js';

/** A signed-in person with a session jar, an in-memory D1 and R2, and the squirrel's routes (tests/squirrel-*.test.ts). */
export const ORIGIN = 'https://staging.tiffin.club';
export function r2() {
  const kept = new Map<string, { bytes: number; type?: string; data: Uint8Array }>();
  const obj = (o: { data: Uint8Array }, range?: { offset: number; length: number }) => { const d = range ? o.data.slice(range.offset, range.offset + range.length) : o.data; return { body: d, size: o.data.length, text: async () => new TextDecoder().decode(d), httpMetadata: {}, arrayBuffer: async () => d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) }; };
  return {
    kept,
    r2: {
      put: async (k: string, v: Uint8Array | string, o?: { httpMetadata?: { contentType?: string } }) => { const data = typeof v === 'string' ? new TextEncoder().encode(v) : v; kept.set(k, { bytes: data.length, type: o?.httpMetadata?.contentType, data }); return {}; },
      head: async (k: string) => { const o = kept.get(k); return o ? { size: o.data.length } : null; },
      get: async (k: string, opt?: { range?: { offset: number; length: number } }) => { const o = kept.get(k); return o ? obj(o, opt?.range) : null; },
      list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), truncated: false }),
      delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
    } as unknown as R2Bucket,
  };
}
export async function world(extra: Record<string, string> = {}) {
  const { db, raw } = d1(), bucket = r2();
  const env = { DB: db, R2: bucket.r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', ...extra };
  const jar = new Map<string, string>();
  const go = async (path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}): Promise<Response> => {
    const h = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), 'content-type': 'application/json', ...headers });
    if (method !== 'GET' && !('x-tiffin' in headers)) h.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method, headers: h, ...(body === undefined ? {} : { body: typeof body === 'string' || body instanceof FormData ? body : JSON.stringify(body) }) });
    if (body instanceof FormData) h.delete('content-type');
    const r = (await account(req, env as never)) ?? (await squirrel(req, env)) ?? (await profile(req, env as never)) ?? (await pages(req, env as never))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me'); await go('/auth/test', 'POST', {}); await go('/api/age', 'POST', { year: 1990 }); await go('/api/join', 'POST', {});
  const person = (raw.prepare('SELECT id FROM people ORDER BY rowid LIMIT 1').get() as { id: string }).id;
  const mint = async (name = 'iPhone 20:40 shortcut'): Promise<string> => ((await (await go('/api/ingest/tokens', 'POST', { name })).json()) as { token: string }).token;
  /** A machine's request: the token alone, no session. */
  const drop = async (path: string, token: string, body: unknown, type = 'application/json'): Promise<Response> => {
    const isForm = body instanceof FormData;
    const req = new Request(ORIGIN + path, { method: 'POST', headers: { authorization: 'Bearer ' + token, ...(isForm ? {} : { 'content-type': type }) }, body: isForm ? body : typeof body === 'string' ? body : JSON.stringify(body) });
    return (await squirrel(req, env))!;
  };
  return { env, db, raw, bucket, go, mint, drop, person };
}
const b64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b));
const pad = (head: number[], n = 64): Uint8Array => { const b = new Uint8Array(n); b.set(head); return b; };
export const JPEG = pad([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
export const JPEG2 = pad([0xff, 0xd8, 0xff, 0xe1, 9, 9, 9]);
export const PNG = pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export const HEIC = pad([0, 0, 0, 0x18, ...[...'ftypheic'].map((c) => c.charCodeAt(0))]);
export const M4A = pad([0, 0, 0, 0x20, ...[...'ftypM4A '].map((c) => c.charCodeAt(0))]);
export const photo = (bytes: Uint8Array, capturedAt: string, more: Record<string, unknown> = {}, type = 'image/jpeg') => ({ capturedAt, photo: { base64: b64(bytes), type }, ...more });
export const voice = (bytes: Uint8Array, capturedAt: string, more: Record<string, unknown> = {}, type = 'audio/mp4') => ({ capturedAt, audio: { base64: b64(bytes), type, ...more } });
/** Today in Seoul at an hour and minute, a minute or more in the past. */
export function seoulAt(h: number, m: number): string {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date(Date.now() - 2 * 864e5));
  return `${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+09:00`;
}
