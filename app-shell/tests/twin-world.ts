import { createHash } from 'node:crypto';
import worker, { type Env } from '../src/worker.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';
import { rememberPreview } from '../src/page/previewed.js';

/*
 * The twin as it runs: staging.tiffin.club and hermes.tiffin.club, two Workers on one D1 and one R2, and the same people
 * on both. Requests go through the Worker itself, so a test sees what a browser, an app or a Hermes seat sees.
 */
export const HOSTS = { staging: 'https://staging.tiffin.club', hermes: 'https://hermes.tiffin.club' } as const;
export type At = keyof typeof HOSTS;
export const sha256 = (t: string): string => createHash('sha256').update(t).digest('hex');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);

export function bucket() {
  const kept = new Map<string, Uint8Array>();
  const etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o as Uint8Array<ArrayBuffer>]).stream(), writeHttpMetadata: () => undefined } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength, etag: etag(k) } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  return { kept, r2, text: (k: string) => dec(kept.get(k)) };
}

export interface Told { text: string; error: boolean; structured?: Record<string, unknown> }

/** Two people, p1 and p2 (or those named), signed in on both hosts, each with an app allowed on both (a token is its host's own). */
export async function twinWorld(extra: Partial<Env> = {}, people: readonly string[] = ['p1', 'p2']) {
  const { db, raw } = d1(), store = bucket(), later = Date.now() + 86_400_000;
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const p of people) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at, agreed_at) VALUES (?, ?, ?, '', 0, 1)").run(p, p + '@x', p);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(sha256(`sess-${p}`.padEnd(32, '0')), p, later);
    for (const at of ['staging', 'hermes'] as const) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, audience) VALUES (?, 'access', ?, 'c_1', ?, ?)").run(sha256(`tok-${at}-${p}`.padEnd(32, '0')), p, later, HOSTS[at]);
    raw.prepare('INSERT INTO hermes_seats (hash, person_id, name, made_at) VALUES (?, ?, ?, 0)').run(sha256(seat(p)), p, `mac-${p}`);
  }
  const envOf = (at: At): Env => ({ DB: db, R2: store.r2, APP_ORIGIN: HOSTS[at], ASSETS: { fetch: async () => new Response('') } as never, UPLOADS_PER_DAY: 'off', TIFFINS_PER_DAY: 'off', PAGES_PER_DAY: 'off', ...(at === 'hermes' ? { PLACE: 'hermes' } : {}), ...extra } as Env);
  const send = (at: At, path: string, init: RequestInit = {}): Promise<Response> => worker.fetch(new Request(HOSTS[at] + path, init) as never, envOf(at));
  /** A request of the app's, by a person signed in ('' for nobody). */
  const go = (at: At, path: string, method = 'GET', body?: unknown, person = 'p1', headers: Record<string, string> = {}): Promise<Response> => send(at, path, {
    method, headers: { ...(person ? { cookie: `tf_sess=${`sess-${person}`.padEnd(32, '0')}` } : {}), ...(method === 'GET' ? {} : { 'x-tiffin': '1', 'content-type': 'application/json' }), ...headers },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  let n = 0;
  /** A tool call from the person's app on that host. */
  const tool = async (at: At, name: string, args: Record<string, unknown>, person = 'p1'): Promise<Told> => {
    const r = await send(at, '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + `tok-${at}-${person}`.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: stated(name, args) } }) });
    const { result: x, error } = await r.json() as { result?: { content: { text?: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> }; error?: { message: string } };
    return { text: x ? x.content.map((c) => c.text ?? '').join('\n') : error!.message, error: !x || x.isError === true, ...(x?.structuredContent ? { structured: x.structuredContent } : {}) };
  };
  /** Puts up a page by the app and gives its ids. */
  const page = async (at: At, subject: string, title: string, more: Record<string, unknown> = {}, person = 'p1'): Promise<{ id: string; tiffin: string }> => {
    const r = await tool(at, 'publish_page', { subject, title, html: floorPage(`<p>${title}</p>`), data: { n: 1 }, ...more }, person);
    const id = r.text.match(/id: (pg_[a-z0-9]+)/)?.[1], tiffin = r.text.match(/tiffin: (tr_[a-z0-9]+)/)?.[1];
    if (!id || !tiffin) throw new Error(r.text);
    return { id, tiffin };
  };
  /** Records that preview_page played this page, as the preview_page call itself does (publish_page of an app's page is refused until then). */
  const saw = (args: Record<string, unknown>, person = 'p1'): Promise<void> => rememberPreview(db, person, args);
  return { db, raw, store, envOf, send, go, tool, page, saw };
}
export type TwinWorld = Awaited<ReturnType<typeof twinWorld>>;
/** A Hermes seat's token, one a person. */
export const seat = (person: string): string => `tf_${person}`.padEnd(43, 'x');
