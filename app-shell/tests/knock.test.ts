import { beforeEach, describe, expect, it } from 'vitest';
import { connector } from '../src/connector/routes.js';
import { d1 } from './d1.js';

/*
 * Owner 2026-12-27: a person tells their agent they want tiffin, and the agent comes and asks to be let in by itself. It
 * learns nothing of anyone, and holds no key, until its person allows it on their own screen.
 */
const O = 'https://staging.tiffin.club', GRANT = 'urn:ietf:params:oauth:grant-type:device_code';
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
type Ask = { device_code: string; user_code: string; verification_uri: string; verification_uri_complete: string; expires_in: number; interval: number };
type Keys = { client_id: string; access_token: string; refresh_token: string; scope: string; mcp_url: string };
let raw: ReturnType<typeof d1>['raw'], env: Record<string, unknown>;
beforeEach(async () => {
  const w = d1();
  raw = w.raw;
  for (const p of ['A', 'B']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run('p' + p, `person-${p}@x.y`, 'Person ' + p);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sha('session-token-p' + p), 'p' + p, Date.now() + 9e9);
  }
  env = { DB: w.db, APP_ORIGIN: O };
});
const go = async (path: string, init: RequestInit = {}): Promise<Response> => (await connector(new Request(path.startsWith('http') ? path : O + path, init), env as never))!;
const as = (p: string) => ({ cookie: 'tf_sess=session-token-p' + p });
const asks = async (client_name?: string): Promise<Ask> => (await (await go('/oauth/device', { method: 'POST', body: JSON.stringify({ client_name }) })).json()) as Ask;
const polls = (a: Ask): Promise<Response> => go('/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: GRANT, device_code: a.device_code }) });
const told = async (r: Response): Promise<unknown[]> => [r.status, ((await r.json()) as { error: string }).error];
const page = async (a: Ask, p = 'A'): Promise<string> => (await go(a.verification_uri, { headers: as(p) })).text();
const csrfOf = (html: string): string => html.match(/name="csrf" value="([^"]+)"/)![1]!;
const answer = (a: Ask, decision: string, csrf: string, p = 'A'): Promise<Response> => go(a.verification_uri, { method: 'POST', headers: as(p), body: new URLSearchParams({ csrf, decision }) });
const apps = async (p = 'A'): Promise<{ name: string; may: string[] }[]> => ((await (await go('/api/connectors', { headers: as(p) })).json()) as { apps: { name: string; may: string[] }[] }).apps;

