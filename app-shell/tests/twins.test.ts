import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { type Env } from '../src/worker.js';
import { HOSTS, twinWorld, type At, type TwinWorld } from './twin-world.js';

/*
 * Owner 2026-12-22: the two twins are one person's, and each host keeps its own session. A code good once, for a minute, on
 * one origin takes them across; each twin's app may read the other's API, letter for letter those two origins, and
 * production neither hands anyone on nor answers anyone else's origin.
 */
const TWIN_SIBLINGS = `${HOSTS.staging},${HOSTS.hermes}`, PROD = 'https://app.tiffin.club';
const world = (more: Partial<Env> = {}): Promise<TwinWorld> => twinWorld({ TWIN_SIBLINGS, ...more });
const hand = (w: TwinWorld, to: unknown = HOSTS.hermes, person = 'p1', at: At = 'staging', headers = {}) => w.go(at, '/api/auth/handoff', 'POST', { to }, person, headers);
const open = (w: TwinWorld, url: string, at: At = 'hermes', headers = {}) => w.send(at, new URL(url).pathname + new URL(url).search, { headers });
const went = (r: Response) => [r.status, r.headers.get('location'), r.headers.get('set-cookie')];
const FAILED = [302, `${HOSTS.hermes}/?auth_error=HANDOFF`, null];
afterEach(() => { vi.useRealTimers(); });

describe('a person taken from one twin to the other', () => {
  it('is signed in there as the same person, once, by a cookie of that host alone', async () => {
    const w = await world(), r = await hand(w);
    expect(r.status).toBe(200);
    const { url, expires_in } = await r.json() as { url: string; expires_in: number };
    expect([url, expires_in]).toEqual([expect.stringMatching(/^https:\/\/hermes\.tiffin\.club\/auth\/handoff\?code=[A-Za-z0-9_-]{24,}$/), 60]);
    // The code is not kept as it is, and who was handed on is written down without it.
    const code = new URL(url).searchParams.get('code')!;
    expect(JSON.stringify([w.raw.prepare('SELECT * FROM held').all(), w.raw.prepare('SELECT * FROM audit_log').all()])).not.toContain(code);
    expect(w.raw.prepare("SELECT actor, target, place FROM audit_log WHERE action = 'auth.handoff'").all()).toEqual([{ actor: 'p1', target: HOSTS.hermes, place: HOSTS.staging }]);
    const arrived = await open(w, url), cookie = arrived.headers.get('set-cookie')!;
    expect([arrived.status, arrived.headers.get('location')]).toEqual([302, `${HOSTS.hermes}/?auth=ok`]);
    expect(cookie).toMatch(/^tf_sess=[A-Za-z0-9_-]{32,}; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/);
    const me = await (await w.send('hermes', '/api/me', { headers: { cookie: cookie.split(';')[0]! } })).json();
    expect(me).toMatchObject({ person: { email: 'p1@x' } });
    expect(went(await open(w, url))).toEqual(FAILED);
  });
  it('is not, by a code made up, late, or opened on another origin or from another site', async () => {
    const w = await world(), url = async () => ((await (await hand(w)).json()) as { url: string }).url;
    expect(went(await open(w, `${HOSTS.hermes}/auth/handoff?code=${'x'.repeat(32)}`))).toEqual(FAILED);
    expect(went(await open(w, `${HOSTS.hermes}/auth/handoff?code=short`))).toEqual(FAILED);
    expect(went(await open(w, `${HOSTS.hermes}/auth/handoff`))).toEqual(FAILED);
    const elsewhere = await url();
    expect(went(await open(w, elsewhere, 'staging'))).toEqual([302, `${HOSTS.staging}/?auth_error=HANDOFF`, null]);
    expect(went(await open(w, elsewhere))).toEqual(FAILED);
    expect(went(await open(w, await url(), 'hermes', { 'sec-fetch-site': 'cross-site' }))).toEqual(FAILED);
    expect((await open(w, await url(), 'hermes', { 'sec-fetch-site': 'same-site' })).headers.get('location')).toBe(`${HOSTS.hermes}/?auth=ok`);
    vi.useFakeTimers({ toFake: ['Date'] });
    const late = await url(); vi.setSystemTime(Date.now() + 61_000);
    expect(went(await open(w, late))).toEqual(FAILED);
  });
  it('is asked for by the app, signed in, to a twin named whole, ten times a minute', async () => {
    const w = await world();
    expect((await hand(w, HOSTS.hermes, 'p1', 'staging', { 'x-tiffin': '' })).status).toBe(403);
    expect([(await hand(w, HOSTS.hermes, '')).status]).toEqual([401]);
    for (const to of ['https://evil.example', PROD, HOSTS.staging, HOSTS.hermes + '/', HOSTS.hermes + '.evil.example', 'hermes.tiffin.club', null]) {
      const r = await hand(w, to);
      expect([to, r.status, await r.json()]).toEqual([to, 403, { error: 'NOT_SIBLING' }]);
    }
    vi.useFakeTimers({ toFake: ['Date'], now: new Date().setSeconds(0, 0) });
    for (let i = 0; i < 10; i++) expect((await hand(w)).status).toBe(200);
    expect(await (await hand(w)).json()).toEqual({ error: 'TOO_MANY' });
    expect((await hand(w, HOSTS.hermes, 'p2')).status).toBe(200);
  });
  it('is held to the twins\' list of people, when asked and when arriving', async () => {
    const w = await world({ TWIN_PEOPLE: 'p1@x' });
    expect(await (await hand(w, HOSTS.hermes, 'p2')).json()).toEqual({ error: 'NOT_INVITED' });
    const { url } = await (await hand(w)).json() as { url: string };
    w.raw.prepare("UPDATE people SET email = 'gone@x' WHERE id = 'p1'").run();
    expect(went(await open(w, url))).toEqual(FAILED);
  });
});

