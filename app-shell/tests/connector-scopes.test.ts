import { MORE } from '../src/worker.js';
import { describe, expect, it } from 'vitest';
import { stated } from './floor.js';
import { mcp } from '../src/connector/mcp.js';
import { asked, SCOPES } from '../src/connector/oauth.js';
import { connector } from '../src/connector/routes.js';
import { challengeOf } from '../src/account/google.js';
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
    const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), { MORE, DB: db, APP_ORIGIN: ORIGIN } as never);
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
    const html = await consentPage({ app: 'Claude', back: 'https://claude.ai/api/mcp/auth_callback', who: 'a@b.c', csrf: 'x', scopes: ['pages:create', 'journal'] }).text();
    expect([...html.matchAll(/type="checkbox" name="scope" value="([^"]+)" checked/g)].map((m) => m[1])).toEqual(['pages:create', 'journal']);
    expect(html).toContain('It always sees your tiffins and the pages in them');
  });
});

/** An app connecting as Muse does (2026-12-24): the consent form as the server draws it, sent as a browser sends it. */
async function connecting(scope = 'pages:create pages:edit datasets', datasets = true) {
  const { db, raw } = d1(), BACK = 'https://agent.example/cb', V = 'v'.repeat(64);
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sha('s'.repeat(32)), 'pA', Date.now() + 1e9);
  const env = { MORE, DB: db, APP_ORIGIN: ORIGIN, ...(datasets ? { DATASETS: 'on' } : {}) } as never;
  const hit = async (path: string, form?: string[][], more = {}): Promise<Response> => (await connector(new Request(ORIGIN + path, { headers: { cookie: 'tf_sess=' + 's'.repeat(32), ...more }, ...(form ? { method: 'POST', body: new URLSearchParams(form) } : {}) }), env))!;
  const reg = await (await connector(new Request(ORIGIN + '/oauth/register', { method: 'POST', body: JSON.stringify({ client_name: 'Muse', redirect_uris: [BACK] }) }), env))!.json() as { client_id: string };
  const q = new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: BACK, code_challenge: await challengeOf(V), code_challenge_method: 'S256', state: 's', scope, resource: ORIGIN + '/mcp' });
  const tokens = async (form: string[][]): Promise<{ access_token: string; refresh_token: string; scope: string }> => (await hit('/oauth/token', [['client_id', reg.client_id], ...form])).json() as never;
  return {
    screen: async () => (await hit('/oauth/authorize?' + q)).text(),
    /** Taps a button of the form, with these boxes ticked: every one drawn ticked, unless told otherwise. */
    tap: (html: string, button: string, boxes = [...html.matchAll(/name="scope" value="([^"]+)" checked/g)].map((m) => m[1]!), more = {}) => {
      expect(html).toContain(`name="decision" value="${button}"`);
      return hit('/oauth/authorize', [['csrf', html.match(/name="csrf" value="([^"]+)"/)![1]!], ...boxes.map((b) => ['scope', b]), ['decision', button]], more);
    },
    token: (r: Response) => tokens([['grant_type', 'authorization_code'], ['code', new URL(r.headers.get('location')!).searchParams.get('code')!], ['redirect_uri', BACK], ['code_verifier', V]]),
    refresh: (t: string) => tokens([['grant_type', 'refresh_token'], ['refresh_token', t]]),
    call: async (token: string, name: string) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: {} } }) }), env)).json()) as { result: { content: { text: string }[] } }).result.content[0]!.text,
  };
}
const NO = /did not let this app/;

describe('from the consent form to the token', () => {
  it('carries every box left ticked to the token, through its first use and a refresh', async () => {
    const w = await connecting();
    const t = await w.token(await w.tap(await w.screen(), 'allow'));
    expect(t.scope).toBe('pages:create pages:edit datasets');
    expect(await w.call(t.access_token, 'publish_page')).not.toMatch(NO);
    const again = await w.refresh(t.refresh_token);
    expect(again.scope).toBe(t.scope);
    expect(await w.call(again.access_token, 'update_page')).not.toMatch(NO);
    expect(await w.call(again.access_token, 'delete_page')).toMatch(NO);
  });
  it('gives only what was left ticked, and nothing the app did not ask for', async () => {
    const w = await connecting();
    expect((await w.token(await w.tap(await w.screen(), 'allow', ['pages:edit', 'journal']))).scope).toBe('pages:edit');
  });
  // Owner 12-21 hid datasets; the screen still offered them, and an app that was given them found no tool (12-24).
  it('offers datasets only where they are on, and never more for having asked for them alone', async () => {
    const off = await connecting('pages:create datasets', false), html = await off.screen();
    expect(html).not.toContain('value="datasets"');
    expect((await off.token(await off.tap(html, 'allow'))).scope).toBe('pages:create');
    const alone = await connecting('datasets', false), page = await alone.screen();
    expect(page).not.toContain('type="checkbox"');
    expect((await alone.token(await alone.tap(page, 'allow'))).scope).toBe('');
  });
  it('shows a browser that it went through, and sends it on to the app with its code', async () => {
    const w = await connecting(), r = await w.tap(await w.screen(), 'allow', undefined, { 'sec-fetch-dest': 'document' }), html = await r.text();
    expect(html).toContain('<h1>Connected</h1>');
    const [, on] = r.headers.get('refresh')!.match(/^1;url=(https:\/\/agent\.example\/cb\?state=s&code=[\w-]+)$/)!;
    expect(html).toContain(`href="${on!.replace('&', '&amp;')}">Return to agent.example<`);
    expect((await w.token(new Response(null, { headers: { location: on! } }))).scope).toBe('pages:create pages:edit datasets');
  });
  it('asks once more when no box comes through, and gives what is then tapped', async () => {
    for (const [button, scope] of [['all', 'pages:create pages:edit datasets'], ['look', '']] as const) {
      const w = await connecting();
      const r = await w.tap(await w.screen(), 'allow', []);
      expect([r.status, r.headers.get('location')]).toEqual([200, null]);
      const html = await r.text();
      expect(html).not.toContain('type="checkbox"');
      expect((await w.token(await w.tap(html, button))).scope).toBe(scope);
    }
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
