import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { metadata, sha } from '../src/connector/oauth.js';
import { journalTools } from '../src/squirrel/tools.js';
import { storeTools } from '../src/store/tools.js';
import { d1 } from './d1.js';

/* The connector's own tools stand alone; the journal's and a store's are handed in by the Worker's entry (src/connector/more.ts). */
const O = 'https://t.test', T = 't'.repeat(32);
async function world(MORE?: unknown) {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, scope) VALUES (?, 'access', 'pA', 'c_1', ?, NULL)").run(await sha(T), Date.now() + 3_600_000);
  const env = { DB: db, APP_ORIGIN: O, ...(MORE ? { MORE } : {}) } as never;
  const ask = async (method: string, params?: unknown) =>
    (await (await mcp(new Request(O + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env)).json()) as
      { result?: { tools?: { name: string }[]; instructions?: string; content?: { text: string }[] }; error?: { message: string } };
  return {
    scopes: metadata(env).server.scopes_supported as string[], ask,
    tools: async () => (await ask('tools/list')).result!.tools!.map((t) => t.name),
    says: async () => (await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } })).result!.instructions!,
    call: (name: string, args: unknown = {}) => ask('tools/call', { name, arguments: args }),
  };
}

describe('tools a place adds to the connector', () => {
  it('are not listed, offered, spoken of or answered where none are handed in', async () => {
    const w = await world();
    expect((await w.tools()).filter((n) => /squirrel|make_tiffin/.test(n))).toEqual([]);
    expect(await w.tools()).toContain('publish_page');
    expect(w.scopes).not.toContain('journal');
    expect(await w.says()).not.toMatch(/journal|squirrel/i);
    for (const n of ['squirrel_inbox', 'squirrel_note', 'make_tiffin']) expect((await w.call(n)).error?.message, n).toBe('Unknown tool');
  });
  it('are all of that where they are', async () => {
    const w = await world([journalTools, storeTools]);
    expect((await w.tools()).filter((n) => n.startsWith('squirrel_'))).toEqual(['squirrel_inbox', 'squirrel_draft', 'squirrel_events', 'squirrel_note']);
    expect(w.scopes).toContain('journal');
    expect(await w.says()).toContain('squirrel_inbox');
    expect((await w.call('squirrel_note', { text: 'Kept.' })).result!.content![0]!.text).toMatch(/^Kept for /);
    expect((await w.call('make_tiffin', { url: 'no' })).result!.content).toHaveLength(1); // answered, though not listed
  });
});
