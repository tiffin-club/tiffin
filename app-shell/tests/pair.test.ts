import { MORE } from '../src/worker.js';
import { describe, expect, it } from 'vitest';
import { connector } from '../src/connector/routes.js';
import { d1 } from './d1.js';

/*
 * One-tap pairing (owner 2026-12-24): an agent that cannot open a sign-in page or hold an MCP setting (Pickle, Hermes, a
 * plain chat) is connected by a line its person pastes: a code that lives five minutes and works once.
 */
const O = 'https://staging.tiffin.club';
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
type Pair = { client_id: string; access_token: string; refresh_token: string; expires_in: number; mcp_url: string; scope: string; error?: string };
type App = { name: string; on: boolean; live: boolean; linked: boolean; may: string[] };

async function world(more: object = {}) {
  const { db, raw } = d1();
  for (const p of ['A', 'B']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run('p' + p, p + '@x.y', p);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sha('session-token-p' + p), 'p' + p, Date.now() + 9e9);
  }
  const env = { MORE, DB: db, APP_ORIGIN: O, ...more };
  const go = async (path: string, method: string, headers: Record<string, string>, body?: unknown): Promise<Response> => (await connector(new Request(O + path, { method, headers, ...(body === undefined ? {} : { body: body instanceof URLSearchParams ? body : JSON.stringify(body) }) }), env as never))!;
  const as = (p: string | null, more: Record<string, string> = {}) => ({ 'x-tiffin': '1', ...(p ? { cookie: 'tf_sess=session-token-p' + p } : {}), ...more });
  const code = async (p = 'A'): Promise<string> => ((await (await go('/api/connectors/pair', 'POST', as(p))).json()) as { code: string }).code;
  const swap = (c: unknown, client_name?: string): Promise<Response> => go('/oauth/pair', 'POST', {}, { code: c, client_name });
  const pair = async (name = 'Pickle', p = 'A'): Promise<Pair> => (await (await swap(await code(p), name)).json()) as Pair;
  const call = async (token: string, name: string, args: object = {}) => { const r = await go('/mcp', 'POST', { authorization: 'Bearer ' + token }, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }); return { status: r.status, body: await r.text() }; };
  const renew = (t: Pair): Promise<Response> => go('/oauth/token', 'POST', {}, new URLSearchParams({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: t.client_id }));
  const turn = (name: string, on: boolean): Promise<Response> => go('/api/connectors', 'POST', as('A'), { name, on });
  const apps = async (p = 'A'): Promise<App[]> => ((await (await go('/api/connectors', 'GET', as(p))).json()) as { apps: App[] }).apps;
  return { raw, go, as, code, swap, pair, call, renew, turn, apps };
}

describe('a code for an agent', () => {
  it('is given to a signed-in person from the app itself, with the line to paste', async () => {
    const w = await world();
    expect((await w.go('/api/connectors/pair', 'POST', w.as(null))).status).toBe(401);
    expect((await w.go('/api/connectors/pair', 'POST', { cookie: 'tf_sess=session-token-pA' })).status).toBe(403);
    const r = await w.go('/api/connectors/pair', 'POST', w.as('A')), c = (await r.json()) as { code: string; expires_at: number; prompt: string };
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(c.code).toMatch(/^tf_pair_[A-Za-z0-9_-]{40,}$/);
    expect(c.expires_at - Date.now()).toBeGreaterThan(290_000);
    expect(c.expires_at - Date.now()).toBeLessThanOrEqual(300_000);
    expect(c.prompt).toContain(`${O}/mcp/skill`);
    expect(c.prompt).toContain(c.code);
    const ko = (await (await w.go('/api/connectors/pair', 'POST', w.as('A', { 'accept-language': 'ko-KR,ko;q=0.9' }))).json()) as { prompt: string };
    expect(ko.prompt).toContain('페어링 코드: tf_pair_');
  });
  it('is kept only as its hash, and so is every token it buys', async () => {
    const w = await world(), c = await w.code(), t = (await (await w.swap(c, 'Pickle')).json()) as Pair;
    const kept = JSON.stringify(['app_pairs', 'app_tokens', 'held', 'apps', 'app_steps', 'audit_log'].map((x) => w.raw.prepare(`SELECT * FROM ${x}`).all()));
    for (const s of [c, c.slice(8), t.access_token, t.refresh_token]) expect(kept).not.toContain(s);
    expect(kept).toContain(await sha(c));
  });
});

