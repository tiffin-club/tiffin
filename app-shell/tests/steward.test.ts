import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetPerson } from '../src/account/forget.js';
import { handle } from '../src/core.js';
import { STEWARD_MS } from '../src/page/steward.js';
import { d1 } from './d1.js';

/*
 * A library's steward: somebody in tiffin whom GitHub says runs the open source project that works stand on (CONTEXT.md). GitHub is
 * stood in for here, by what its documents say it answers; that it does so is seen on the real host alone.
 */
const ORIGIN = 'https://staging.tiffin.club', KEY = 'gho_theKeyThatMustBeNowhere', RENEW = 'ghr_whatRenewsIt', MAIL = 'dana@example.com';
const LIB = 'https://github.com/Dana/Sea', ORG = 'https://github.com/harbour/tide';
const DANA = { id: 7, login: 'Dana', email: MAIL }, KIM = { id: 9, login: 'kim' };
const own = (over: object = {}): object => ({ id: 70, full_name: 'Dana/Sea', html_url: LIB, private: false, owner: { id: 7, type: 'User' }, permissions: { admin: true, maintain: true, push: true, triage: true, pull: true }, ...over });
const org = (mine: object | undefined, over: object = {}): object => ({ id: 80, full_name: 'harbour/tide', html_url: ORG, private: false, owner: { id: 800, type: 'Organization' }, ...(mine ? { permissions: mine } : {}), ...over });
const PUSH = { admin: false, maintain: false, push: true, triage: true, pull: true };

type Call = { url: string; method: string; body: string; headers: Headers };
/** GitHub, with who is signed in there and what stands at each address; a Response is answered as it is. */
function github(who: object, repos: Record<string, object>): { calls: Call[] } {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    calls.push({ url, method: init.method ?? 'GET', body: String(init.body ?? ''), headers: new Headers(init.headers) });
    if (url === 'https://github.com/login/oauth/access_token') return Response.json({ access_token: KEY, refresh_token: RENEW, expires_in: 28800, scope: '', token_type: 'bearer' });
    if (url.startsWith('https://api.github.com/applications/')) return new Response(null, { status: 204 });
    if (url === 'https://api.github.com/user') return Response.json(who);
    const r = repos[url.replace('https://api.github.com', '')];
    return r instanceof Response ? r : r ? Response.json(r) : Response.json({ message: 'Not Found' }, { status: 404 });
  });
  return { calls };
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

const sha = async (t: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function world(more: object = { GH_OAUTH_CLIENT_ID: 'app', GH_OAUTH_CLIENT_SECRET: 'its-secret' }) {
  const { db, raw } = d1(), env = { DB: db, APP_ORIGIN: ORIGIN, ...more };
  const who = async (id: string) => {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(id, id + '@x', id + ' Lastname');
    const cookie = (id + 'cookiecookiecookie').slice(0, 16);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sha(cookie), id, Date.now() + 1e12);
    return browser('tf_sess=' + cookie);
  };
  const browser = (session = '', device = '') => {
    const go = async (path: string, init: RequestInit = {}): Promise<Response> => {
      const r = await handle(new Request(ORIGIN + path, { ...init, headers: { ...init.headers as object, cookie: [session, device].filter(Boolean).join('; ') } }), env as never);
      device = /tf_dev=[^;]+/.exec(r.headers.getSetCookie().join())?.[0] ?? device;
      return r;
    };
    const say = (body: object, headers: object = { 'x-tiffin': '1' }): Promise<Response> => go('/api/library/steward', { method: 'POST', headers: headers as HeadersInit, body: JSON.stringify(body) });
    const start = async (url: string): Promise<URL> => new URL((await (await say({ url })).json() as { go: string }).go);
    /** To GitHub and back: what the app is told. */
    const ask = async (url: string): Promise<string> => { const to = await start(url); return told(await go(`/auth/github/callback?code=c&state=${to.searchParams.get('state')}`)); };
    /** Signed in as they are, at another browser; and this browser, signed in as somebody else. */
    const elsewhere = () => browser(session, 'tf_dev=anotherBrowsersDevice'), handed = (to: { session: string }) => browser(to.session, device);
    return { go, say, start, ask, session, elsewhere, handed };
  };
  const built = async (url: string): Promise<string> => (await handle(new Request(`${ORIGIN}/api/built?url=${encodeURIComponent(url)}`), env as never)).text();
  const by = async (url: string): Promise<{ name: string; picture: string; github: string }[] | undefined> => (JSON.parse(await built(url)) as { stewards?: never }).stewards;
  return { db, raw, env, who, browser, built, by };
}
const told = (r: Response): string => { const to = new URL(r.headers.get('location')!); expect([r.status, to.origin, to.pathname]).toEqual([302, ORIGIN, '/']); return to.searchParams.get('steward')!; };

