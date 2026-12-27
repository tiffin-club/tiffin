import { describe, expect, it } from 'vitest';
import { SAID, stated } from './floor.js';
import { mcp } from '../src/connector/mcp.js';
import { d1 } from './d1.js';

/*
 * Owner 2026-12-21: a page in the person's account may be changed by any AI app they let change pages, whichever app or
 * model made it. This takes back the binding of #918 (security review A2). What holds the rest: the person ticks
 * pages:edit as they connect the app, a page is changed only for the person it belongs to, and every change is a version
 * revert_page brings back. Which app put a page up stays on it (made_app).
 */
const ORIGIN = 'https://staging.tiffin.club', EDIT = 't'.repeat(32), OLD = 'o'.repeat(32), READ = 'r'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function world() {
  const { db, raw } = d1(), kept = new Map<string, string>();
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return { etag: 'e' }; },
    get: async (k: string) => { const o = kept.get(k); return o === undefined ? null : { text: async () => o, json: async () => JSON.parse(o), arrayBuffer: async () => new TextEncoder().encode(o).buffer }; },
    head: async (k: string) => (kept.has(k) ? {} : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.length, etag: 'e' })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  };
  for (const p of ['pA', 'pB']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  for (const [id, name, back] of [['c_claude', 'Claude', 'https://claude.ai/cb'], ['c_gpt', 'ChatGPT', 'https://chatgpt.com/cb']] as const) raw.prepare('INSERT INTO apps (id, name, redirects, made_at) VALUES (?, ?, ?, 0)').run(id, name, JSON.stringify([back]));
  for (const [t, p] of [['tr_1', 'pA'], ['tr_2', 'pB']] as const) raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, ?, 'k', 'K', 1, 1)").run(t, p);
  for (const [id, t, p] of [['pg_bygpt', 'tr_1', 'pA'], ['pg_theirs', 'tr_2', 'pB']] as const) {
    raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at, made_app) VALUES (?, ?, ?, 'T', 1, 1, 'c_gpt')").run(id, t, p);
    kept.set(`pages/${id}/index.html`, '<p>x</p>'); kept.set(`pages/${id}/data.json`, '{"n":1}');
  }
  for (const [t, scope] of [[EDIT, 'pages:create pages:edit'], [OLD, null], [READ, 'pages:create']] as const) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, scope) VALUES (?, 'access', 'pA', 'c_claude', ?, ?)").run(await sha(t), Date.now() + 3_600_000, scope);
  const call = async (token: string, name: string, args: Record<string, unknown>) => {
    const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), { DB: db, R2: r2, APP_ORIGIN: ORIGIN } as never);
    const out = ((await r.json()) as { result: { content: { text: string }[]; isError?: boolean } }).result;
    return { said: out.content[0]!.text, bad: Boolean(out.isError) };
  };
  return { kept, call };
}

describe('an app let change pages changes any page of the person\'s', () => {
  it('changes a page another app put up, and brings its version back', async () => {
    const w = await world();
    for (const [token, n] of [[EDIT, 2], [OLD, 3]] as const) {
      expect((await w.call(token, 'set_page_data', { id: 'pg_bygpt', data: { n } })).bad).toBe(false);
      expect(JSON.parse(w.kept.get('pages/pg_bygpt/data.json')!)).toEqual({ n });
    }
    expect((await w.call(EDIT, 'start_page_upload', { kind: 'html', then: { tool: 'update_page', arguments: { ...SAID, id: 'pg_bygpt', change_description: 'x' } } })).said).toMatch(/upload_id: up_/);
    // Past the door: what stops this one is the html it was not given, not who made the page.
    expect((await w.call(EDIT, 'update_page', { id: 'pg_bygpt', change_description: 'x' })).said).not.toMatch(/another|did not let|not yours/i);
    expect((await w.call(EDIT, 'revert_page', { id: 'pg_bygpt', version: 1 })).bad).toBe(false);
  });
  it('is refused on another person\'s page', async () => {
    const w = await world();
    for (const [name, args] of [['set_page_data', { data: { n: 2 } }], ['update_page', { html: '<p>y</p>', change_description: 'x' }], ['revert_page', { version: 1 }]] as const) expect([name, (await w.call(EDIT, name, { id: 'pg_theirs', ...args })).bad]).toEqual([name, true]);
    expect(w.kept.get('pages/pg_theirs/data.json')).toBe('{"n":1}');
  });
  it('is refused where the person did not let the app change pages', async () => {
    const w = await world();
    expect((await w.call(READ, 'set_page_data', { id: 'pg_bygpt', data: { n: 2 } })).said).toMatch(/did not let this app change pages/);
  });
});

describe('which app put a page up', () => {
  it('is kept on the page by publish_page, called or run by an upload\'s then', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/if \(app && name === 'publish_page' && !again\) await env\.DB!\.prepare\('UPDATE pages SET made_app = \? WHERE id = \? AND made_app IS NULL'\)/);
    expect(src).toMatch(/pageCall\(env, person, then\.by, then\.tool, then\.args, get, then\.app, false\)/);
    expect(src).toMatch(/startUpload\(env\.R2, who\.person, args, Date\.now\(\), by, who\.app\)/);
  });
});
