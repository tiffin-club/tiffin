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
    thinking: (id: string) => JSON.parse((raw.prepare('SELECT thinking FROM page_meta WHERE page_id = ?').get(id) as { thinking: string }).thinking) as string[],
    models: (id: string) => JSON.parse((raw.prepare('SELECT models FROM page_meta WHERE page_id = ?').get(id) as { models: string }).models) as string[],
  };
}

describe('the model an agent says it is', () => {
  it('is required by publish_page and update_page, with its thinking level (owner 2026-12-24)', async () => {
    const w = await world(), { tools } = await w.rpc('tools/list', {});
    for (const name of ['publish_page', 'update_page']) {
      const { properties, required } = tools.find((t) => t.name === name)!.inputSchema;
      for (const k of ['model', 'thinking']) {
        expect(properties[k], name).toMatchObject({ type: 'string', description: expect.stringMatching(/^Required\..*"unknown" is not taken.*ask the person; never guess/) });
        expect(required, name).toContain(k);
      }
    }
  });
  it('keeps nothing from an upload that does not say both, and says what to send', async () => {
    const w = await world();
    const send = async (name: string, o: Record<string, unknown>) => w.rpc('tools/call', { name, arguments: { subject: 'Tide tables', title: 'Low tide', html: floorPage('<p>x</p>'), ...o } });
    for (const [said, lacks] of [[{}, 'model or thinking'], [{ model: 'gpt-5' }, 'thinking'], [{ thinking: 'high' }, 'model'], [{ model: 'ChatGPT', thinking: 'high' }, 'model'], [{ model: '<b>x</b>', thinking: 'high' }, 'model'],
      // "unknown" and its like say nothing, by argument or in the head; so does the uploading app's name.
      [{ model: 'unknown', thinking: 'unknown' }, 'model or thinking'], [{ model: 'Unknown model', thinking: 'high' }, 'model'], [{ model: 'gpt-5', thinking: 'default' }, 'thinking'], [{ model: 'n/a', thinking: 'high' }, 'model'],
      [{ html: floorPage('<p>x</p>', '<script type="application/json" id="tiffin-made-with">{"model":"unknown","thinking":"unknown"}</script>') }, 'model or thinking']] as const) {
      const r = await send('publish_page', said);
      expect(r.isError, lacks).toBe(true);
      expect(r.content[0]!.text).toContain(`does not say its ${lacks}.`);
      expect(r.content[0]!.text).toMatch(/"unknown" is not taken.*ask the person.*never guess.*tiffin-made-with.*refresh tiffin/s);
    }
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
    const id = await w.publish({ model: 'gpt-5', thinking: 'high' });
    const r = await send('update_page', { id, change_description: 'Another line' });
    expect(r.isError).toBe(true);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_versions').get()).toEqual({ n: 1 });
  });
  it('takes "none" as a level, a number, meta.model, and the page\'s head from an app with an older list', async () => {
    const w = await world();
    const a = await w.publish({ model: 'claude-opus-5-6[1m]', thinking: 'high' });
    expect([w.models(a), w.thinking(a)]).toEqual([['claude-opus-5-6[1m]'], ['high']]);
    const b = await w.publish({ model: 'gpt-5', thinking: 'none' });
    expect([w.models(b), w.thinking(b)]).toEqual([['gpt-5'], ['none']]);
    const c = await w.publish({ meta: { model: 'gpt-5', turns: 3 }, thinking: 32 });
    expect([w.models(c), w.thinking(c)]).toEqual([['gpt-5'], ['32']]);
    const head = '<script type="application/json" id="tiffin-made-with">{"model":"gpt-5.2","thinking":"medium"}</script>';
    const d = await w.publish({ html: floorPage('<p>old list</p>', head) });
    expect([w.models(d), w.thinking(d)]).toEqual([['gpt-5.2'], ['medium']]);
    // Read back, the block is not handed on: who changes it says their own.
    const read = await w.rpc('tools/call', { name: 'get_page_source', arguments: { id: d } });
    expect(read.content.map((x) => x.text).join('')).not.toContain('tiffin-made-with');
  });
  it('joins the page\'s models when another changes it, once each with its latest level, and leaves the rest of its row alone', async () => {
    const w = await world();
    const id = await w.publish({ model: 'claude-opus-5-6', thinking: 'high', meta: { turns: 4, tokens_in: 100, tokens_out: 20 } });
    const before = w.row(id);
    await w.update(id, { model: 'gpt-5', thinking: 'low' });
    await w.update(id, { model: 'gpt-5', thinking: 'medium' });
    expect([w.models(id), w.thinking(id)]).toEqual([['claude-opus-5-6', 'gpt-5'], ['high', 'medium']]);
    // What an update measures again is its own: the gate, and whether a check played it.
    const same = ({ models: _m, thinking: _t, unchecked: _u, look_due: _l, gate: _g, ...rest }: Record<string, unknown>): unknown => rest;
    expect(same(w.row(id))).toEqual(same(before));
    expect(w.row(id)).toMatchObject({ turns: 4, tokens_in: 100, tokens_out: 20 });
  });
  it('takes the place of an "unknown" kept before', async () => {
    const w = await world(), id = await w.publish({ model: 'gpt-5', thinking: 'high' });
    w.raw.prepare(`UPDATE page_meta SET models = '["unknown"]', thinking = '["medium"]' WHERE page_id = ?`).run(id);
    await w.update(id, { model: 'gemini-3-pro', thinking: 'low' });
    expect([w.models(id), w.thinking(id)]).toEqual([['gemini-3-pro'], ['low']]);
  });
  it('is not put on a page tiffin\'s own agent made, whose models are named to nobody', async () => {
    const w = await world(), id = await w.publish({ model: 'gpt-5', thinking: 'high' });
    w.raw.prepare("UPDATE page_meta SET reported = 0, source = 'app', models = '[]', thinking = NULL WHERE page_id = ?").run(id);
    await w.update(id, { model: 'gpt-5', thinking: 'high' });
    expect([w.models(id), w.row(id).thinking]).toEqual([[], null]);
  });
});
