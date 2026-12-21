import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { sameApp } from '../src/connector/oauth.js';
import { d1 } from './d1.js';

/*
 * Security review 12-21, A2: pages:edit is bound to the pages the app put up, so one app's mistake does not change
 * another app's work. Pages the person made, or put up before, stay open to an app let change pages; a token of before
 * is not bound. An app registers anew often, so its registrations returning to one https host are one app.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 't'.repeat(32), OLD = 'o'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
  for (const [id, name, back] of [['c_claude', 'Claude', 'https://claude.ai/cb'], ['c_claude2', 'Claude', 'https://claude.ai/cb'], ['c_other', 'Claude', 'https://evil.example/cb'], ['c_gpt', 'ChatGPT', 'https://chatgpt.com/cb'], ['c_local', 'x', 'http://localhost/cb']] as [string, string, string][]) raw.prepare('INSERT INTO apps (id, name, redirects, made_at) VALUES (?, ?, ?, 0)').run(id, name, JSON.stringify([back]));
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'pA', 'k', 'K', 1, 1)").run();
  for (const [id, app] of [['pg_bygpt', 'c_gpt'], ['pg_byclaude', 'c_claude'], ['pg_byperson', null]] as [string, string | null][]) raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at, made_app) VALUES (?, 'tr_1', 'pA', 'T', 1, 1, ?)").run(id, app);
  const later = Date.now() + 3_600_000;
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, scope) VALUES (?, 'access', 'pA', 'c_claude2', ?, 'pages:create pages:edit')").run(await sha(T), later);
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, scope) VALUES (?, 'access', 'pA', 'c_claude2', ?, NULL)").run(await sha(OLD), later);
  const call = async (token: string, name: string, args: Record<string, unknown>): Promise<string> => {
    const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), { DB: db, APP_ORIGIN: ORIGIN } as never);
    return ((await r.json()) as { result: { content: { text: string }[] } }).result.content[0]!.text;
  };
  return { db, call };
}
const REFUSED = /Another AI app put this page up/;

describe('an app let change pages changes the ones it put up', () => {
  it('is refused on a page another app put up, by every tool that changes one, and by an upload\'s then', async () => {
    const w = await world();
    expect(await w.call(T, 'set_page_data', { id: 'pg_bygpt', data: {} })).toMatch(REFUSED);
    expect(await w.call(T, 'update_page', { id: 'pg_bygpt', change_description: 'x' })).toMatch(REFUSED);
    expect(await w.call(T, 'revert_page', { id: 'pg_bygpt', version: 1 })).toMatch(REFUSED);
    expect(await w.call(T, 'start_page_upload', { kind: 'html', then: { tool: 'update_page', arguments: { id: 'pg_bygpt' } } })).toMatch(REFUSED);
  });
  it('changes its own (any registration of it) and the person\'s', async () => {
    const w = await world();
    expect(await w.call(T, 'set_page_data', { id: 'pg_byclaude', data: {} })).not.toMatch(REFUSED);
    expect(await w.call(T, 'set_page_data', { id: 'pg_byperson', data: {} })).not.toMatch(REFUSED);
  });
  it('a token of before is not bound', async () => {
    const w = await world();
    expect(await w.call(OLD, 'set_page_data', { id: 'pg_bygpt', data: {} })).not.toMatch(REFUSED);
  });
  it('one app is its registrations to one https host, never a name or a machine\'s own address', async () => {
    const { db } = await world();
    expect(await sameApp(db, 'c_claude', 'c_claude2')).toBe(true);
    expect(await sameApp(db, 'c_claude', 'c_other')).toBe(false);
    expect(await sameApp(db, 'c_local', 'c_claude')).toBe(false);
  });
});

describe('which app put a page up', () => {
  it('is kept on the page by publish_page, called or run by an upload\'s then', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/if \(app && name === 'publish_page' && !again\) await env\.DB!\.prepare\('UPDATE pages SET made_app = \? WHERE id = \? AND made_app IS NULL'\)/);
    expect(src).toMatch(/pageCall\(env, person, then\.by, then\.tool, then\.args, get, then\.app\)/);
    expect(src).toMatch(/startUpload\(env\.R2, who\.person, args, Date\.now\(\), by, who\.app\)/);
  });
});
