import { describe, expect, it } from 'vitest';
import { finishWith, mayStill } from '../src/connector/mcp/send.js';
import { mcp } from '../src/connector/mcp.js';
import { switchApp } from '../src/connector/oauth.js';
import { connector } from '../src/connector/routes.js';
import { runDrop } from '../src/connector/uploads.js';
import type { DropMsg } from '../src/connector/drop.js';
import { d1 } from './d1.js';
import { floorPage, SAID, stated } from './floor.js';

/*
 * A put_url is the app's own hand, held for a day: an app the person disconnected or switched off kept publishing and
 * changing their pages through one it had started earlier, with no token at all (found 2026-12-24: DELETE /api/connectors
 * answered invalid_token to the app's key, and `curl -T file <put_url>` still put a page in the person's Mine). The upload
 * remembers the app that started it, and the file is taken only while that app may still make the call.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32), T2 = 'b'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);

async function world() {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), sent: DropMsg[] = [];
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0), ('c_2', 'Other', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T1), Date.now() + 3_600_000);
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_2', ?)").run(await sha(T2), Date.now() + 3_600_000);
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : enc(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.length, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o), body: new Blob([o]).stream() } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, RUNS: { send: async (m: DropMsg) => { sent.push(m); } } } as never;
  const mine = async (name: string, args: unknown, key = T1): Promise<string> => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), env)).json() as { result: { content: { text: string }[] } }).result.content[0]!.text;
  const put = (url: string, body: Uint8Array, drop = false) => connector(new Request(url, { method: 'PUT', body, headers: { 'content-length': String(body.length), ...(drop ? { 'x-tiffin-drop': '1' } : {}) } }), env).then((r) => r!);
  const open = async (url: string, json = false) => (await connector(new Request(url, { headers: { accept: json ? 'application/json' : 'text/html' } }), env))!;
  const queue = async () => { for (const m of sent.splice(0)) await runDrop(r2, m, finishWith(env), Date.now(), mayStill(env)); };
  const pages = (): number => (raw.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n;
  return { db, raw, mine, put, open, queue, kept, pages };
}
const urlOf = (said: string): string => said.match(/put_url: (\S+)/)![1]!;
const idOf = (said: string): string => said.match(/id: (pg_[a-z0-9]+)/)![1]!;
const NEW = { kind: 'html', then: { tool: 'publish_page', arguments: { ...SAID, title: 'After', subject: 'Tides' } } };
const PAGE = enc(floorPage('<p>after</p>'));
const uploads = (kept: Map<string, Uint8Array>): string[] => [...kept.keys()].filter((k) => k.startsWith('tmp/mcp-upload'));

describe('a put_url of an app the person no longer lets in', () => {
  it('publishes while the app is connected', async () => {
    const w = await world(), r = await w.put(urlOf(await w.mine('start_page_upload', NEW)), PAGE);
    expect(r.status).toBe(200);
    expect(((await r.json()) as { then: { ok: boolean } }).then.ok).toBe(true);
    expect(w.pages()).toBe(1);
  });

  it('is refused once the app is disconnected: nothing goes up, and the upload is let go', async () => {
    const w = await world(), url = urlOf(await w.mine('start_page_upload', NEW));
    expect(await switchApp(w.db, 'p1', 'Claude', 'disconnect')).toBe(true);
    const r = await w.put(url, PAGE);
    expect(r.status).toBe(403);
    expect(await r.json()).toMatchObject({ error: 'APP_NOT_CONNECTED' });
    expect(w.pages()).toBe(0);
    expect(uploads(w.kept)).toEqual([]);
    // Let go: the same address is no upload any more, whatever happens to the app later.
    expect((await w.put(url, PAGE)).status).toBe(404);
  });

  it('is refused while the app is switched off, and taken again once it is switched back on', async () => {
    const w = await world(), url = urlOf(await w.mine('start_page_upload', NEW));
    await switchApp(w.db, 'p1', 'Claude', 'off');
    const off = await w.put(url, PAGE);
    expect(off.status).toBe(403);
    expect(await off.json()).toMatchObject({ error: 'APP_NOT_CONNECTED' });
    expect(w.pages()).toBe(0);
    await switchApp(w.db, 'p1', 'Claude', 'on');
    expect(((await (await w.put(url, PAGE)).json()) as { then: { ok: boolean } }).then.ok).toBe(true);
    expect(w.pages()).toBe(1);
  });

  it('changes no page already up: an update_page waiting on a put_url ends with its app', async () => {
    const w = await world();
    const id = idOf(await w.mine('publish_page', { subject: 'Tides', title: 'Before', html: floorPage('<p>before</p>') }));
    const url = urlOf(await w.mine('start_page_upload', { kind: 'html', then: { tool: 'update_page', arguments: { ...SAID, id, change_description: 'Swapped' } } }));
    await switchApp(w.db, 'p1', 'Claude', 'disconnect');
    expect((await w.put(url, enc(floorPage('<p>swapped</p>')))).status).toBe(403);
    expect(new TextDecoder().decode(w.kept.get(`pages/${id}/index.html`))).toContain('before');
  });

  it('is refused when the app no longer holds what the call needs', async () => {
    const w = await world(), url = urlOf(await w.mine('start_page_upload', NEW));
    w.raw.prepare("UPDATE app_tokens SET scope = 'tiffins journal' WHERE app_id = 'c_1'").run();
    expect((await w.put(url, PAGE)).status).toBe(403);
    expect(w.pages()).toBe(0);
  });

  it('takes no file with no call to make either, and leaves another app of theirs alone', async () => {
    const w = await world();
    const bare = urlOf(await w.mine('start_page_upload', { kind: 'html' })), other = urlOf(await w.mine('start_page_upload', NEW, T2));
    await switchApp(w.db, 'p1', 'Claude', 'disconnect');
    expect((await w.put(bare, PAGE)).status).toBe(403);
    expect(((await (await w.put(other, PAGE)).json()) as { then: { ok: boolean } }).then.ok).toBe(true);
  });

  it('opens as an ended link in a browser, and takes no file dropped there', async () => {
    const w = await world(), url = urlOf(await w.mine('start_page_upload', NEW));
    await switchApp(w.db, 'p1', 'Claude', 'disconnect');
    const page = await w.open(url);
    expect(page.status).toBe(403);
    expect(await page.text()).toContain('This link has ended');
    expect((await w.open(url, true)).status).toBe(403);
    expect((await w.put(url, PAGE, true)).status).toBe(403);
    expect(w.pages()).toBe(0);
  });

  it('makes no call for a file dropped just before the app was disconnected', async () => {
    const w = await world(), url = urlOf(await w.mine('start_page_upload', NEW));
    expect(((await (await w.put(url, PAGE, true)).json()) as { state: string }).state).toBe('playing');
    await switchApp(w.db, 'p1', 'Claude', 'disconnect');
    await w.queue();
    expect(w.pages()).toBe(0);
    expect((await w.open(url, true)).status).toBe(403);
  });
});
