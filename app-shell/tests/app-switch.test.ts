import { describe, expect, it } from 'vitest';
import { connector } from '../src/connector/routes.js';
import { mcp } from '../src/connector/mcp.js';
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
  return { A: asPerson('A'), B: asPerson('B'), call, raw };
}

describe('a person\'s switch on an app they connected', () => {
  it('switched off, the app is refused; switched on, it answers again', async () => {
    const w = await world();
    expect(await w.call(TA)).toBe(200);
    expect((await w.A('POST', { name: 'Claude', on: false })).status).toBe(200);
    expect(await w.call(TA)).toBe(401);
    expect((await w.A('POST', { name: 'Claude', on: true })).status).toBe(200);
    expect(await w.call(TA)).toBe(200);
  });
  it('disconnected, every token it holds for that person is gone, and no one else\'s', async () => {
    const w = await world();
    expect((await w.A('DELETE', { name: 'Claude' })).status).toBe(200);
    expect(await w.call(TA)).toBe(401);
    expect(w.raw.prepare("SELECT COUNT(*) AS n FROM app_tokens WHERE person_id = 'pA'").get()).toEqual({ n: 0 });
    expect(await w.call(TB)).toBe(200);
  });
  it('touches only the caller\'s own connection, needs the app\'s own header, and says when there is nothing to switch', async () => {
    const w = await world();
    expect((await w.B('POST', { name: 'Claude', on: false })).status).toBe(200);
    expect(await w.call(TA)).toBe(200);
    expect((await w.A('DELETE', { name: 'Claude' }, false)).status).toBe(403);
    expect((await w.A('DELETE', { name: 'Gemini' })).status).toBe(404);
  });
});
