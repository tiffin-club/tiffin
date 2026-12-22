import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * An agent says which model it is as it puts a page up, and as it changes one (owner 2026-12-22; CONTEXT.md, Made with).
 * On staging the model was asked for inside an optional `meta` of token counts: 28 pages of 294 from Claude and ChatGPT
 * named one, and a page another model changed had no way to say so.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 'a'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
function bucket(): R2Bucket {
  const kept = new Map<string, string>();
  return {
    put: async (k: string, v: unknown) => { kept.set(k, String(v)); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o === undefined ? null : { size: o.length, httpMetadata: {}, arrayBuffer: async () => new TextEncoder().encode(o).buffer, text: async () => o, json: async () => JSON.parse(o) }; },
    head: async (k: string) => (kept.has(k) ? { size: 1 } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: 1 })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
}
async function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'p1', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T), Date.now() + 3_600_000);
  const env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, VAULT_SECRET: 'v'.repeat(32) };
  const rpc = async (method: string, params: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env as never)).json()) as { result: { tools: { name: string; inputSchema: { properties: Record<string, unknown>; required: string[] } }[]; content: { text: string }[]; isError?: boolean } }).result;
  const call = async (name: string, args: Record<string, unknown>): Promise<string> => {
    const r = await rpc('tools/call', { name, arguments: args });
    expect(r.isError, r.content[0]!.text).toBeFalsy();
    return r.content[0]!.text.match(/id: (pg_[a-z0-9]+)/)![1]!;
  };
  let n = 0;
  return {
    raw, rpc,
    publish: (o: Record<string, unknown>) => call('publish_page', { subject: 'Tide tables', title: `Low tide ${++n}`, html: floorPage(`<p>${n}</p>`), ...o }),
    update: (id: string, o: Record<string, unknown>) => call('update_page', { id, html: floorPage(`<p>again ${++n}</p>`), change_description: 'Another line', ...o }),
    row: (id: string) => raw.prepare('SELECT * FROM page_meta WHERE page_id = ?').get(id) as Record<string, unknown>,
    models: (id: string) => JSON.parse((raw.prepare('SELECT models FROM page_meta WHERE page_id = ?').get(id) as { models: string }).models) as string[],
  };
}

describe('the model an agent says it is', () => {
  it('is asked for plainly by publish_page and update_page, and never required', async () => {
    const w = await world(), { tools } = await w.rpc('tools/list', {});
    for (const name of ['publish_page', 'update_page']) {
      const { properties, required } = tools.find((t) => t.name === name)!.inputSchema;
      expect(properties.model, name).toMatchObject({ type: 'string', description: expect.stringMatching(/Details.*Leave it out if you do not know/) });
      expect(required).not.toContain('model');
    }
  });
  it('is kept as it was said, a setting in brackets and all; in meta too, from an app with an older list', async () => {
    const w = await world();
    expect(w.models(await w.publish({ model: 'claude-opus-5-6[1m]' }))).toEqual(['claude-opus-5-6[1m]']);
    expect(w.models(await w.publish({ meta: { model: 'gpt-5', turns: 3 } }))).toEqual(['gpt-5']);
    expect(w.models(await w.publish({}))).toEqual([]);
    expect(w.models(await w.publish({ model: '<b>x</b>' }))).toEqual([]);
  });
  it('joins the page\'s models when another changes it, once, and leaves the rest of its row alone', async () => {
    const w = await world();
    const id = await w.publish({ model: 'claude-opus-5-6', meta: { turns: 4, tokens_in: 100, tokens_out: 20 } });
    const before = w.row(id);
    await w.update(id, { model: 'gpt-5' });
    await w.update(id, { model: 'gpt-5' });
    await w.update(id, {});
    expect(w.models(id)).toEqual(['claude-opus-5-6', 'gpt-5']);
    // What an update measures again is its own: the gate, and whether a check played it.
    const same = ({ models: _m, unchecked: _u, look_due: _l, gate: _g, ...rest }: Record<string, unknown>): unknown => rest;
    expect(same(w.row(id))).toEqual(same(before));
    expect(w.row(id)).toMatchObject({ turns: 4, tokens_in: 100, tokens_out: 20 });
  });
  it('is not put on a page tiffin\'s own agent made, whose models are named to nobody', async () => {
    const w = await world(), id = await w.publish({});
    w.raw.prepare("UPDATE page_meta SET reported = 0, source = 'app' WHERE page_id = ?").run(id);
    await w.update(id, { model: 'gpt-5' });
    expect(w.models(id)).toEqual([]);
  });
});
