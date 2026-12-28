import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { hold } from '../src/account/held.js';
import { connector } from '../src/connector/routes.js';
import { bringsOne, noneLeft } from '../web/src/one-agent.js';
import { d1 } from './d1.js';

/*
 * Owner 2026-12-27: after signing in, at least one agent has to be connected. A new account is asked for one; whoever was here
 * already is not, and what a link shows stays open to look at.
 */
const O = 'https://staging.tiffin.club', DEV = 'device-of-somebody-new';
let env: Record<string, unknown>, raw: ReturnType<typeof d1>['raw'], db: D1Database, cookie: string;
beforeEach(() => { ({ db, raw } = d1()); env = { DB: db, APP_ORIGIN: O, GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'y' }; cookie = 'tf_dev=' + DEV; });
const ask = async (path: string, body?: unknown): Promise<Response> => (await account(new Request(O + path, { headers: { cookie, 'x-tiffin': '1' }, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) }), env as never))!;
const me = async (): Promise<{ person: unknown; needsAgent?: boolean }> => (await (await ask('/api/me')).json()) as { person: unknown; needsAgent?: boolean };
/** Somebody Google has just told us of, joining as the app has them do it. */
const join = async (email = 'new@example.com'): Promise<void> => {
  await hold(db, 'join:' + DEV, { sub: 'new1', email, name: 'New', picture: '' }, 600);
  cookie += '; ' + (await ask('/api/join', { personal: false })).headers.getSetCookie()[0]!.split(';')[0]!;
};
const go = async (path: string, init: RequestInit = {}): Promise<Response> => (await connector(new Request(O + path, init), env as never))!;

describe('a new account', () => {
  it('is asked for an agent until one is let in by a pasted line, and not again once it is gone', async () => {
    await join();
    expect((await me()).needsAgent).toBe(true);
    const { code } = (await (await go('/api/connectors/pair', { method: 'POST', headers: { cookie, 'x-tiffin': '1' } })).json()) as { code: string };
    expect((await me()).needsAgent).toBe(true);
    await go('/oauth/pair', { method: 'POST', body: JSON.stringify({ code, client_name: 'Codex' }) });
    expect((await me()).needsAgent === undefined).toBe(true);
    await go('/api/connectors', { method: 'DELETE', headers: { cookie, 'x-tiffin': '1' }, body: JSON.stringify({ name: 'Codex' }) });
    expect((await me()).needsAgent === undefined).toBe(true);
  });
  it('goes on as soon as its person allows an agent that came first', async () => {
    await join();
    const { verification_uri } = (await (await go('/oauth/device', { method: 'POST', body: JSON.stringify({ client_name: 'Codex' }) })).json()) as { verification_uri: string };
    const path = verification_uri.slice(O.length), csrf = (await (await go(path, { headers: { cookie } })).text()).match(/name="csrf" value="([^"]+)"/)![1]!;
    await go(path, { method: 'POST', headers: { cookie }, body: new URLSearchParams({ csrf, decision: 'allow' }) });
    expect((await me()).needsAgent === undefined).toBe(true);
  });
  it('of the test sign-in is asked nothing', async () => {
    await join('test-1@staging.tiffin.club');
    expect((await me()).needsAgent === undefined).toBe(true);
  });
});

describe('whoever was here before', () => {
  it('is asked nothing', async () => {
    // As the migration leaves an account made before it.
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at, agent_at) VALUES ('g_new1', 'old@example.com', 'Old', '', 0, 0)").run();
    await hold(db, 'join:' + DEV, { sub: 'new1', email: 'old@example.com', name: 'Old', picture: '' }, 600);
    cookie += '; ' + (await ask('/api/join', { personal: false })).headers.getSetCookie()[0]!.split(';')[0]!;
    expect((await me()).needsAgent === undefined).toBe(true);
  });
});

describe('when it stands on the screen', () => {
  const at = { needsAgent: true, guest: false, curtain: 'closed', profile: false };
  it('is once joining is done, and never for one who has an agent', () => {
    expect(bringsOne(at)).toBe(true);
    expect(bringsOne({ ...at, curtain: 'open' })).toBe(false);
    expect(bringsOne({ ...at, needsAgent: undefined })).toBe(false);
  });
  it('gives way to the work a link brought them to, and to their own page', () => {
    expect(bringsOne({ ...at, guest: true })).toBe(false);
    expect(bringsOne({ ...at, profile: true })).toBe(false);
  });
});

describe('when the last of them has gone', () => {
  const at = { bringing: true, person: true, ais: [], withHermes: false };
  it('brings them to connecting as they speak, once it is known that none is left', () => {
    expect(noneLeft(at)).toBe(true);
    expect(noneLeft({ ...at, bringing: false })).toBe(false);
    expect(noneLeft({ ...at, ais: null })).toBe(false);
    expect(noneLeft({ ...at, ais: [{ name: 'Codex' }] })).toBe(false);
    expect(noneLeft({ ...at, person: false })).toBe(false);
  });
  it('leads back to the work by Escape, and by itself soon after one is in', () => {
    const read = (f: string): string => readFileSync(new URL('../web/src/' + f, import.meta.url), 'utf8');
    expect(read('App.tsx')).toMatch(/sheet\.current = [^;]*\|\| noneIn \|\|/);
    expect(read('App.tsx')).toMatch(/bringing \? 'comes'/);
    expect(read('useAsks.ts')).toMatch(/why === 'comes' \? COMES_MS : APPS_MS/);
  });
  it('is seen as gone once its keys have run out', async () => {
    await join();
    const { code } = (await (await go('/api/connectors/pair', { method: 'POST', headers: { cookie, 'x-tiffin': '1' } })).json()) as { code: string };
    await go('/oauth/pair', { method: 'POST', body: JSON.stringify({ code, client_name: 'Codex' }) });
    const apps = async (): Promise<{ name: string; live: boolean }[]> => ((await (await go('/api/connectors', { headers: { cookie } })).json()) as { apps: { name: string; live: boolean }[] }).apps;
    expect((await apps()).filter((a) => a.live).map((a) => a.name).join()).toBe('Codex');
    // Its keys run out by themselves.
    raw.prepare('UPDATE app_tokens SET expires_at = 1').run();
    expect((await apps()).filter((a) => a.live).length).toBe(0);
  });
});
