import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { connector } from '../src/connector/routes.js';
import { d1 } from './d1.js';

/*
 * A token's audience (security review 12-21, A2). Staging and hermes share one D1, so a token staging gave out was
 * taken by hermes (seen 12-21: a staging token answered 200 on hermes.tiffin.club/mcp). Now each origin takes its own.
 */
const STAGING = 'https://staging.tiffin.club', HERMES = 'https://hermes.tiffin.club', T = 't'.repeat(32), R = 'r'.repeat(32), OLD = 'o'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  const later = Date.now() + 3_600_000;
  const put = async (t: string, kind: string, aud: string | null) => raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience) VALUES (?, ?, 'pA', 'c_1', ?, 'f_1', ?)").run(await sha(t), kind, later, aud);
  await put(T, 'access', STAGING); await put(R, 'refresh', STAGING); await put(OLD, 'access', null);
  const call = async (origin: string, token: string) => (await mcp(new Request(origin + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }) }), { DB: db, APP_ORIGIN: origin } as never)).status;
  const refresh = async (origin: string) => (await connector(new Request(origin + '/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: R, client_id: 'c_1' }) }), { DB: db, APP_ORIGIN: origin } as never))!;
  return { call, refresh, raw };
}

describe('a token is taken only by the origin that gave it out', () => {
  it('answers at its own origin and is refused at the other', async () => {
    const w = await world();
    expect(await w.call(STAGING, T)).toBe(200);
    expect(await w.call(HERMES, T)).toBe(401);
  });
  it('a token of before, with no audience, is still taken', async () => {
    const w = await world();
    expect(await w.call(HERMES, OLD)).toBe(200);
  });
  it('refreshes at its own origin only, and the new pair carries that origin', async () => {
    const w = await world();
    const there = await w.refresh(HERMES);
    expect(there.status).toBe(400);
    const here = await w.refresh(STAGING);
    expect(here.status).toBe(200);
    const { access_token } = (await here.json()) as { access_token: string };
    expect(await w.call(STAGING, access_token)).toBe(200);
    expect(await w.call(HERMES, access_token)).toBe(401);
  });
});
