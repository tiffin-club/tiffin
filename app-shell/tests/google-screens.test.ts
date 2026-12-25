import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { d1 } from './d1.js';

vi.mock('../src/account/google.js', async (real) => ({
  ...(await real<typeof import('../src/account/google.js')>()),
  exchangeCode: vi.fn(async () => 'id-token'),
  verifyIdToken: async () => ({ sub: 'one', email: 'one@example.com', name: 'One', picture: '' }),
}));
const { account } = await import('../src/account/auth.js');

/*
 * Owner 2026-12-25: someone signing in again met Google's account list and its "Continue" every time. Google shows each
 * where it is needed; tiffin asks for the list only where the person may want another account.
 */
const ORIGIN = 'https://staging.tiffin.club';
let go: (path: string, method?: string) => Promise<Response>, env: Record<string, unknown>;
beforeEach(() => {
  const { db, raw } = d1(), jar = new Map<string, string>();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at, agreed_at) VALUES ('g_one', 'one@example.com', 'One', '', 0, 0)").run();
  env = { DB: db, APP_ORIGIN: ORIGIN, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' };
  go = async (path, method = 'GET') => {
    const r = (await account(new Request(ORIGIN + path, { method, headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...(method === 'POST' ? { 'x-tiffin': '1' } : {}) } }), env as never))!;
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0]!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
});
const google = async (): Promise<URLSearchParams> => new URL((await go('/auth/google/start')).headers.get('location')!).searchParams;
const back = async (q: URLSearchParams, answer = 'code=c'): Promise<Response> => go(`/auth/google/callback?state=${q.get('state')}&${answer}`);

describe('what Google is asked to show', () => {
  it('asks for no screen of its own: not the account list, not the agreement again', async () => {
    const q = await google();
    expect(q.has('prompt')).toBe(false);
    expect((await back(q)).headers.get('location')).toBe(ORIGIN + '/?auth=ok');
    expect((await google()).has('prompt')).toBe(false);
  });
  it('shows the list once after signing out, so another account can be chosen', async () => {
    await back(await google());
    await go('/auth/logout', 'POST');
    expect((await google()).get('prompt')).toBe('select_account');
    expect((await google()).has('prompt')).toBe(false);
  });
  it('shows it after a sign-in that did not finish, and after an account that is not let in', async () => {
    await back(await google(), 'error=access_denied');
    expect((await google()).get('prompt')).toBe('select_account');
    env.TWIN_PEOPLE = 'two@example.com';
    expect((await back(await google())).headers.get('location')).toBe(ORIGIN + '/auth/invite');
    expect((await google()).get('prompt')).toBe('select_account');
  });
});

describe('the token Google answers with', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('is let go, never revoked: revoking ends what the person agreed to, and Google asks again', async () => {
    const { exchangeCode } = await vi.importActual<typeof import('../src/account/google.js')>('../src/account/google.js');
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (u: string) => { asked.push(String(u)); return Response.json({ id_token: 'who', access_token: 'a' }); });
    expect(await exchangeCode({ clientId: 'id', clientSecret: 's', redirectUri: 'r', code: 'c', verifier: 'v' })).toBe('who');
    expect(asked).toEqual(['https://oauth2.googleapis.com/token']);
  });
});
