import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carried } from '../src/carried/carried.js';
import { visitsDue } from '../src/carried/keeps.js';
import { openHost } from '../src/carried/open.js';
import core from '../src/core.js';
import { decide, reports } from '../src/page/report.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';

/*
 * An AI with no account and no connection puts a work up, and its person makes it theirs by the address it is given
 * (src/carried/open.ts). Three keys: the address's keeps, the frame's plays, the code sends, and is told the address again. All works here are made up.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
const DAY = 86_400_000, VAULT = btoa(String.fromCharCode(...new Uint8Array(32).fill(7))), OPEN = 'https://make.example';
type W = ReturnType<typeof world>;
interface A { s: number; t: string; j: Record<string, unknown> }
const place = (more: object = {}): W => world({ phone: 1000, rest: 1000 }, { VISITS: 'on', OPEN_HOST: 'make.example', LOUNGE_BY_ITSELF: 'on', VAULT_SECRET: VAULT, ...more });
const read = async (r: Response): Promise<A> => { const t = await r.text(); return { s: r.status, t, j: (() => { try { return JSON.parse(t) as Record<string, unknown>; } catch { return {}; } })() }; };
const open = async (w: W, path: string, body?: string, headers: Record<string, string> = {}): Promise<A> => (await w.timed(async () => read((await openHost(new Request(OPEN + path, body === undefined ? { headers } : { method: 'POST', body, headers }), w.env))!))).out;
const json = { 'content-type': 'application/json' };
const app = async (w: W, path: string, body?: object, cookie = ''): Promise<A> => (await w.timed(async () => read((await carried(new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie }, ...(body ? { body: JSON.stringify(body) } : {}) }), w.env))!))).out;
const rpc = async (w: W, method: string, params: object = {}): Promise<{ result: { tools?: { name: string }[]; isError?: boolean; content?: { text: string }[]; structuredContent?: { page: string; keep: string; ask: string } }; error?: { code: number } }> => (await open(w, '/mcp', JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), json)).j as never;
const tool = (w: W, name: string, args: object) => rpc(w, 'tools/call', { name, arguments: args });
/** A work put up, and its three keys. */
const up = async (w: W, body = html('Night'), headers: Record<string, string> = { 'content-type': 'text/html' }): Promise<{ page: string; k: string; code: string }> => {
  const a = await open(w, '/', body, headers); expect([a.s, a.j.problems]).toEqual([200, undefined]); await w.rest();
  return { page: a.j.page as string, k: new URL(a.j.keep as string).searchParams.get('k')!, code: a.j.code as string };
};
const signed = async (w: W, id: string): Promise<string> => { const t = (id + 'x'.repeat(20)).slice(0, 20), d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?1, ?1 || '@x.example', 'N', '', 1)").run(id); w.raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join(''), id, Date.now() + 90 * DAY); return 'tf_sess=' + t; };
const row = (w: W, id: string) => w.raw.prepare('SELECT made_by, link_gen, lounge_at FROM pages WHERE id = ?').get(id) as { made_by: string; link_gen: number; lounge_at: number | null } | undefined;
const goes = (w: W, id: string): unknown => w.raw.prepare('SELECT state, kinds FROM lounge_auto WHERE page_id = ?').get(id);
const env = (w: W) => w.env as unknown as { DB: D1Database; R2: R2Bucket };
const seen = async (w: W, path: string): Promise<number> => (await w.web(path, {}, null)).status;

