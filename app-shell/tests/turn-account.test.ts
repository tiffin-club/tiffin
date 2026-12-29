import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { profile } from '../src/account/profile.js';
import { d1 } from './d1.js';

/* How a person's pages turn, as the server keeps it. What they see of it: tests/turn-setting.test.ts. */
const ORIGIN = 'https://staging.tiffin.club';
async function person() {
  const { db } = d1();
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
  const go = async (path: string, body?: unknown): Promise<Response> => {
    const req = new Request(ORIGIN + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const r = (await account(req, env)) ?? (await profile(req, env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me'); await go('/auth/test', {}); await go('/api/age', { year: 1990 }); await go('/api/join', {});
  const turn = async () => ((await (await go('/api/me')).json()) as { person: { turn: string | null } }).person.turn;
  return { go, turn };
}

describe('the turn, kept on the account', () => {
  it('starts unchosen, keeps one of the four, and refuses anything else, a cover or a cut too', async () => {
    const { go, turn } = await person();
    expect(await turn()).toBeNull();
    expect((await go('/api/turn', { turn: 'cube' })).status).toBe(200);
    expect(await turn()).toBe('cube');
    expect((await go('/api/turn', { turn: 'spin' })).status).toBe(400);
    expect((await go('/api/turn', { turn: 'cover' })).status).toBe(400);
    expect((await go('/api/turn', { turn: 'cut' })).status).toBe(400);
    expect(await turn()).toBe('cube');
  });
});
