import { describe, expect, it } from 'vitest';
import { connector } from '../src/connector/routes.js';
import { mcp } from '../src/connector/mcp.js';
import { token } from '../src/connector/oauth.js';
import { d1 } from './d1.js';

/*
 * A person switches off, or disconnects, an AI app they connected (red-team review 12-21). Before, nothing wrote
 * app_paused and no route ended an app's tokens: a connected app, or whoever held its 90-day refresh token, kept access
 * until the account was deleted.
 */
const ORIGIN = 'https://staging.tiffin.club', TA = 'a'.repeat(32), TB = 'b'.repeat(32), RA = 'r'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function world() {
  const { db, raw } = d1();
  for (const p of ['pA', 'pB']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  const later = Date.now() + 3_600_000;
  for (const [t, p, kind] of [[TA, 'pA', 'access'], [RA, 'pA', 'refresh'], [TB, 'pB', 'access']] as const) raw.prepare('INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, ?, ?, \'c_1\', ?)').run(await sha(t), kind, p, later);
  for (const [s, p] of [['sA'.repeat(16), 'pA'], ['sB'.repeat(16), 'pB']] as const) raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sha(s), p, later);
  const env = { DB: db, APP_ORIGIN: ORIGIN };
  const asPerson = (who: 'A' | 'B') => (method: string, body: unknown, tiffin = true) => connector(new Request(ORIGIN + '/api/connectors', { method, headers: { cookie: `tf_sess=${(who === 'A' ? 'sA' : 'sB').repeat(16)}`, 'content-type': 'application/json', ...(tiffin ? { 'x-tiffin': '1' } : {}) }, body: JSON.stringify(body) }), env as never).then((r) => r!);
  const call = async (token: string) => (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'my_tiffins', arguments: {} } }) }), env as never)).status;
  return { A: asPerson('A'), B: asPerson('B'), call, raw, db };
}

describe('a person\'s switch on an app they connected', () => {
  it('switched off, the app is refused; switched on, it answers again', async () => {
    const w = await world();
    expect(await w.call(TA)).toBe(200);
    const off = await w.A('POST', { name: 'Claude', on: false });
    expect(off.status).toBe(200);
    // Still linked, so its row stays in AI apps with its switch off (P0-4).
    expect(((await off.json()) as { apps: unknown[] }).apps).toEqual([{ name: 'Claude', live: false, on: false, linked: true, may: ['pages:create', 'pages:edit', 'pages:trash', 'datasets', 'journal'], at: expect.any(Number) }]);
    expect(await w.call(TA)).toBe(401);
    expect((await w.A('POST', { name: 'Claude', on: true })).status).toBe(200);
    expect(await w.call(TA)).toBe(200);
  });
  it('comes with what the person allowed it; a token used or run out says nothing', async () => {
    const w = await world(), may = async () => ((await (await w.A('GET', undefined)).json()) as { apps: { may: string[] }[] }).apps[0]!.may;
    w.raw.prepare("UPDATE app_tokens SET scope = 'pages:create journal' WHERE person_id = 'pA'").run();
    w.raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, scope) VALUES ('old', 'access', 'pA', 'c_1', 1, 'pages:trash')").run();
    expect(await may()).toEqual(['pages:create', 'journal']);
    w.raw.prepare("UPDATE app_tokens SET scope = '' WHERE person_id = 'pA'").run();
    expect(await may()).toEqual([]);
  });
  it('disconnected, every token it holds for that person is gone, and no one else\'s', async () => {
    const w = await world();
    expect((await w.A('DELETE', { name: 'Claude' })).status).toBe(200);
    expect(await w.call(TA)).toBe(401);
    expect(w.raw.prepare("SELECT COUNT(*) AS n FROM app_tokens WHERE person_id = 'pA'").get()).toEqual({ n: 0 });
    // Its 90-day refresh token buys no new pair (P0-4, 2026-12-21).
    const refreshed = await token(new Request(ORIGIN + '/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: RA, client_id: 'c_1' }) }), w.db);
    expect([refreshed.status, ((await refreshed.json()) as { error: string }).error]).toEqual([400, 'invalid_grant']);
    expect(await w.call(TB)).toBe(200);
  });
  it('switched off, its refresh token buys nothing and is not spent; switched on, the same one works', async () => {
    const w = await world(), renew = () => token(new Request(ORIGIN + '/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: RA, client_id: 'c_1' }) }), w.db, Date.now(), ORIGIN);
    await w.A('POST', { name: 'Claude', on: false });
    const no = await renew();
    // Not invalid_grant: an app told that throws its key away, and switching it on would no longer bring it back.
    expect([no.status, ((await no.json()) as { error: string }).error]).toEqual([403, 'access_denied']);
    expect(w.raw.prepare("SELECT COUNT(*) AS n FROM app_tokens WHERE person_id = 'pA'").get()).toEqual({ n: 2 });
    await w.A('POST', { name: 'Claude', on: true });
    const yes = (await (await renew()).json()) as { access_token: string };
    expect(await w.call(yes.access_token)).toBe(200);
  });
  it('touches only the caller\'s own connection, needs the app\'s own header, and says when there is nothing to switch', async () => {
    const w = await world();
    expect((await w.B('POST', { name: 'Claude', on: false })).status).toBe(200);
    expect(await w.call(TA)).toBe(200);
    expect((await w.A('DELETE', { name: 'Claude' }, false)).status).toBe(403);
    expect((await w.A('DELETE', { name: 'Gemini' })).status).toBe(404);
  });
});
