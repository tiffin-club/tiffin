import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { asked, SCOPES } from '../src/connector/oauth.js';
import { consentPage } from '../src/connector/consent.js';
import { d1 } from './d1.js';

/*
 * Security review 12-21, A2: one scope, tiffins, opened uploads, changes, the Trash, data sets and the journal alike. Now
 * an app holds what the person ticked, of five; reading their tiffins needs none; a token of before holds all five.
 */
const ORIGIN = 'https://staging.tiffin.club';
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function world(scope: string | null) {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  const T = 't'.repeat(32);
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, scope) VALUES (?, 'access', 'pA', 'c_1', ?, ?)").run(await sha(T), Date.now() + 3_600_000, scope);
  return async (name: string, args: Record<string, unknown> = {}): Promise<{ text: string; isError?: boolean }> => {
    const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), { DB: db, APP_ORIGIN: ORIGIN } as never);
    const j = (await r.json()) as { result: { content: { text: string }[]; isError?: boolean } };
    return { text: j.result.content[0]!.text, isError: j.result.isError };
  };
}

describe('what an app asks for and what the person ticks', () => {
  it('offers all five for tiffins or for nothing, and only the known ones it names', () => {
    expect(asked(null)).toEqual([...SCOPES]);
    expect(asked('tiffins')).toEqual([...SCOPES]);
    expect(asked('journal pages:create nonsense')).toEqual(['pages:create', 'journal']);
  });
  it('shows a box per scope asked, ticked, that the person can untick', async () => {
    const html = await consentPage({ app: 'Claude', host: 'claude.ai', who: 'a@b.c', csrf: 'x', scopes: ['pages:create', 'journal'] }).text();
    expect([...html.matchAll(/type="checkbox" name="scope" value="([^"]+)" checked/g)].map((m) => m[1])).toEqual(['pages:create', 'journal']);
    expect(html).toContain('It always sees your tiffins and the pages in them');
  });
  it('gives the token only what was asked and left ticked', () => {
    const src = readFileSync(new URL('../src/connector/oauth.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/const scopes = \(a\.scopes \?\? \[\.\.\.SCOPES\]\)\.filter\(\(x\) => given\.includes\(x\)\)/);
    expect(src).toMatch(/issue\(db, r\.app_id, r\.person_id, r\.family, now, audience, r\.scope\)/);
  });
});

describe('a tool outside what the app holds', () => {
  it('is refused, saying what to allow, while reading needs nothing', async () => {
    const call = await world('pages:create');
    const out = await call('delete_page', { id: 'pg_x' });
    expect(out.isError).toBe(true);
    expect(out.text).toMatch(/did not let this app move pages to the Trash/);
    expect((await call('squirrel_inbox')).text).toMatch(/read or draft the journal/);
    expect((await call('my_tiffins')).isError).toBeFalsy();
  });
  it('refuses an upload whose then is a tool outside it', async () => {
    const call = await world('pages:create');
    expect((await call('start_page_upload', { kind: 'html', then: { tool: 'update_page', arguments: {} } })).text).toMatch(/did not let this app change pages/);
  });
  it('lets a token of before do all it did', async () => {
    const call = await world(null);
    expect((await call('delete_page', { id: 'pg_x' })).text).not.toMatch(/did not let this app/);
  });
});
