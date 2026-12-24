import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { pages } from '../src/page/bundle.js';
import { shareCopy } from '../src/page/copy.js';
import { linkKey } from '../src/page/link.js';
import { allowRemix } from '../src/page/remix.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';

/*
 * A remix's Details name the page it came from only to someone that page plays for: anyone while it (or its Lounge copy)
 * is in the Lounge, its maker, and someone who saved it by its live link. A page remixed by its link and then sent to
 * the Lounge named its link-only source, id and present title, to everyone, and went on naming it after its owner
 * stopped the link (attack test 12-24).
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);

function bucket() {
  const kept = new Map<string, Uint8Array>();
  const etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  return {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
}

type Out = { result: { content?: { type: string; text?: string }[]; isError?: boolean } };
/** p1 makes a link-only page and allows remixes; p2 remixes it by the link's key and sends the remix to the Lounge. */
async function world() {
  const { db, raw } = d1(), r2 = bucket();
  for (const p of ['p1', 'p2', 'p3']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T1), Date.now() + 3_600_000);
  const cookies: Record<string, string> = { p1: 'tok1tok1tok1tok1', p2: 'tok2tok2tok2tok2', p3: 'tok3tok3tok3tok3' };
  for (const [p, t] of Object.entries(cookies)) raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(createHash('sha256').update(t).digest('hex'), p, Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  const one = async (name: string, args: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), env as never))!.json()) as Out).result;
  const as = (who: 'p1' | 'p2' | 'p3' | null) => async (path: string, method = 'GET', body: unknown = {}) => {
    const r = (await pages(new Request(ORIGIN + path, { method, headers: { ...(who ? { cookie: 'tf_sess=' + cookies[who] } : {}), 'x-tiffin': '1', 'content-type': 'application/json' }, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) }), env as never))!;
    return { status: r.status, body: await r.json() as Record<string, any> };
  };
  const src = (await one('publish_page', { subject: 'Tides', title: 'Tide clock', html: floorPage('<p>tide</p>') })).content![0]!.text!.match(/id: (pg_[a-z0-9]+)/)![1]!;
  expect(await allowRemix(db, 'p1', src, true)).toBe(true);
  const key = (await linkKey(env, src, 1))!;
  const made = await as('p2')(`/api/pages/${src}/remix?k=${key}`, 'POST');
  expect(made.status).toBe(200);
  const remix = made.body.id as string;
  expect((await as('p2')(`/api/pages/${remix}/lounge`, 'POST')).status).toBe(200);
  const fromOf = async (who: 'p1' | 'p2' | 'p3' | null) => (await as(who)(`/api/pages/${remix}/details`)).body.remixedFrom as unknown;
  return { env, raw, as, src, remix, key, fromOf };
}

describe('a remix names the page it came from only to someone that page plays for', () => {
  it('a link-only source is named to no one else: not to a visitor, not to another person, not to the remix\'s own maker', async () => {
    const w = await world();
    expect(await w.fromOf(null)).toBeUndefined();
    expect(await w.fromOf('p3')).toBeUndefined();
    expect(await w.fromOf('p2')).toBeUndefined();
    // Nor does the remix's own key, or the source's, name it in the address.
    expect((await w.as(null)(`/api/pages/${w.remix}/details?k=${w.key}`)).body.remixedFrom).toBeUndefined();
  });
  it('its maker is told, and may go to it', async () => {
    const w = await world();
    expect(await w.fromOf('p1')).toEqual({ id: w.src, title: 'Tide clock', open: true });
  });
  it('someone who saved it by its live link is told while that link lives', async () => {
    const w = await world();
    w.raw.prepare("INSERT INTO kept_pages (person_id, page_id, at, gen) VALUES ('p3', ?, 1, 1)").run(w.src);
    expect(await w.fromOf('p3')).toEqual({ id: w.src, title: 'Tide clock' });
    // Stop link: the saved copy is dark, and so is the name.
    expect((await w.as('p1')(`/api/pages/${w.src}/link`, 'POST', { stop: true })).status).toBe(200);
    expect(await w.fromOf('p3')).toBeUndefined();
    expect(await w.fromOf(null)).toBeUndefined();
  });
  it('once the source is in the Lounge, everyone is told and may go to it; taken back, no one is', async () => {
    const w = await world();
    expect((await w.as('p1')(`/api/pages/${w.src}/lounge`, 'POST')).status).toBe(200);
    expect(await w.fromOf(null)).toEqual({ id: w.src, title: 'Tide clock', open: true });
    w.raw.prepare('UPDATE pages SET lounge_at = NULL WHERE id = ?').run(w.src);
    expect(await w.fromOf(null)).toBeUndefined();
  });
  it('a source whose Lounge copy is up is named as before (a template remixed from the Lounge), until the copy goes', async () => {
    const w = await world();
    const [copy] = await shareCopy(w.env, 'p1', w.src);
    expect(await w.fromOf(null)).toEqual({ id: w.src, title: 'Tide clock' });
    w.raw.prepare('UPDATE pages SET deleted_at = 1 WHERE id = ?').run((copy as { id: string }).id);
    expect(await w.fromOf(null)).toBeUndefined();
  });
});