describe('the code handed in', () => {
  it('connects the agent by its own name, and works once', async () => {
    const w = await world(), c = await w.code(), r = await w.swap(c, 'Pickle'), t = (await r.json()) as Pair;
    expect([r.status, r.headers.get('access-control-allow-origin'), r.headers.get('cache-control')]).toEqual([200, '*', 'no-store']);
    expect(t).toMatchObject({ expires_in: 3600, mcp_url: O + '/mcp' });
    expect(t.client_id).toBeTruthy();
    const found = await w.call(t.access_token, 'find_in_lounge', { about: 'tea' });
    expect([found.status, found.body.includes('"error"'), found.body.includes('isError')]).toEqual([200, false, false]);
    const again = await w.swap(c, 'Pickle');
    expect([again.status, await again.json()]).toEqual([400, { error: 'invalid_grant' }]);
    // The first one's connection is untouched, and it renews.
    expect((await w.call(t.access_token, 'my_tiffins')).status).toBe(200);
    expect((await w.call(((await (await w.renew(t)).json()) as Pair).access_token, 'my_tiffins')).status).toBe(200);
  });
  it('is seen to be taken by the screen that shows it, the same agent coming again too', async () => {
    const w = await world(), waits = async (p = 'A') => ((await (await w.go('/api/connectors/pair', 'GET', w.as(p))).json()) as { waits: boolean }).waits;
    expect((await w.go('/api/connectors/pair', 'GET', w.as(null))).status).toBe(401);
    for (let i = 0; i < 2; i++) {
      const c = await w.code();
      expect([await waits(), await waits('B')]).toEqual([true, false]);
      await w.swap(c, 'Pickle');
      expect(await waits()).toBe(false);
    }
  });
  it('taken twice at once, is given to one', async () => {
    const w = await world(), c = await w.code();
    expect((await Promise.all([w.swap(c, 'Pickle'), w.swap(c, 'Other')])).map((r) => r.status).sort()).toEqual([200, 400]);
  });
  it('is refused once its five minutes are over, once a newer one was made, and when it is no code at all', async () => {
    const w = await world(), old = await w.code(), fresh = await w.code();
    expect((await w.swap(old, 'Pickle')).status).toBe(400);
    w.raw.prepare('UPDATE app_pairs SET expires_at = ?').run(Date.now() - 1);
    expect((await w.swap(fresh, 'Pickle')).status).toBe(400);
    for (const x of ['', 'tf_pair_', null, 5, {}]) expect((await w.swap(x, 'Pickle')).status).toBe(400);
  });
  it('is held by address where the limit is on', async () => {
    const w = await world({ REGISTER_LIMIT: { limit: async () => ({ success: false }) } }), c = await w.code();
    expect((await w.swap(c, 'Pickle')).status).toBe(429);
  });
});

describe('what a paired agent may do', () => {
  it('adds and changes pages and comments; the Trash and the journal wait for the person to allow them', async () => {
    const w = await world(), t = await w.pair();
    expect((await w.apps())[0]).toMatchObject({ name: 'Pickle', on: true, live: true, may: ['pages:create', 'pages:edit', 'comments'] });
    expect((await w.call(t.access_token, 'delete_page', { id: 'pg_1' })).body).toContain('/mcp/doctor');
    expect((await w.call(t.access_token, 'squirrel_inbox')).body).toContain('did not let this app');
  });
  it('switched off, it neither calls nor renews nor pairs again; switched on, the same code and token work', async () => {
    const w = await world(), t = await w.pair();
    expect((await w.turn('Pickle', false)).status).toBe(200);
    expect((await w.call(t.access_token, 'find_in_lounge')).status).toBe(401);
    expect((await w.renew(t)).status).toBe(403);
    const c = await w.code(), no = await w.swap(c, 'pickle');
    expect([no.status, ((await no.json()) as Pair).error]).toEqual([403, 'access_denied']);
    await w.turn('Pickle', true);
    expect((await w.swap(c, 'Pickle')).status).toBe(200);
    expect((await w.renew(t)).status).toBe(200);
  });
  it('is one connection however often it pairs, and never another person\'s', async () => {
    const w = await world(), a = await w.pair(), again = await w.pair('pickle'), b = await w.pair('Pickle', 'B');
    expect(again.client_id).toBe(a.client_id);
    expect(b.client_id).not.toBe(a.client_id);
    expect((await w.apps()).map((x) => x.name)).toEqual(['Pickle']);
    await w.go('/api/connectors', 'DELETE', w.as('A'), { name: 'Pickle' });
    expect((await w.call(again.access_token, 'my_tiffins')).status).toBe(401);
    expect((await w.call(b.access_token, 'my_tiffins')).status).toBe(200);
  });
  it('never takes over an app connected by sign-in under the same name', async () => {
    const w = await world();
    w.raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Pickle', '[\"https://pickle.example/cb\"]', 0)").run();
    w.raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES ('h', 'refresh', 'pA', 'c_1', ?)").run(Date.now() + 9e6);
    expect((await w.pair()).client_id).not.toBe('c_1');
  });
  it('is named on the doctor\'s page by its own name, and told to pair again where it ended', async () => {
    const w = await world(), t = await w.pair('<Pickle>'), see = async () => (await w.go('/mcp/doctor', 'GET', w.as('A'))).text();
    expect(await see()).toContain('<h2>Pickle</h2>');
    expect((await w.apps())[0]!.name).toBe('Pickle');
    w.raw.prepare("DELETE FROM app_tokens WHERE app_id = ?").run(t.client_id);
    expect(await see()).toContain('Make a new pairing line in tiffin and paste it to Pickle.');
  });
});
