import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { canSee } from '../src/page/link.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';

/*
 * The Lounge at upload (owner 12-21, decision D1 of the UI review): the Lounge stays opt-in, but publish_page lets the
 * uploader send the page there too, so the AI app asks the person as it uploads. Left out, the page stays in their Mine.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 'a'.repeat(32);

async function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'p1', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(createHash('sha256').update(T).digest('hex'), Date.now() + 3_600_000);
  const kept = new Map<string, unknown>();
  const R2 = { put: async (k: string, v: unknown) => { kept.set(k, v); return {}; }, get: async () => null, head: async () => null, delete: async () => undefined, list: async () => ({ objects: [], truncated: false }) } as unknown as R2Bucket;
  const env = { DB: db, R2, APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  const call = async (name: string, args: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: name === 'tools/list' ? 'tools/list' : 'tools/call', params: { name, arguments: stated(name, args) } }) }), env as never)).json()) as { result: { content?: { text: string }[]; tools?: { name: string; inputSchema: { properties: Record<string, { description?: string }> } }[] } }).result;
  const row = (id: string) => raw.prepare('SELECT id, made_by, lounge_at, link_gen FROM pages WHERE id = ?').get(id) as { id: string; made_by: string; lounge_at: number | null; link_gen: number };
  return { env, call, row };
}
const page = (title: string, extra: Record<string, unknown> = {}) => ({ subject: 'Night sky', title, html: floorPage(`<p>${title}</p>`), ...extra });

describe('publish_page and the Lounge', () => {
  it('sends the page to the Lounge too when the person said yes: anyone plays it there, signed in or not', async () => {
    const w = await world();
    const said = (await w.call('publish_page', page('Orion', { lounge: true }))).content![0]!.text;
    const id = said.match(/id: (pg_[a-z0-9]+)/)![1]!;
    expect(w.row(id).lounge_at).not.toBeNull();
    expect(await canSee(w.env, w.row(id), null, null)).toBe(true);
    expect(said).toMatch(/^Orion is in their Mine and in the Lounge/);
  });

  it('keeps it in their Mine alone when lounge is left out or false', async () => {
    const w = await world();
    for (const extra of [{}, { lounge: false }]) {
      const said = (await w.call('publish_page', page(`Lyra ${JSON.stringify(extra)}`, extra))).content![0]!.text;
      const id = said.match(/id: (pg_[a-z0-9]+)/)![1]!;
      expect(w.row(id).lounge_at).toBeNull();
      expect(said).toContain('listed nowhere else');
    }
  });

  it('tells the app to send true only where the person said so, and to ask nothing', async () => {
    const w = await world();
    const tool = (await w.call('tools/list', {})).tools!.find((t) => t.name === 'publish_page')!;
    expect(tool.inputSchema.properties.lounge?.description).toMatch(/Only where the person said.*Ask nothing/);
  });
});