describe('a work put up with no account', () => {
  it('has an address that opens it in the app, and tells the app what its frame is asked for by', async () => {
    const w = place(), u = await up(w), r = await read(await w.web(`/api/pages/${u.page}?k=${u.k}`, {}, null));
    expect([r.s, (r.j.look as { draft: boolean }).draft, /^g1\./.test(r.j.key as string)]).toEqual([200, true, true]);
    expect([await seen(w, `/play/${u.page}?k=${r.j.key as string}`), await seen(w, `/api/pages/${u.page}`), await seen(w, `/play/${u.page}`)]).toEqual([200, 403, 404]);
  });
  it('gives each key one thing to do: the address keeps, the frame plays, the code sends', async () => {
    const w = place(), u = await up(w), frame = (await read(await w.web(`/api/pages/${u.page}?k=${u.k}`, {}, null))).j.key as string, me = await signed(w, 'g_2');
    // The address's key is never what a frame is asked for by: the page in it could read it.
    expect(await seen(w, `/play/${u.page}?k=${u.k}`)).toBe(404);
    // The frame's opens nothing in the app, and keeps nothing; nor does the code.
    expect(await seen(w, `/api/pages/${u.page}?k=${frame}`)).toBe(403);
    for (const k of [frame, u.code, 'keep.' + 'x'.repeat(43)]) expect([(await app(w, '/api/carried/keep', { page: u.page, k }, me)).s, row(w, u.page)!.link_gen]).toEqual([404, -1]);
    // What keeps it sends nothing.
    expect([(await open(w, `/c/${u.k}`, html('Other'))).s, (await open(w, `/c/${encodeURIComponent(u.k.slice(5))}`, html('Other'))).s].every((s) => s >= 400)).toBe(true);
  });
  it('kept is theirs with a link, and goes on as a new work of theirs would; the address is spent', async () => {
    const w = place(), u = await up(w), me = await signed(w, 'g_2'), her = await signed(w, 'g_3');
    expect((await app(w, '/api/carried/keep', { page: u.page, k: u.k })).s).toBe(401);
    expect((await app(w, '/api/carried/keep', { page: u.page, k: u.k }, me)).j).toEqual({ kept: [u.page] });
    expect([row(w, u.page), (goes(w, u.page) as { state: string }).state]).toEqual([{ made_by: 'g_2', link_gen: 1, lounge_at: null }, 'goes']);
    expect((await app(w, '/api/carried/keep', { page: u.page, k: u.k }, me)).j).toEqual({ kept: [u.page] });
    expect([(await app(w, '/api/carried/keep', { page: u.page, k: u.k }, her)).j.error, await seen(w, `/api/pages/${u.page}?k=${u.k}`), row(w, u.page)!.made_by]).toEqual(['KEPT', 403, 'g_2']);
    expect((await open(w, `/c/${u.code}`, html('Dawn'))).j.error).toBe('USED');
  });
  it('of two at once one has it, and the other is told so', async () => {
    const w = place(), u = await up(w), a = await signed(w, 'g_2'), b = await signed(w, 'g_3');
    const both = await Promise.all([app(w, '/api/carried/keep', { page: u.page, k: u.k }, a), app(w, '/api/carried/keep', { page: u.page, k: u.k }, b)]);
    expect(both.map((r) => r.j.error ?? (r.j.kept as string[]).length).sort()).toEqual([1, 'KEPT']);
  });
  it('keeps nothing of a visit this browser has of its own, nor takes its cookie', async () => {
    const w = place(), mine = await up(w), other = await up(w, html('Dawn')), me = await signed(w, 'g_2');
    await app(w, '/api/carried/keep', { page: other.page, k: other.k }, me); expect([row(w, other.page)!.made_by, row(w, mine.page)!.made_by.slice(0, 2)]).toEqual(['g_2', 'v_']);
    const r = await carried(new Request(ORIGIN + '/api/carried/keep', { method: 'POST', headers: { 'x-tiffin': '1', cookie: me }, body: JSON.stringify({ page: mine.page, k: mine.k }) }), w.env); expect(r!.headers.get('set-cookie')).toBeNull();
  });
  it('stays in Mine where its AI said, at any version, that something in it is somebody\'s own', async () => {
    const w = place(), u = await up(w, JSON.stringify({ html: html('Night'), personal: ['health'], app: 'Claude' }), json), me = await signed(w, 'g_2');
    expect((await open(w, `/c/${u.code}`, JSON.stringify({ html: html('Dawn'), personal: ['name'] }), json)).j.ok).toBe(true);
    await app(w, '/api/carried/keep', { page: u.page, k: u.k }, me); const g = goes(w, u.page) as { state: string; kinds: string };
    expect([g.state, JSON.parse(g.kinds)]).toEqual(['asks', expect.arrayContaining(['health', 'name'])]);
  });
  it('is the same work a version on by its code, at the same address, and seven days from then', async () => {
    const w = place(), u = await up(w); vi.setSystemTime(Date.now() + 6 * DAY);
    expect((await open(w, `/c/${u.code}`, html('Dawn'))).j.ok).toBe(true); await w.rest();
    expect([(w.raw.prepare('SELECT MAX(version) AS v FROM page_versions WHERE page_id = ?').get(u.page) as { v: number }).v, (await open(w, `/c/${u.code}/page.html`)).t.includes('Dawn')]).toEqual([2, true]);
    vi.setSystemTime(Date.now() + 2 * DAY); expect([await visitsDue(env(w)), await seen(w, `/api/pages/${u.page}?k=${u.k}`)]).toEqual([0, 200]);
  });
  it('not kept is erased with its files, and its address says so', async () => {
    const w = place(), u = await up(w), me = await signed(w, 'g_2'); vi.setSystemTime(Date.now() + 7 * DAY + 60_000);
    expect((await app(w, '/api/carried/keep', { page: u.page, k: u.k }, me)).j.error).toBe('GONE');
    expect([await visitsDue(env(w)), row(w, u.page), [...w.kept.keys()].filter((k) => k.includes(u.page)), await seen(w, `/api/pages/${u.page}?k=${u.k}`)]).toEqual([1, undefined, [], 404]);
    expect((w.raw.prepare("SELECT (SELECT COUNT(*) FROM people WHERE id LIKE 'v\\_%' ESCAPE '\\') + (SELECT COUNT(*) FROM page_versions) AS n").get() as { n: number }).n).toBe(0);
  });
  it('is reported by whoever it plays for, and one a person is still to decide on is not erased meanwhile', async () => {
    const w = place(), u = await up(w), me = await signed(w, 'g_2'), key = (await read(await w.web(`/api/pages/${u.page}?k=${u.k}`, {}, null))).j.key;
    const report = async (k: unknown): Promise<number> => (await reports(new Request(ORIGIN + '/api/report', { method: 'POST', headers: { 'x-tiffin': '1', cookie: me }, body: JSON.stringify({ page: u.page, reason: 'child', k }) }), w.env))!.status;
    expect([await report(undefined), await report(key), await seen(w, `/play/${u.page}?k=${key as string}`)]).toEqual([404, 200, 451]);
    vi.setSystemTime(Date.now() + 8 * DAY); expect([await visitsDue(env(w)), row(w, u.page)?.made_by.slice(0, 2)]).toEqual([0, 'v_']);
    await decide(env(w).DB, u.page, 'disable', 'child', 'g_9', Date.now()); expect(await visitsDue(env(w))).toBe(1);
  });
  it('refused by the gate leaves nothing, and says what to fix', async () => {
    const w = place(), a = await open(w, '/', html(`<script>const k="sk-${'ant-api03-'}${'A1b2C3d4'.repeat(12)}"</script>`), { 'content-type': 'text/html' });
    expect([a.s, a.j.error, (a.j.problems as string).length > 20]).toEqual([422, 'NOT_YET', true]);
    expect([(w.raw.prepare("SELECT COUNT(*) AS n FROM people WHERE id LIKE 'v\\_%' ESCAPE '\\'").get() as { n: number }).n, w.count('pages'), [...w.kept.keys()]]).toEqual([0, 0, []]);
  });
  it('wakes no browser of tiffin\'s, and past what a network may send in a minute waits', async () => {
    const w = place(); await up(w); expect(w.n.calls).toBe(0);
    let s = 200, n = 1; while (s === 200 && n < 40) { s = (await open(w, '/', html('n' + n), { 'content-type': 'text/html' })).s; n++; }
    expect([s, n]).toEqual([429, 21]); expect((await open(w, '/', 'x'.repeat(5_000_001))).s).toBe(413);
  });
});

