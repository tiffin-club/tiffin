import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { d1 } from './d1.js';

/*
 * A tool tiffin does not have is answered "Unknown tool", whatever its name. The tables a call's name is looked up in
 * (NEED, PAGE_ARG in src/connector/mcp/args.ts) are plain objects, so a name every object carries (constructor, toString,
 * __proto__, hasOwnProperty) was read as an entry: `need.some is not a function`, an uncaught 500 (attack test 12-24).
 */
const ORIGIN = 'https://staging.tiffin.club', T = 'a'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'p1', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T), Date.now() + 3_600_000);
  const env = { DB: db, APP_ORIGIN: ORIGIN };
  const send = (body: unknown): Promise<Response> => mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify(body) }), env as never) as Promise<Response>;
  const call = (name: unknown, args: unknown = {}, id = 1) => ({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } });
  return { send, call };
}
const INHERITED = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'isPrototypeOf'];

describe('a tool tiffin does not have', () => {
  it.each(INHERITED)('%s is an unknown tool, as any other name is', async (name) => {
    const w = await world();
    const r = await w.send(w.call(name));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ id: 1, error: { code: -32602, message: 'Unknown tool' } });
    expect(await (await w.send(w.call('no_such_tool'))).json()).toMatchObject({ error: { code: -32602, message: 'Unknown tool' } });
  });
  it('named as an upload\'s then, it starts nothing and throws nothing', async () => {
    const w = await world();
    for (const tool of INHERITED) {
      const r = await w.send(w.call('start_page_upload', { kind: 'html', title: 'x', then: { tool, arguments: {} } }));
      expect(r.status).toBe(200);
    }
  });
  it('in a batch, the other calls are still answered', async () => {
    const w = await world();
    const r = await w.send([w.call('constructor', {}, 1), { jsonrpc: '2.0', id: 2, method: 'tools/list' }]);
    expect(r.status).toBe(200);
    const out = await r.json() as { id: number; error?: { message: string }; result?: { tools: unknown[] } }[];
    expect(out.find((x) => x.id === 1)!.error!.message).toBe('Unknown tool');
    expect(out.find((x) => x.id === 2)!.result!.tools.length).toBeGreaterThan(5);
  });
});
