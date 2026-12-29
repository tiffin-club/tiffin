import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carried } from '../src/carried/carried.js';
import { NAMES, visitsDue } from '../src/carried/keeps.js';
import { takePair } from '../src/connector/pair.js';
import { coverMissing } from '../src/page/covers.js';
import { linkKey } from '../src/page/link.js';
import { d1 } from './d1.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';

/*
 * Somebody with no account makes a version first and signs in to keep it (src/carried/visit.ts). The way through on the real worker is
 * tests/carried.e2e.mjs; this is what the clock, the Lounge and two people at one browser do to it. Every work here is made up.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
const DAY = 86_400_000, VAULT = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
type W = ReturnType<typeof world>;
const place = (more: object = {}): W => world({ phone: 1000, rest: 1000 }, { VISITS: 'on', LOUNGE_BY_ITSELF: 'on', VAULT_SECRET: VAULT, ...more });
/** The maker's work in the Lounge, open to versions. */
const work = async (w: W, of = html()): Promise<string> => { const { out } = await w.call('publish_page', { subject: 'Tides', title: 'Tides', html: of }); await w.rest(); const id = out.structuredContent!.page as string; w.raw.prepare('UPDATE pages SET lounge_at = 1, remix_ok = 1 WHERE id = ?').run(id); return id; };
const ask = (w: W, path: string, init: RequestInit & { headers?: Record<string, string> } = {}) => w.timed(async () => { const r = (await carried(new Request(ORIGIN + path, { ...init, headers: { 'x-tiffin': '1', ...init.headers } }), w.env))!; const t = await r.text(); return { s: r.status, j: (() => { try { return JSON.parse(t) as Record<string, never>; } catch { return {}; } })() as Record<string, unknown>, cookie: r.headers.get('set-cookie')?.split(';')[0] ?? '' }; }).then((x) => x.out);
/** A visit that asked, and what its AI sent: the browser's cookie and the page. */
const visited = async (w: W, page: string, sent = html('Night')): Promise<{ cookie: string; made: string; code: string }> => {
  const a = await ask(w, '/api/carried', { method: 'POST', body: JSON.stringify({ page, words: 'At night', app: 'Claude' }) }); expect(a.s).toBe(200);
  const up = await ask(w, `/c/${a.j.code as string}`, { method: 'POST', body: sent }); expect([up.s, up.j.problems]).toEqual([200, undefined]); await w.rest();
  return { cookie: a.cookie, code: a.j.code as string, made: (w.raw.prepare('SELECT made_id AS id FROM asks WHERE id = ?').get(a.j.ask as string) as { id: string }).id };
};
const signed = (w: W, id: string): string => { const t = (id + 'x'.repeat(20)).slice(0, 20), h = async (): Promise<void> => { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); w.raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join(''), id, Date.now() + 90 * DAY); }; w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, 'N', '', 1)").run(id, id + '@x.example'); signing.push(h()); return 'tf_sess=' + t; };
const signing: Promise<void>[] = [];
const keep = (w: W, cookie: string) => ask(w, '/api/carried/keep', { method: 'POST', body: '{}', headers: { cookie } });
const state = (w: W, id: string): string | undefined => (w.raw.prepare('SELECT state FROM lounge_auto WHERE page_id = ?').get(id) as { state: string } | undefined)?.state;
const page = (w: W, id: string) => w.raw.prepare('SELECT made_by, link_gen FROM pages WHERE id = ?').get(id) as { made_by: string; link_gen: number } | undefined;

