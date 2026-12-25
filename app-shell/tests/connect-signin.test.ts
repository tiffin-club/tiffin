import { beforeEach, describe, expect, it, vi } from 'vitest';
import { d1 } from './d1.js';

const who = { sub: 'new1', email: 'new@example.com', name: 'New', picture: '' };
vi.mock('../src/account/google.js', async (real) => ({
  ...(await real<typeof import('../src/account/google.js')>()),
  exchangeCode: async () => 'id-token',
  verifyIdToken: async () => who,
}));
const { handle } = await import('../src/worker.js');

/*
 * Owner 2026-12-24, found live by Muse: signed out, an AI app's request led to "Sign in", which opened the Lounge, where
 * nothing said how to go on. Walked here as a browser does, by the addresses the pages themselves give.
 */
const ORIGIN = 'https://staging.tiffin.club', BACK = 'https://agent.example/cb';
let go: (path: string, json?: unknown) => Promise<Response>, send: (path: string, csrf: string) => Promise<Response>, raw: ReturnType<typeof d1>['raw'], ask: string, env: Record<string, unknown>;
beforeEach(async () => {
  const w = d1(), jar = new Map<string, string>();
  raw = w.raw;
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Muse', ?, 0)").run(JSON.stringify([BACK]));
  env = { DB: w.db, APP_ORIGIN: ORIGIN, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret', STAGING_PASS: 'x', ASSETS: { fetch: async () => new Response('the app') } };
  go = async (path, json) => {
    const headers = { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), 'sec-fetch-dest': 'document', ...(json ? { 'x-tiffin': '1' } : {}) };
    const r = await handle(new Request(ORIGIN + path, { headers, ...(json ? { method: 'POST', body: JSON.stringify(json) } : {}) }), env as never);
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0]!.split('='); if (v) jar.set(k!, v); }
    return r;
  };
  // The ask form, as a browser posts it: urlencoded, with the cookies and no header of ours.
  send = (path, csrf) => handle(new Request(ORIGIN + path, { method: 'POST', headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf }).toString() }), env as never);
  ask = '/oauth/authorize?' + new URLSearchParams({ response_type: 'code', client_id: 'c_1', redirect_uri: BACK, code_challenge: 'c'.repeat(43), code_challenge_method: 'S256', scope: 'pages:create pages:edit' });
});
const button = (html: string): string => html.match(/<a class="go" href="([^"]+)"/)![1]!;
const at = (r: Response): string => r.headers.get('location')!.replace(ORIGIN, '');
/** Signed out on the app's request: the state Google is sent with, straight there or by the button where a page stands. */
const toGoogle = async (from = ask): Promise<string> => {
  const r = await go(from);
  const google = new URL((await go(r.status === 302 ? at(r) : button(await r.text()))).headers.get('location')!);
  expect(google.host).toBe('accounts.google.com');
  return google.searchParams.get('state')!;
};

describe('a person signing in because an AI app asked to connect', () => {
  // Owner 2026-12-25: tapping Connect in the app was the asking; a page of ours in between was one more tap that said nothing new.
  it('is sent straight to Google, with this browser marked as the one that asked', async () => {
    const r = await go(ask);
    expect(r.status).toBe(302);
    expect(at(r)).toBe('/auth/google/start');
    expect(r.headers.getSetCookie().join()).toContain('tf_dev=');
  });
  it('goes to Google and, known, straight back to the consent screen', async () => {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at, agreed_at) VALUES ('g_new1', 'new@example.com', 'New', '', 0, 0)").run();
    const back = at(await go(`/auth/google/callback?state=${await toGoogle()}&code=c`));
    expect(back).toMatch(/^\/oauth\/authorize\?ask=/);
    expect(await (await go(back)).text()).toContain('value="pages:create" checked');
  });
  it('new to tiffin, joins and is sent back to the consent screen', async () => {
    expect(at(await go(`/auth/google/callback?state=${await toGoogle()}&code=c`))).toBe('/?join=1');
    const { then } = await (await go('/api/join', { personal: false })).json() as { then: string };
    expect(await (await go(then)).text()).toContain('value="pages:create" checked');
  });
  it('leaving Google comes back to the same request, says so, and a second try goes through', async () => {
    const back = at(await go(`/auth/google/callback?state=${await toGoogle()}&error=access_denied`));
    expect(back).toMatch(/^\/oauth\/authorize\?ask=[^&]+&auth_error=ACCESS_DENIED$/);
    // Never sent round again by itself: the page stands, and the next try is the person's.
    const page = await go(back);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('Google sign-in did not finish');
    expect(at(await go(`/auth/google/callback?state=${await toGoogle(back)}&code=c`))).toBe('/?join=1');
  });
  it('not invited to a twin, asks there, and once approved goes on to the same request', async () => {
    env.TWIN_PEOPLE = 'one@example.com';
    expect(at(await go(`/auth/google/callback?state=${await toGoogle()}&code=c`))).toBe('/auth/invite');
    const closed = await (await go('/auth/invite')).text();
    expect(closed).toContain('new@example.com');
    expect(closed).toContain('Ask to join');
    const csrf = closed.match(/name="csrf" value="([^"]+)"/)![1]!;
    const rows = () => raw.prepare('SELECT email, state FROM invites').all();
    // Another site's form has no token: nothing is kept.
    await send('/auth/invite', 'guess');
    expect(rows()).toEqual([]);
    expect((await send('/auth/invite', csrf)).status).toBe(303);
    await send('/auth/invite', csrf);
    expect(rows()).toEqual([{ email: 'new@example.com', state: 'asked' }]);
    expect(await (await go('/auth/invite')).text()).toContain('Asked');
    raw.prepare("UPDATE invites SET state = 'rejected'").run();
    expect(await (await go('/auth/invite')).text()).toContain('Not approved');
    await send('/auth/invite', csrf);
    expect(rows()).toEqual([{ email: 'new@example.com', state: 'rejected' }]);
    expect(at(await go(`/auth/google/callback?state=${await toGoogle()}&code=c`))).toBe('/auth/invite');
    raw.prepare("UPDATE invites SET state = 'approved'").run();
    expect(await (await go('/auth/invite')).text()).toContain('href="/auth/google/start"');
    expect(at(await go(`/auth/google/callback?state=${await toGoogle()}&code=c`))).toBe('/?join=1');
    const { then } = await (await go('/api/join', { personal: false })).json() as { then: string };
    expect(await (await go(then)).text()).toContain('value="pages:create" checked');
  });
  it('production has no such page', async () => {
    env.APP_ORIGIN = 'https://app.tiffin.club';
    expect(await (await go('/auth/invite')).text()).not.toContain('Invite only');
  });
  it('the doctor comes back to itself the same way', async () => {
    expect(at(await go(`/auth/google/callback?state=${await toGoogle('/mcp/doctor')}&error=access_denied`))).toBe('/mcp/doctor?auth_error=ACCESS_DENIED');
  });
});