describe('a library\'s steward', () => {
  it('goes to GitHub asking for nothing, and comes back standing beside the project by name', async () => {
    const w = await world(), dana = await w.who('dana'), { calls } = github(DANA, { '/repos/Dana/Sea': own() });
    const to = await dana.start(LIB + '.git');
    expect(to.origin + to.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(to.searchParams.has('scope')).toBe(false);
    expect(Object.fromEntries(to.searchParams)).toMatchObject({ client_id: 'app', redirect_uri: ORIGIN + '/auth/github/callback', code_challenge_method: 'S256', prompt: 'select_account' });
    const back = await dana.go(`/auth/github/callback?code=c&state=${to.searchParams.get('state')}`);
    expect(back.headers.get('location')).toBe(ORIGIN + '/?steward=ok&of=Dana%2FSea');
    // However its address is written, and as they are shown to others: no more of the name they signed in with.
    for (const url of [LIB, LIB.toLowerCase()]) expect(await w.by(url)).toEqual([{ name: 'dana', picture: '', github: 'Dana' }]);
    // It is offered where nobody stands, and only where GitHub can be asked.
    expect((JSON.parse(await w.built('https://github.com/dana/other')) as { asks?: true }).asks).toBe(true);
    expect(JSON.parse(await w.built(LIB))).not.toHaveProperty('asks');
    Object.assign(w.env, { GH_OAUTH_CLIENT_ID: '' }); expect(JSON.parse(await w.built('https://github.com/dana/other'))).not.toHaveProperty('asks'); Object.assign(w.env, { GH_OAUTH_CLIENT_ID: 'app' });
    expect(calls.every((c) => c.headers.get('user-agent')?.startsWith('tiffin.club'))).toBe(true);
  });
  it.each([
    ['the owner of their own', DANA, LIB, own(), 'ok'], ['whoever pushes to somebody\'s own', KIM, LIB, own({ permissions: PUSH }), 'NOT_STEWARD'],
    ['an organization\'s admin', KIM, ORG, org({ ...PUSH, admin: true, maintain: true }), 'ok'], ['an organization\'s maintainer', KIM, ORG, org({ ...PUSH, maintain: true }), 'ok'],
    ['whoever may only push', KIM, ORG, org(PUSH), 'NOT_STEWARD'], ['one GitHub says nothing of', KIM, ORG, org(undefined), 'CANNOT_TELL'],
    ['the owner of one that is not public', DANA, LIB, own({ private: true }), 'NOT_PUBLIC'], ['whoever asks of one that is not there', DANA, LIB, undefined, 'NOT_PUBLIC'],
    ['the admin of a collection of others\' projects', KIM, 'https://github.com/google/fonts', org({ ...PUSH, admin: true }, { html_url: 'https://github.com/google/fonts' }), 'COLLECTION'],
    ['anyone while GitHub is in trouble', DANA, LIB, new Response('', { status: 502 }), 'NO_ANSWER'], ['anyone led out of GitHub\'s own', DANA, LIB, new Response('', { status: 301, headers: { location: 'https://elsewhere.example/repos' } }), 'NO_ANSWER'],
  ])('is, or is not: %s', async (_, who, url, repo, said) => {
    const w = await world(), before = await w.built(url), one = await w.who('one'), { calls } = github(who, repo ? { [url.replace('https://github.com', '/repos')]: repo } : {});
    expect(await one.ask(url)).toBe(said);
    if (said !== 'ok') expect(await w.built(url)).toBe(before); else expect(await w.by(url)).toHaveLength(1);
    // The key is asked of GitHub alone, and is ended whatever came of it.
    expect(calls.filter((c) => c.headers.get('authorization')?.includes(KEY)).every((c) => new URL(c.url).hostname === 'api.github.com')).toBe(true);
    expect(calls.filter((c) => c.method === 'DELETE').map((c) => [c.url, c.body])).toEqual([['https://api.github.com/applications/app/token', JSON.stringify({ access_token: KEY })]]);
  });
  it('says of it what they like, on its page, for as long as they run it', async () => {
    const w = await world(), dana = await w.who('dana'), eve = await w.who('eve'); github(DANA, { '/repos/Dana/Sea': own() });
    expect((await dana.say({ url: LIB, words: 'Early' })).status).toBe(403);
    await dana.ask(LIB); expect(await (await dana.say({ url: LIB, words: '  One thread,\n sky and sea. ' })).json()).toEqual({ words: 'One thread, sky and sea.' });
    expect((await eve.say({ url: LIB, words: 'Mine now' })).status).toBe(403);
    expect(await w.by(LIB)).toEqual([{ name: 'dana', picture: '', github: 'Dana', words: 'One thread, sky and sea.' }]);
    expect((await (await dana.go('/api/built?url=' + encodeURIComponent(LIB))).json() as { stewards: object[] }).stewards[0]).toMatchObject({ me: true });
    // Asked of GitHub again, it stays; long words are cut; nothing takes it off; and it goes with them.
    await dana.ask(LIB); expect((await w.by(LIB))![0]).toMatchObject({ words: 'One thread, sky and sea.' });
    expect((await (await dana.say({ url: LIB, words: 'a'.repeat(400) })).json() as { words: string }).words).toHaveLength(120);
    await dana.say({ url: LIB, words: '' }); expect((await w.by(LIB))![0]).not.toHaveProperty('words');
    w.raw.exec("UPDATE library_stewards SET until = 1"); expect((await dana.say({ url: LIB, words: 'Late' })).status).toBe(403);
  });
  it('leaves no key and no address of theirs anywhere', async () => {
    const w = await world(), dana = await w.who('dana'), log = [vi.spyOn(console, 'error'), vi.spyOn(console, 'log')].map((s) => s.mockImplementation(() => undefined));
    github(DANA, { '/repos/Dana/Sea': own() });
    expect(await dana.ask(LIB)).toBe('ok');
    const kept = JSON.stringify((w.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map(({ name }) => w.raw.prepare(`SELECT * FROM ${name}`).all()));
    expect(kept).toContain('"login":"Dana"');
    for (const s of [KEY, RENEW, MAIL]) expect(kept + JSON.stringify(log.map((l) => l.mock.calls))).not.toContain(s);
  });
  it('is only whoever set out, in the browser they set out in, once', async () => {
    const w = await world(), dana = await w.who('dana'), eve = await w.who('eve'); github(DANA, { '/repos/Dana/Sea': own() });
    const nothing = await w.built(LIB), way = async (): Promise<string> => `/auth/github/callback?code=c&state=${(await dana.start(LIB)).searchParams.get('state')}`;
    await eve.start(LIB);
    expect(told(await eve.go(await way()))).toBe('STATE_INVALID');
    const way1 = await way(), way2 = await way();
    expect([told(await dana.handed(eve).go(way1)), told(await dana.elsewhere().go(way2))]).toEqual(['STATE_INVALID', 'STATE_INVALID']);
    expect(told(await w.browser().go(await way()))).toBe('STATE_INVALID');
    expect(told(await dana.go((await way()).replace('code=c', 'error=access_denied')))).toBe('ACCESS_DENIED');
    expect(await w.built(LIB)).toBe(nothing);
    const once = await way();
    expect([told(await dana.go(once)), told(await dana.go(once))]).toEqual(['ok', 'STATE_INVALID']);
  });
  it('is asked by the app, of somebody signed in: a link makes nobody one', async () => {
    const w = await world(), dana = await w.who('dana');
    expect((await dana.say({ url: LIB }, {})).status).toBe(403);
    expect((await w.browser().say({ url: LIB })).status).toBe(401);
    expect((await dana.say({ url: 'https://example.com/a/b' })).status).toBe(400);
    expect((await dana.go('/api/library/steward')).status).toBe(404);
  });
  it('may be several; each leaves alone, by hand or with their account', async () => {
    const w = await world(), dana = await w.who('dana'), kim = await w.who('kim'), nothing = await w.built(ORG), admin = org({ ...PUSH, admin: true });
    github(DANA, { '/repos/harbour/tide': admin }); await dana.ask(ORG);
    github(KIM, { '/repos/harbour/tide': admin }); await kim.ask(ORG);
    expect((await w.by(ORG))!.map((s) => s.github)).toEqual(['Dana', 'kim']);
    expect(await (await dana.say({ url: ORG, on: false })).json()).toEqual({ ok: true });
    expect((await w.by(ORG))!.map((s) => s.github)).toEqual(['kim']);
    await forgetPerson({ DB: w.db }, 'kim');
    expect(await w.built(ORG)).toBe(nothing);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM library_stewards').get()).toEqual({ n: 0 });
  });
  it('stands for ninety days, and is then as if never said; asked again and no more its steward, at once', async () => {
    const w = await world(), dana = await w.who('dana'), nothing = await w.built(ORG);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() });
    github(DANA, { '/repos/harbour/tide': org({ ...PUSH, admin: true }) });
    await dana.ask(ORG); vi.setSystemTime(Date.now() + STEWARD_MS - 1000);
    expect(await w.by(ORG)).toHaveLength(1);
    vi.setSystemTime(Date.now() + 1000);
    expect(await w.built(ORG)).toBe(nothing);
    await dana.ask(ORG); expect(await w.by(ORG)).toHaveLength(1);
    github(DANA, { '/repos/harbour/tide': org(undefined) });
    expect(await dana.ask(ORG)).toBe('CANNOT_TELL'); expect(await w.by(ORG)).toHaveLength(1);
    github(DANA, { '/repos/harbour/tide': org(PUSH) });
    expect(await dana.ask(ORG)).toBe('NOT_STEWARD'); expect(await w.built(ORG)).toBe(nothing);
  });
  it('is of the repository and not of its address: one renamed keeps them at both, and what takes the old one takes it from them', async () => {
    const w = await world(), dana = await w.who('dana'), kim = await w.who('kim'), NEW = 'https://github.com/Dana/Ocean';
    github(DANA, { '/repos/Dana/Sea': new Response('', { status: 301, headers: { location: 'https://api.github.com/repositories/70' } }), '/repositories/70': own({ full_name: 'Dana/Ocean', html_url: NEW }) });
    expect(await dana.ask(LIB)).toBe('ok');
    for (const url of [LIB, NEW]) expect((await w.by(url))!.map((s) => s.github)).toEqual(['Dana']);
    // Another repository stands at the old address now, and its owner says so.
    github(KIM, { '/repos/Dana/Sea': own({ id: 71, owner: { id: 9, type: 'User' } }) });
    expect(await kim.ask(LIB)).toBe('ok');
    expect([(await w.by(LIB))!.map((s) => s.github), (await w.by(NEW))!.map((s) => s.github)]).toEqual([['kim'], ['Dana']]);
    await dana.say({ url: NEW, on: false }); expect(await w.by(NEW)).toBeUndefined();
  });
  it('a fork\'s owner is the fork\'s alone', async () => {
    const w = await world(), kim = await w.who('kim'), FORK = 'https://github.com/kim/Sea', nothing = await w.built(LIB);
    github(KIM, { '/repos/Dana/Sea': own({ permissions: PUSH }), '/repos/kim/Sea': own({ id: 99, html_url: FORK, fork: true, owner: { id: 9, type: 'User' } }) });
    expect([await kim.ask(FORK), await kim.ask(LIB)]).toEqual(['ok', 'NOT_STEWARD']);
    expect(await w.built(LIB)).toBe(nothing);
  });
  it('is no one where no GitHub app is set: there are no such addresses', async () => {
    const w = await world({}), dana = await w.who('dana');
    const said = await dana.say({ url: LIB }), none = await dana.go('/api/nothing', { method: 'POST' });
    expect([said.status, await said.text()]).toEqual([none.status, await none.text()]);
    expect((await dana.go('/auth/github/callback?code=c&state=s')).headers.get('location')).toBe(ORIGIN + '/');
  });
});
