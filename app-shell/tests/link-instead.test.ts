import { describe, expect, it } from 'vitest';
import { finishWith } from '../src/connector/mcp/send.js';
import { mcp } from '../src/connector/mcp.js';
import { connector } from '../src/connector/routes.js';
import { runDrop } from '../src/connector/uploads.js';
import type { DropMsg } from '../src/connector/drop.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * An agent with a page its call cannot carry calls publish_page without it (owner 2026-12-25). It was refused, and the
 * work stopped there; now the answer is the one link its person puts the file at, with what the call said kept beside it.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32), enc = new TextEncoder();
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function world() {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), sent: DropMsg[] = [];
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Google', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T1), Date.now() + 3_600_000);
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : enc.encode(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.length, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o) } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, RUNS: { send: async (m: DropMsg) => { sent.push(m); } } } as never;
  const rpc = async (method: string, params: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env)).json()) as { result: { content: { text: string }[]; isError?: boolean; instructions?: string; tools?: { name: string; description: string }[] } }).result;
  return { rpc, publish: (args: unknown) => rpc('tools/call', { name: 'publish_page', arguments: args }), env, sent, r2, kept, raw };
}

describe('publish_page called without the page', () => {
  it('answers the link its person puts the file at, and the page goes up as the call said', async () => {
    const w = await world();
    for (const html of [undefined, '']) {
      const r = await w.publish({ title: 'The bow', subject: 'Taegeuk', ...(html === undefined ? {} : { html }) });
      expect(r.isError).toBeFalsy();
      expect(r.content[0]!.text).toMatch(/https:\/\/staging\.tiffin\.club\/mcp\/upload\/up_\w+\?k=\w+/);
      expect(r.content[0]!.text).not.toMatch(/curl/);
    }
    const url = (await w.publish({ title: 'The bow', subject: 'Taegeuk' })).content[0]!.text.match(/https:\S+/)![0];
    expect(await (await connector(new Request(url, { headers: { accept: 'text/html' } }), w.env))!.text()).toContain('The bow');
    await connector(new Request(url, { method: 'PUT', body: floorPage(`<p>x</p><!--${'k'.repeat(190_000)}-->`), headers: { 'x-tiffin-drop': '1' } }), w.env);
    for (const m of w.sent.splice(0)) await runDrop(w.r2, m, finishWith(w.env));
    expect(w.raw.prepare('SELECT p.title, t.subject, p.made_app FROM pages p JOIN tracks t ON t.id = p.track_id').all()).toEqual([{ title: 'The bow', subject: 'Taegeuk', made_app: 'c_1' }]);
  });
  it('keeps what the agent said is somebody\'s own, and not its word that there is none, as it has not seen the file', async () => {
    const w = await world(), then = async (args: object): Promise<unknown> => {
      const id = (await w.publish({ title: 'The bow', subject: 'Taegeuk', ...args })).content[0]!.text.match(/up_\w+/)![0], k = [...w.kept.keys()].find((x) => x.endsWith(`${id}/meta.json`))!;
      return (JSON.parse(new TextDecoder().decode(w.kept.get(k))) as { then: { args: { personal?: unknown } } }).then.args.personal;
    };
    expect([await then({ personal: ['family'] }), await then({ personal: [] }), await then({}), await then({ personal: 'a face' })]).toEqual([['family'], undefined, undefined, 'a face']);
  });
  it('starts nothing where the call lacks what it always needs, and says what', async () => {
    const w = await world(), r = await w.publish({ title: 'The bow' });
    expect(r.isError).toBe(true);
    expect(r.content[0]!.text).toMatch(/subject/);
    expect(w.kept.size).toBe(0);
  });
  it('is told to every app as it connects, with no command line in it', async () => {
    const w = await world(), { instructions } = await w.rpc('initialize', { protocolVersion: '2025-06-18' }), { tools } = await w.rpc('tools/list', {});
    expect(instructions).toMatch(/publish_page without html/);
    for (const t of [instructions!, ...['publish_page', 'start_page_upload'].map((n) => tools!.find((x) => x.name === n)!.description)]) expect(t).not.toMatch(/curl/);
  });
});
