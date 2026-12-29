import { describe, expect, it, vi } from 'vitest';
import { d1 } from './d1.js';

// Google itself is stood in for: the code is exchanged and the token read as a known person's (src/account/google.ts).
vi.mock('../src/account/google.js', async (real) => ({
  ...(await real<typeof import('../src/account/google.js')>()),
  exchangeCode: async () => 'id-token',
  verifyIdToken: async () => ({ sub: 'owner1', email: 'owner@example.com', name: 'Owner', picture: '' }),
}));
const { account } = await import('../src/account/auth.js');
const { handle } = await import('../src/worker.js');

/*
 * Owner 12-18: the maker of a private page opens its link where tiffin has no session (ChatGPT's in-app browser on an
 * iPhone), confirms who they are once with Google, and is brought back to that page, not to the weather or home.
 */
describe('a known person signing in on the way to their page', () => {
  it('is sent back to the page the link named', async () => {
    const { db, raw } = d1(), ORIGIN = 'https://staging.tiffin.club';
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at, agreed_at) VALUES ('g_owner1', 'owner@example.com', 'Owner', '', 0, 0)").run();
    const env = { DB: db, APP_ORIGIN: ORIGIN, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' };
    const jar = new Map<string, string>();
    const go = async (path: string): Promise<Response> => {
      const r = (await account(new Request(ORIGIN + path, { headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } }), env as never))!;
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
      return r;
    };
    const google = new URL((await go('/auth/google/start?then=' + encodeURIComponent('/?p=pg_2f416v716511605g1g'))).headers.get('location')!);
    const back = await go(`/auth/google/callback?state=${google.searchParams.get('state')}&code=c`);
    expect(back.status).toBe(302);
    expect(back.headers.get('location')).toBe(ORIGIN + '/?p=pg_2f416v716511605g1g');
    expect(jar.get('tf_sess')).toBeTruthy();
  });

  // Owner 2026-12-23: the doctor's link is sent to someone whose AI app has no tools; through the whole Worker, as they open it.
  it('is sent back to the doctor, and it opens', async () => {
    const { db, raw } = d1(), ORIGIN = 'https://staging.tiffin.club';
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at, agreed_at) VALUES ('g_owner1', 'owner@example.com', 'Owner', '', 0, 0)").run();
    const env = { DB: db, APP_ORIGIN: ORIGIN, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret', STAGING_PASS: 'x', ASSETS: { fetch: async () => new Response('the app') } };
    const jar = new Map<string, string>();
    const go = async (path: string): Promise<Response> => {
      const r = await handle(new Request(ORIGIN + path, { headers: { 'sec-fetch-dest': 'document', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } }), env as never);
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
      return r;
    };
    expect(await (await go('/mcp/doctor')).text()).toContain('Sign in to check your AI apps');
    const google = new URL((await go('/auth/google/start')).headers.get('location')!);
    const back = await go(`/auth/google/callback?state=${google.searchParams.get('state')}&code=c`);
    expect(back.headers.get('location')).toBe(ORIGIN + '/mcp/doctor');
    const page = await go('/mcp/doctor');
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('owner@example.com');
  });

  it('backing out of Google, or a sign-in that fails, comes back to that page too, with why', async () => {
    const { db } = d1(), ORIGIN = 'https://staging.tiffin.club', PAGE = '/?p=pg_2f416v716511605g1g';
    const env = { DB: db, APP_ORIGIN: ORIGIN, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' };
    const jar = new Map<string, string>();
    const go = async (path: string): Promise<Response> => {
      const r = (await account(new Request(ORIGIN + path, { headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } }), env as never))!;
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
      return r;
    };
    const google = new URL((await go('/auth/google/start?then=' + encodeURIComponent(PAGE))).headers.get('location')!);
    expect((await go(`/auth/google/callback?state=${google.searchParams.get('state')}&error=access_denied`)).headers.get('location')).toBe(ORIGIN + PAGE + '&auth_error=ACCESS_DENIED');
    expect((await go('/auth/google/callback?state=stale&code=c')).headers.get('location')).toBe(ORIGIN + PAGE + '&auth_error=STATE_INVALID');
  });

  // Owner 12-18 (S3): "Make it mine" tapped signed out comes back to the page with the ask to make it theirs, through the same way back.
  it('carries "make it mine" back with the page, and nothing else', async () => {
    const { db, raw } = d1(), ORIGIN = 'https://staging.tiffin.club';
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at, agreed_at) VALUES ('g_owner1', 'owner@example.com', 'Owner', '', 0, 0)").run();
    const env = { DB: db, APP_ORIGIN: ORIGIN, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' };
    for (const [then, kept] of [['/?of=Dana-Works/sea.loom', true], ['/?of=dana/sea&x=1', false], ['/?of=dana/sea/../in', false], ['/?p=pg_471e0h6h5o6b0u2k4v&mine=1', true], ['/?p=pg_471e0h6h5o6b0u2k4v&mine=2', false], ['/?p=pg_471e0h6h5o6b0u2k4v&mine=1&x=1', false], ['/?p=t-mejuri-com.1&mine=1', true], ['/?p=t-mejuri-com&mine=1', true], ['/?p=t-mejuri-com.1&mine=1&x=1', false], ['/?p=f-abc.1&mine=1', false], ['/?p=pg_471e0h6h5o6b0u2k4v&mine=1&k=g1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', true], ['/?p=pg_471e0h6h5o6b0u2k4v&mine=1&k=g1.short', false], ['/?p=pg_471e0h6h5o6b0u2k4v&like=1', true], ['/?p=pg_471e0h6h5o6b0u2k4v&like=2', false], ['/?p=pg_471e0h6h5o6b0u2k4v&like=1&mine=1', false]] as const) {
      const jar = new Map<string, string>();
      const go = async (path: string): Promise<Response> => {
        const r = (await account(new Request(ORIGIN + path, { headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } }), env as never))!;
        for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
        return r;
      };
      const google = new URL((await go('/auth/google/start?then=' + encodeURIComponent(then))).headers.get('location')!);
      const to = (await go(`/auth/google/callback?state=${google.searchParams.get('state')}&code=c`)).headers.get('location')!;
      if (kept) expect(to).toBe(ORIGIN + then);
      else expect([then, to.includes('?p=')]).toEqual([then, false]);
    }
  });
});