describe('a visit', () => {
  it('names every column that names a person, so that nothing of it is left behind', () => {
    const { raw } = d1(), said = new Set(NAMES.map(([t, c]) => `${t}.${c}`)), has: string[] = [];
    for (const { name } of raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]) {
      const names = (raw.prepare(`SELECT "from" AS c FROM pragma_foreign_key_list('${name}') WHERE "table" = 'people'`).all() as { c: string }[]).map((x) => x.c);
      const like = (raw.prepare(`SELECT name AS c FROM pragma_table_info('${name}') WHERE name IN ('person_id', 'viewer')`).all() as { c: string }[]).map((x) => x.c);
      for (const c of new Set([...names, ...like])) has.push(`${name}.${c}`);
    }
    expect([...said].sort()).toEqual(has.sort());
  });
  it('is a draft with no link, and kept it has one and goes on as a new work of theirs would', async () => {
    const w = place(), of = await work(w), v = await visited(w, of), me = signed(w, 'g_2'); await Promise.all(signing);
    expect([page(w, v.made)!.link_gen, await linkKey(w.env, v.made, page(w, v.made)!.link_gen), state(w, v.made)]).toEqual([-1, null, 'stopped']);
    expect((await keep(w, `${v.cookie}; ${me}`)).j).toEqual({ kept: [v.made] });
    expect([page(w, v.made), state(w, v.made)]).toEqual([{ made_by: 'g_2', link_gen: 1 }, 'goes']);
    expect(w.raw.prepare("SELECT COUNT(*) AS n FROM people WHERE id LIKE 'v\\_%' ESCAPE '\\'").get()).toEqual({ n: 0 });
  });
  it('stays in Mine where it holds something of somebody\'s own, or its maker keeps theirs there', async () => {
    const w = place(), of = await work(w), v = await visited(w, of, html('<p>Call me on 010-2345-6789</p>')), me = signed(w, 'g_2'); await Promise.all(signing);
    await keep(w, `${v.cookie}; ${me}`); expect(state(w, v.made)).toBe('asks');
    const u = await visited(w, of, html('Dawn')), her = signed(w, 'g_3'); await Promise.all(signing); w.raw.prepare("UPDATE people SET only_me = 1 WHERE id = 'g_3'").run();
    await keep(w, `${u.cookie}; ${her}`); expect([state(w, u.made), page(w, u.made)!.link_gen]).toEqual(['stopped', 1]);
  });
  it('of two people at one browser the first has it, and pressed at once it is kept once', async () => {
    const w = place(), of = await work(w), v = await visited(w, of), a = signed(w, 'g_2'), b = signed(w, 'g_3'); await Promise.all(signing);
    const both = await Promise.all([keep(w, `${v.cookie}; ${a}`), keep(w, `${v.cookie}; ${b}`)]), who = page(w, v.made)!.made_by;
    expect(both.map((r) => (r.j.kept as string[]).length).sort()).toEqual([0, 1]);
    expect((both[who === 'g_2' ? 0 : 1]!.j.kept as string[])).toEqual([v.made]);
    expect((await keep(w, `${v.cookie}; ${who === 'g_2' ? b : a}`)).j).toEqual({ kept: [] });
  });
  it('not kept in seven days is erased with its files, and one still in its days is not', async () => {
    const w = place(), of = await work(w), v = await visited(w, of), env = w.env as unknown as { DB: D1Database; R2: R2Bucket }, files = (): number => [...w.kept.keys()].filter((k) => k.includes(v.made)).length;
    vi.setSystemTime(Date.now() + 6 * DAY); const u = await visited(w, of, html('Dawn'));
    expect([await visitsDue(env), files() > 0]).toEqual([0, true]);
    vi.setSystemTime(Date.now() + DAY + 60_000); const me = signed(w, 'g_2'); await Promise.all(signing);
    expect((await keep(w, `${v.cookie}; ${me}`)).j).toEqual({ kept: [] });
    expect(await visitsDue(env)).toBe(1);
    expect([page(w, v.made), files(), page(w, u.made)?.link_gen]).toEqual([undefined, 0, -1]);
    for (const [t, c] of NAMES) expect((w.raw.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${c} LIKE 'v\\_%' ESCAPE '\\'`).get() as { n: number }).n, `${t}.${c}`).toBe(['pages', 'tracks', 'asks'].includes(t) && c !== 'shown_to' ? 1 : 0);
  });
  it('wakes no browser of tiffin\'s until it is kept', async () => {
    const w = place(), of = await work(w), box = (w.env as unknown as { CSIDE: { fetch: (u: string, i: { body: string }) => Promise<Response> } }).CSIDE; w.raw.prepare("UPDATE pages SET cover = 'x.jpg' WHERE id = ?").run(of);
    let plays = 0; Object.assign(w.env, { CSIDE: { fetch: (...a: Parameters<typeof box.fetch>) => { plays++; return box.fetch(...a); } } });
    const v = await visited(w, of); await w.timed(() => coverMissing(w.env as unknown as { DB: D1Database; R2: R2Bucket }, 20, Date.now() + DAY)); expect(plays).toBe(0);
    const me = signed(w, 'g_2'); await Promise.all(signing); await keep(w, `${v.cookie}; ${me}`); await w.rest(); expect(plays).toBeGreaterThan(0);
  });
  it('one that asks for more has seven days from then', async () => {
    const w = place(), of = await work(w), v = await visited(w, of);
    vi.setSystemTime(Date.now() + 6 * DAY); expect((await ask(w, '/api/carried', { method: 'POST', body: JSON.stringify({ page: v.made, words: 'And a moon', app: 'Claude' }), headers: { cookie: v.cookie } })).s).toBe(200);
    vi.setSystemTime(Date.now() + 6 * DAY); expect(await visitsDue(w.env as unknown as { DB: D1Database; R2: R2Bucket })).toBe(0); expect(page(w, v.made)).toBeTruthy();
  });
  it('is on staging and Hermes alone', async () => {
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    expect(toml.split(/^\[env\.(\w+)\]$/m).map((x, i, all) => (/VISITS = "on"/.test(x) ? all[i - 1] ?? '' : null)).filter((x) => x !== null)).toEqual(['staging', 'hermes']);
    const w = place({ VISITS: undefined }); expect([await carried(new Request(ORIGIN + '/api/carried'), w.env), await carried(new Request(ORIGIN + '/c/2222-2222-2222'), w.env)]).toEqual([null, null]);
  });
  it('has a line an AI may answer by tiffin\'s tools, connected to whoever it is: the draft is the visit\'s, and nothing of the account is touched', async () => {
    const w = place(), of = await work(w), a = await ask(w, '/api/carried', { method: 'POST', body: JSON.stringify({ page: of, words: 'At night', app: 'ChatGPT' }) }), code = a.j.code as string, n = w.count('pages');
    expect(a.j.line).toMatch(/take_ask/);
    const said = (await w.call('take_ask', { id: code })).out.content![0]!.text!; expect([said.includes('"At night"'), said.includes(`get_page_source with id ${code}`), said.includes('curl')]).toEqual([true, true, false]);
    expect((await w.call('get_page_source', { id: `${ORIGIN}/c/${code}` })).out.content![0]!.text).toContain('<html');
    const up = (await w.call('publish_page', { ask: code, html: html('Night'), title: 'Night' })).out; await w.rest();
    const id = up.structuredContent!.page as string; expect([up.isError, page(w, id)!.made_by.slice(0, 2), page(w, id)!.link_gen, w.count('pages') - n]).toEqual([undefined, 'v_', -1, 1]);
    // Sent by update_page, as an app that knows its own page's id would: the same work a version on.
    expect((await w.call('update_page', { id, ask: code, html: html('Dawn'), change_description: 'At dawn' })).out.structuredContent).toMatchObject({ page: id }); expect(w.count('pages') - n).toBe(1);
    expect(JSON.stringify((await w.call('open_page', { page: id, ask: code })).out)).toContain('Dawn'); expect((await w.call('open_page', { page: id })).out.isError).toBe(true);
    expect((await w.call('take_ask', { id: 'ABCD-EFGH-JKLM' })).out.isError).toBe(true);
  });
  it('has a code the pairing address knows for what it is: told where it goes, and counted as no guess', async () => {
    const w = place(), of = await work(w), a = await ask(w, '/api/carried', { method: 'POST', body: JSON.stringify({ page: of, words: 'At night', app: 'Codex' }) }), code = a.j.code as string;
    const pair = async (c: string) => (await takePair(new Request(ORIGIN + '/oauth/pair', { method: 'POST', body: JSON.stringify({ code: c, client_name: 'Codex' }) }), w.db, null, ORIGIN)).json() as Promise<Record<string, string>>;
    const said = await pair(code); expect([said.reason, said.error_description!.includes(`${ORIGIN}/c/${code}`), w.count('pair_misses'), said.access_token]).toEqual(['ONE_WORK', true, 0, undefined]);
    await ask(w, '/api/carried/stop', { method: 'POST', body: JSON.stringify({ ask: a.j.ask }), headers: { cookie: a.cookie } }); expect([(await pair(code)).reason, w.count('pair_misses')]).toEqual(['UNKNOWN', 1]);
  });
  it('has a long work an AI reads in parts by its code, and changes by what changes alone', async () => {
    const w = place(), long = html('Day').replace('</body>', `<!--${'long '.repeat(20_000)}--><b id="sky">blue</b></body>`), of = await work(w, long), a = await ask(w, '/api/carried', { method: 'POST', body: JSON.stringify({ page: of, words: 'At night', app: 'ChatGPT' }) }), code = a.j.code as string;
    const said = async (tool: string, args: Record<string, unknown>) => { const r = (await w.call(tool, args)).out; return { bad: r.isError ?? false, text: r.content!.map((c) => c.text).join('\n'), page: r.structuredContent?.page }; };
    const first = await said('get_page_source', { id: code }); expect([first.text.length < 45_000, /call again with offset 40000/.test(first.text), first.text.includes('id="sky"')]).toEqual([true, true, false]);
    expect((await said('get_page_source', { id: code, offset: 80_000 })).text).toContain('the end'); expect((await said('get_page_source', { id: code, offset: 9_000_000 })).bad).toBe(true);
    const part = await said('get_page_source', { id: code, find: ['id="sky"', 'moon'] }); expect([part.text.length < 2000, part.text.includes('<b id="sky">blue</b>'), part.text.includes('Not there: "moon"')]).toEqual([true, true, true]);
    // What it cannot place changes nothing, and spends nothing.
    for (const edits of [[{ find: 'id="moon"', put: '' }], [{ find: 'long ', put: '' }], [], [{ find: 'blue', put: 'x', file: 'app.js' }]]) expect((await said('publish_page', { ask: code, edits })).bad).toBe(true);
    expect((await said('publish_page', { ask: code, edits: [{ find: 'blue</b>', put: 'black</b>' }], html: long })).bad).toBe(true); expect(w.count('pages')).toBe(1);
    const up = await said('publish_page', { ask: code, edits: [{ find: 'blue</b>', put: 'black</b>' }], title: 'Night' }); expect([up.bad, page(w, up.page as string)!.made_by.slice(0, 2)]).toEqual([false, 'v_']);
    // The next is put into the version of theirs, not into the work it came from.
    expect((await said('update_page', { id: up.page, ask: code, edits: [{ find: 'black</b>', put: 'black, with stars</b>' }] })).page).toBe(up.page); expect((await said('get_page_source', { id: code, find: ['id="sky"'] })).text).toContain('black, with stars');
  });
});