describe('an agent that comes first', () => {
  it('is given a code to keep, and a link and four letters for its person', async () => {
    const r = await go('/oauth/device', { method: 'POST', body: JSON.stringify({ client_name: 'Codex' }) }), a = (await r.json()) as Ask;
    expect([r.status, r.headers.get('cache-control'), r.headers.get('access-control-allow-origin')]).toEqual([200, 'no-store', '*']);
    expect(a.user_code).toMatch(/^[ACDEFGHJKMNPQRTUVWXY34679]{4}$/);
    expect(a.verification_uri).toMatch(new RegExp(`^${O}/in/[A-Za-z0-9_-]{22}$`));
    expect([a.verification_uri_complete, a.expires_in, a.interval]).toEqual([a.verification_uri, 900, 5]);
    // Kept as a hash, and never in what the person is sent to.
    expect(JSON.stringify(raw.prepare('SELECT * FROM held').all())).not.toContain(a.device_code);
    const meta = (await (await go('/.well-known/oauth-authorization-server')).json()) as { device_authorization_endpoint: string; grant_types_supported: string[] };
    expect([meta.device_authorization_endpoint, meta.grant_types_supported.includes(GRANT)]).toEqual([O + '/oauth/device', true]);
  });
  it('holds no key and is told of nobody until its person allows it, then takes its keys once', async () => {
    const a = await asks('Codex');
    expect(await told(await polls(a))).toEqual([400, 'authorization_pending']);
    const html = await page(a);
    expect(html).toContain('It calls itself “Codex”');
    expect(html).toContain(`>${a.user_code}</p>`);
    expect(html).toContain('person-A@x.y');
    const waiting = await polls(a);
    expect(await waiting.clone().text()).not.toMatch(/person-|"pA"|_token/);
    expect(raw.prepare('SELECT COUNT(*) AS n FROM app_tokens').get()).toEqual({ n: 0 });
    expect(await (await answer(a, 'allow', csrfOf(html))).text()).toContain('Your agent is in');
    const r = await polls(a), k = (await r.json()) as Keys;
    expect([r.status, k.scope, k.mcp_url]).toEqual([200, 'pages:create pages:edit comments', O + '/mcp']);
    expect(JSON.stringify(k)).not.toContain('person-A');
    expect(await told(await polls(a))).toEqual([400, 'expired_token']);
    expect(await apps()).toMatchObject([{ name: 'Codex', may: ['pages:create', 'pages:edit', 'comments'] }]);
    const renewed = await go('/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: k.refresh_token, client_id: k.client_id }) });
    expect(renewed.status).toBe(200);
  });
  it('is given nothing where its person says it is not theirs', async () => {
    const a = await asks('Codex');
    expect(await (await answer(a, 'deny', csrfOf(await page(a)))).text()).toContain('Not let in');
    expect(await told(await polls(a))).toEqual([400, 'access_denied']);
    expect(await apps()).toEqual([]);
  });
  it('is let in only by the person the page was shown to, for the agent it named, once', async () => {
    const a = await asks('Codex'), b = await asks('Grok'), csrf = csrfOf(await page(a));
    expect((await answer(a, 'allow', csrf, 'B')).status).toBe(303);
    expect((await answer(b, 'allow', csrfOf(await page(a)))).status).toBe(303);
    expect((await answer(a, 'allow', 'none')).status).toBe(303);
    expect(await told(await polls(a))).toEqual([400, 'authorization_pending']);
    const [one, two] = [csrfOf(await page(a)), csrfOf(await page(a, 'B'))];
    await answer(a, 'allow', one);
    // Answered already: another person sees that it is over, and not whose it is.
    const late = await (await answer(a, 'allow', two, 'B')).text();
    expect(late).toContain('This request is over');
    expect(late).not.toContain('person-A');
    expect([(await apps()).length, (await polls(a)).status, (await apps()).length, (await apps('B')).length]).toEqual([0, 200, 1, 0]);
  });
  it('sends its person, signed out, to sign in and back to the same request', async () => {
    const a = await asks('Codex'), r = await go(a.verification_uri);
    expect([r.status, r.headers.get('location')]).toEqual([302, '/auth/google/start']);
    expect(raw.prepare("SELECT value FROM held WHERE key LIKE 'then:%'").get()).toEqual({ value: JSON.stringify(new URL(a.verification_uri).pathname) });
  });
  it('is over after its fifteen minutes, or where no agent ever asked', async () => {
    const a = await asks('Codex');
    raw.prepare('UPDATE held SET expires_at = 1').run();
    expect(await told(await polls(a))).toEqual([400, 'expired_token']);
    expect(await page(a)).toContain('This request is over');
    expect(await (await go('/in/' + 'x'.repeat(22), { headers: as('A') })).text()).toContain('This request is over');
  });
  it('writes the name it gave as plain words, and wears no known app\'s mark', async () => {
    const html = await page(await asks('<img src=x> Claude'));
    expect(html).toContain('It calls itself “img src=x Claude”');
    expect(html).not.toContain('<svg');
  });
  it('is said to add to the Lounge too, where works go there by themselves', async () => {
    const a = await asks('Codex');
    expect(await page(a)).toContain('Add private pages to your Mine');
    env.LOUNGE_BY_ITSELF = 'on';
    expect(await page(a)).toContain('Add pages to your Mine and the Lounge');
  });
  it('switched off before and let in anew, starts again: what it held before stays ended', async () => {
    const first = await asks('Codex');
    await answer(first, 'allow', csrfOf(await page(first)));
    const old = (await (await polls(first)).json()) as Keys;
    await go('/api/connectors', { method: 'POST', headers: { ...as('A'), 'x-tiffin': '1' }, body: JSON.stringify({ name: 'Codex', on: false }) });
    const again = await asks('Codex');
    await answer(again, 'allow', csrfOf(await page(again)));
    const now = (await (await polls(again)).json()) as Keys;
    const call = async (t: string): Promise<number> => (await go('/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + t }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }) })).status;
    expect([await call(old.access_token), await call(now.access_token)]).toEqual([401, 200]);
  });
});