describe('in the message of the chat it was made in', () => {
  const opened = async (w: W, ask: string, more: object = {}) => (await tool(w, 'open_page', { ask, ...more })).result as { isError?: boolean; structuredContent?: { html?: string; keep?: string; stamp?: string; same?: string; kept?: boolean; url?: string; draft?: boolean } };
  it('plays by its code, holds no key where the page can read it, and says where Save goes', async () => {
    const w = place(), s = (await tool(w, 'publish_page', { html: html('Night'), title: 'Night' })).result.structuredContent!; await w.rest();
    const o = (await opened(w, s.ask)).structuredContent!; expect([o.keep, o.draft, o.url, o.html!.includes('Night'), /keep\.|make\.example/.test(o.html!)]).toEqual([s.keep, true, '', true, false]);
    expect(Object.keys(o).filter((k) => ['spins', 'lounge', 'foot', 'counts', 'line', 'controls', 'picture'].includes(k))).toEqual([]);
    expect((await opened(w, s.ask, { have: o.stamp })).structuredContent).toEqual({ same: o.stamp, draft: true, keep: s.keep });
    expect([(await opened(w, 'nonsense')).isError, (await opened(w, '', { page: s.page })).isError]).toEqual([true, true]);
  });
  it('is told the same address at each version, by request and by tool', async () => {
    const w = place(), u = await up(w), was = new URL(u.k ? `${ORIGIN}/?p=${u.page}&k=${u.k}` : ORIGIN).href;
    expect([(await open(w, `/c/${u.code}`, html('Dawn'))).j.keep, (await open(w, `/c/${u.code}`, html('Dawn'))).j.keep]).toEqual([was, was]); await w.rest();
    const s = (await tool(w, 'publish_page', { ask: u.code, html: html('Noon') })).result.structuredContent!; expect([s.page, s.keep, s.ask]).toEqual([u.page, was, u.code]);
    expect((await opened(w, u.code)).structuredContent!.html).toContain('Noon');
  });
  it('is no way into it once somebody has it, nor to one that may not play', async () => {
    const w = place(), u = await up(w), v = await up(w, html('Dawn')), me = await signed(w, 'g_2'), key = (await read(await w.web(`/api/pages/${v.page}?k=${v.k}`, {}, null))).j.key;
    await app(w, '/api/carried/keep', { page: u.page, k: u.k }, me); expect((await opened(w, u.code)).structuredContent).toEqual({ kept: true, url: `${ORIGIN}/?p=${u.page}` });
    await reports(new Request(ORIGIN + '/api/report', { method: 'POST', headers: { 'x-tiffin': '1', cookie: me }, body: JSON.stringify({ page: v.page, reason: 'child', k: key }) }), w.env);
    expect((await opened(w, v.code)).isError).toBe(true);
  });
  it('sent by a line, plays with its files, and is never told where it is kept: that is the browser\'s it was asked in', async () => {
    const w = place(), PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', body = html('<img src="assets/a.png" alt="">');
    const of = (await w.call('publish_page', { subject: 'Tides', title: 'Tides', html: body, assets: [{ name: 'a.png', base64: PNG }] })).out.structuredContent!.page as string; await w.rest(); w.raw.prepare('UPDATE pages SET lounge_at = 1, remix_ok = 1 WHERE id = ?').run(of);
    const code = (await app(w, '/api/carried', { page: of, words: 'At night', app: 'ChatGPT' })).j.code as string, sent = (await tool(w, 'publish_page', { ask: code, html: body.replace('<img', '<b>night</b><img') })).result; await w.rest();
    expect([sent.isError, sent.structuredContent!.keep, sent.content![0]!.text.includes('keep.')]).toEqual([undefined, undefined, false]);
    const o = (await opened(w, code)).structuredContent!, src = /src="([^"]*assets\/a\.png)"/.exec(o.html!)![1]!; expect([o.keep, src.startsWith(ORIGIN + '/play/' + sent.structuredContent!.page)]).toEqual([undefined, true]);
    expect(await seen(w, src.slice(ORIGIN.length))).toBe(200);
  });
  it('the app is given the view, with its files at the app\'s own origin', async () => {
    const w = place(), t = (await rpc(w, 'tools/list')).result.tools as unknown as { name: string; _meta: Record<string, unknown> & { ui?: { resourceUri?: string; visibility?: string[] } } }[], uri = t[0]!._meta.ui!.resourceUri!;
    const at = async (u: unknown) => ((await rpc(w, 'resources/read', { uri: u })).result as unknown as { contents: { mimeType: string; text: string; _meta: { ui: { csp: { connectDomains: string[] } } } }[] }).contents[0]!;
    expect([(await at(uri)).mimeType, (await at(t[0]!._meta['openai/outputTemplate'])).mimeType, (await at(uri))._meta.ui.csp.connectDomains]).toEqual(['text/html;profile=mcp-app', 'text/html+skybridge', [ORIGIN]]);
    expect([t[0]!._meta.securitySchemes, t.find((x) => x.name === 'open_page')!._meta.ui]).toEqual([[{ type: 'noauth' }], { visibility: ['app'] }]);
  });
});