describe('one twin\'s app asking the other\'s API', () => {
  const pre = (w: TwinWorld, origin: string, path = '/api/subscriptions') => w.send('staging', path, { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'x-tiffin' } });
  const cors = (r: Response) => [...r.headers.keys()].filter((k) => k.startsWith('access-control-'));
  it('is let in by its whole origin, with the person\'s session, before and at the request', async () => {
    const w = await world(), p = await pre(w, HOSTS.hermes);
    expect([p.status, p.headers.get('access-control-allow-origin'), p.headers.get('access-control-allow-credentials'), p.headers.get('vary')]).toEqual([204, HOSTS.hermes, 'true', 'Origin']);
    expect(p.headers.get('access-control-allow-headers')).toBe('content-type, x-tiffin, x-tiffin-window');
    for (const [person, status] of [['p1', 200], ['', 401]] as const) {
      const r = await w.go('staging', '/api/subscriptions', 'GET', undefined, person, { origin: HOSTS.hermes });
      expect([r.status, r.headers.get('access-control-allow-origin'), r.headers.get('access-control-allow-credentials')]).toEqual([status, HOSTS.hermes, 'true']);
    }
    // A write still needs the app's own header.
    expect((await w.go('staging', '/api/subscriptions/seen-all', 'POST', { up_to: 0 }, 'p1', { origin: HOSTS.hermes, 'x-tiffin': '' })).status).toBe(403);
  });
  it('is let out by the app\'s own policy to that API alone, and production\'s policy is as it was', async () => {
    const w = await world(), policy = async (env: Env) => (await worker.fetch(new Request(env.APP_ORIGIN + '/') as never, env)).headers.get('content-security-policy')!.match(/connect-src [^;]*/)![0];
    expect(await policy(w.envOf('staging'))).toBe(`connect-src 'self' ${HOSTS.hermes}/api/ wss://api.elevenlabs.io`);
    expect(await policy(w.envOf('hermes'))).toBe(`connect-src 'self' ${HOSTS.staging}/api/ wss://api.elevenlabs.io`);
    expect(await policy({ ...w.envOf('staging'), APP_ORIGIN: PROD })).toBe("connect-src 'self' wss://api.elevenlabs.io");
  });
  it('is nobody else: no other origin, no page playing with none, no production', async () => {
    const w = await world();
    for (const origin of ['null', 'https://evil.example', PROD, 'https://tiffin.club', 'http://hermes.tiffin.club', HOSTS.hermes + ':8443', 'https://xhermes.tiffin.club']) {
      expect([origin, cors(await pre(w, origin))]).toEqual([origin, []]);
      expect([origin, cors(await w.go('staging', '/api/subscriptions', 'GET', undefined, 'p1', { origin }))]).toEqual([origin, []]);
    }
    // A twin told of no other answers as before.
    const alone = await twinWorld();
    expect(cors(await alone.go('staging', '/api/subscriptions', 'GET', undefined, 'p1', { origin: HOSTS.hermes }))).toEqual([]);
  });
  it('leaves what is open to anyone as it is, never with a session', async () => {
    const w = await world();
    for (const path of ['/mcp', '/api/channel/me', '/.well-known/oauth-authorization-server']) for (const method of ['OPTIONS', 'GET']) {
      const r = await w.send('staging', path, { method, headers: { origin: HOSTS.hermes } });
      expect([path, method, r.headers.get('access-control-allow-origin'), r.headers.get('access-control-allow-credentials')]).toEqual([path, method, '*', null]);
    }
  });
});

describe('production', () => {
  it('hands nobody on, takes nobody in and answers no other origin, whatever it is told', async () => {
    const w = await world(), env = { ...w.envOf('staging'), APP_ORIGIN: PROD, VAULT_SECRET: Buffer.alloc(32, 7).toString('base64') };
    const ask = (path: string, init: RequestInit = {}) => worker.fetch(new Request(PROD + path, init) as never, env);
    const cookie = 'tf_sess=' + 'sess-p1'.padEnd(32, '0');
    expect((await ask('/api/auth/handoff', { method: 'POST', headers: { cookie, 'x-tiffin': '1' }, body: JSON.stringify({ to: HOSTS.hermes }) })).status).toBe(404);
    const { url } = await (await hand(w)).json() as { url: string };
    const r = await ask('/auth/handoff' + new URL(url).search);
    expect([r.status, r.headers.get('set-cookie')]).toEqual([404, null]);
    for (const method of ['OPTIONS', 'GET']) {
      const a = await ask('/api/subscriptions', { method, headers: { cookie, origin: HOSTS.hermes } });
      expect([a.headers.get('access-control-allow-origin'), a.headers.get('access-control-allow-credentials'), a.headers.get('vary')]).toEqual([null, null, null]);
    }
  });
  it('is told of no twin, and no cookie anywhere names a domain', () => {
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    const lines = toml.split('\n').filter((l) => /^\s*[^#]*TWIN_SIBLINGS/.test(l));
    expect(lines.map((l) => l.match(/APP_ORIGIN = "([^"]+)"/)?.[1])).toEqual([HOSTS.staging, HOSTS.hermes]);
    for (const l of lines) expect(l).toContain(`TWIN_SIBLINGS = "${TWIN_SIBLINGS}"`);
    const src = new URL('../src/', import.meta.url);
    for (const f of readdirSync(src, { recursive: true }) as string[]) if (f.endsWith('.ts')) expect([f, /;\s*Domain=/i.test(readFileSync(new URL(f, src), 'utf8'))]).toEqual([f, false]);
  });
});