describe('the host it is put up at', () => {
  it('is these addresses and no other, and tells of no sign-in', async () => {
    const w = place(), at = (path: string, init?: RequestInit): Promise<Response> => core.fetch!(new Request(OPEN + path, init) as never, w.env, { waitUntil: () => undefined, passThroughOnException: () => undefined } as never) as Promise<Response>;
    for (const p of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-authorization-server', '/oauth/token', '/auth/google/start', '/api/me', '/api/carried', '/api/pages', '/assets/index.js', '/play/pg_4o651c421x6n0m3h3d', '/index.html', '/manifest.webmanifest', '/tv']) expect([p, (await at(p)).status]).toEqual([p, 404]);
    const home = await at('/'); expect([home.status, (await home.text()).includes(`'${OPEN}/'`), home.headers.get('x-robots-tag'), home.headers.get('x-frame-options')]).toEqual([200, true, 'noindex', 'DENY']);
    const said = await at('/mcp', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) }); expect([said.status, said.headers.get('www-authenticate')]).toEqual([200, null]);
    expect((await core.fetch!(new Request(ORIGIN + '/mcp', { method: 'POST', body: '{}' }) as never, w.env, { waitUntil: () => undefined } as never) as Response).status).toBe(401);
  });
  it('takes a work by its connector, and hands on the address and the code for the next', async () => {
    const w = place(); expect((await rpc(w, 'tools/list')).result.tools!.map((t) => t.name)).toEqual(['publish_page', 'take_ask', 'get_page_source', 'open_page']);
    const a = (await tool(w, 'publish_page', { html: html('Night'), title: 'Night', app: 'ChatGPT' })).result, s = a.structuredContent!; expect([a.isError, a.content![0]!.text.includes(s.keep)]).toEqual([undefined, true]); await w.rest();
    expect((await tool(w, 'publish_page', { ask: s.ask, html: html('Dawn'), change_description: 'At dawn' })).result.isError).toBeUndefined();
    expect((await tool(w, 'get_page_source', { ask: s.ask })).result.content![0]!.text).toContain('Dawn');
    expect((await tool(w, 'publish_page', { ask: 'nonsense', html: html() })).result.isError).toBe(true);
    const up = (await tool(w, 'publish_page', { ask: s.ask, edits: [{ find: '<title>', put: '<title>A ' }] })).result; expect([up.isError, up.structuredContent!.keep]).toEqual([undefined, s.keep]);
    expect((await tool(w, 'get_page_source', { id: s.ask, find: ['<title>'] })).result.content![0]!.text).toContain('<title>A ');
    // Nothing sent, or edits of nothing: nothing is up.
    const n = w.count('pages'); for (const none of [{}, { title: 'Night' }, { edits: [{ find: 'a', put: 'b' }] }]) expect((await tool(w, 'publish_page', none)).result.isError).toBe(true); expect(w.count('pages')).toBe(n);
    const made = w.raw.prepare('SELECT title, made_app FROM pages WHERE id = ?').get(s.page); expect(made).toMatchObject({ title: 'Night' });
  });
  it('is staging\'s alone, and only where a visit may be', async () => {
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    expect(toml.split(/^\[env\.(\w+)\]$/m).map((x, i, all) => (/OPEN_HOST = /.test(x) ? all[i - 1] ?? '' : null)).filter((x) => x !== null)).toEqual(['staging']);
    const host = /OPEN_HOST = "([^"]+)"/.exec(toml)![1]!; expect(toml).toContain(`{ pattern = "${host}", custom_domain = true }`);
    expect([(await openHost(new Request(OPEN + '/'), place({ VISITS: undefined }).env))!.status, await openHost(new Request(ORIGIN + '/'), place().env)]).toEqual([404, null]);
  });
});
