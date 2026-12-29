import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { patchData, publishPage, revertPage } from '../src/page/bundle.js';
import { shareCopy } from '../src/page/copy.js';
import { feed } from '../src/page/feed.js';
import { allowRemix } from '../src/page/remix.js';
import type { OpenSource } from '../src/page/terms.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';

/*
 * What a page stands on belongs to a version of it: what its Details, the reverse index and whoever makes a spin-off of it are told is
 * the open source of the version that plays. A list said while a change waits is of that change, and is up when the change is.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
const THREE: OpenSource = { name: 'three.js', url: 'https://github.com/mrdoob/three.js', license: 'MIT' };
const D3: OpenSource = { name: 'd3', url: 'https://github.com/d3/d3', license: 'ISC' };
const OWN: OpenSource = { name: 'Paper.js', url: 'https://github.com/paperjs/paper.js', license: 'MIT' };
const names = (l: readonly { name: string }[] | null | undefined): string[] => (l ?? []).map((x) => x.name);

/** A work of the maker's in the Lounge, its look passed. */
async function up(more: Record<string, unknown> = {}): Promise<{ w: W; id: string }> {
  const w = world({ phone: 1000, rest: 1000 }, { VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))), LOUNGE_BY_ITSELF: 'on' });
  const id = ((await w.put({ data: { n: 1 }, lounge: true, ...more })).out[0] as { id: string }).id;
  await w.rest();
  return { w, id };
}
const tell = async (w: W, id: string, more: Record<string, unknown>): Promise<string> => { const { out } = await w.call('update_page', { id, ...more }); await w.rest(); expect(out.isError).toBeFalsy(); return out.content.map((c) => c.text).join('\n'); };
/** A change that waits for its maker's word. */
const waits = (w: W, id: string, word: string, more: Record<string, unknown> = {}): Promise<string> => tell(w, id, { html: html(word), change_description: word, hold: true, ...more });
const press = async (w: W, id: string, what: 'keep' | 'undo'): Promise<void> => {
  const { next } = w.raw.prepare('SELECT next FROM page_checks WHERE page_id = ?').get(id) as { next: string };
  expect((await w.timed(() => w.web(`/api/pages/${id}/change`, { method: 'POST', body: JSON.stringify({ change: next, do: what }) }))).out.status).toBe(200);
  await w.rest();
};
/** What anyone is told the page stands on: its Details, signed out (or its maker's). The page, the reverse index and the version that plays say the same. */
async function told(w: W, id: string, who: 'maker' | null = null): Promise<string[]> {
  const d = names(((await (await w.web(`/api/pages/${id}/details`, {}, who)).json()) as { openSource?: OpenSource[] }).openSource);
  const row = w.raw.prepare('SELECT open_source AS l FROM page_terms WHERE page_id = ?').get(id) as { l: string | null } | undefined;
  const v = w.raw.prepare('SELECT open_source AS l FROM page_versions WHERE page_id = ? ORDER BY version DESC LIMIT 1').get(id) as { l: string | null };
  expect(names(JSON.parse(row?.l ?? '[]') as OpenSource[]), 'the page').toEqual(d);
  expect(names(w.raw.prepare('SELECT name FROM page_open_sources WHERE page_id = ? ORDER BY pos').all(id) as { name: string }[]), 'the index').toEqual(d);
  expect(names(JSON.parse(v.l!) as OpenSource[]), 'its version').toEqual(d);
  return d;
}
/** The works listed under a project. */
const under = async (w: W, s: OpenSource): Promise<string[]> => { const r = (await feed(new Request(`${ORIGIN}/api/built?url=${encodeURIComponent(s.url)}`), w.env))!; return r.status === 200 ? ((await r.json()) as { pages: { id: string }[] }).pages.map((p) => p.id) : []; };
const read = async (w: W, id: string): Promise<string> => (await w.call('get_page_source', { id })).out.content[0]!.text;

describe('a list said while a change of the page waits', () => {
  it('is of the change: nobody is told it before the change is up, and everyone is once it is', async () => {
    const { w, id } = await up({ open_source: [D3] });
    await waits(w, id, 'Two');
    const said = await tell(w, id, { open_source: [THREE] });
    expect(said).toContain('three.js');
    expect(said).toContain('once that change is up');
    expect([await told(w, id), await under(w, THREE), await under(w, D3)]).toEqual([['d3'], [], [id]]);
    // Its maker's agent reads the change, and the list that goes with it.
    expect(await read(w, id)).toMatch(/open_source \([^\n]*three\.js/);
    expect((await w.call('open_page', { page: id })).out.structuredContent?.open_source).toEqual([THREE]);
    await press(w, id, 'keep');
    expect([await told(w, id), await under(w, THREE), await under(w, D3)]).toEqual([['three.js'], [id], []]);
  });
  it('goes with the change its maker undoes', async () => {
    const { w, id } = await up({ open_source: [D3] });
    await waits(w, id, 'Two'); await tell(w, id, { open_source: [THREE] });
    await press(w, id, 'undo');
    expect([await told(w, id), await under(w, THREE)]).toEqual([['d3'], []]);
    // None waits now: what is said is of the page.
    await tell(w, id, { open_source: [OWN] });
    expect(await told(w, id)).toEqual(['Paper.js']);
  });
  it('takes the whole list off the change alone', async () => {
    const { w, id } = await up({ open_source: [D3] });
    await waits(w, id, 'Two', { open_source: [THREE] }); await tell(w, id, { open_source: [] });
    expect(await told(w, id)).toEqual(['d3']);
    expect(await read(w, id)).not.toMatch(/open_source \(/);
    await press(w, id, 'keep');
    expect([await told(w, id), await under(w, D3)]).toEqual([[], []]);
  });
  it('is kept by the next change made upon it, and what that one loads is read against it', async () => {
    const { w, id } = await up(), lib = '</script><script src="https://cdn.jsdelivr.net/npm/d3@7"></script><script>';
    await waits(w, id, 'Two'); await tell(w, id, { open_source: [D3] });
    expect(await tell(w, id, { html: html('Three', lib), change_description: 'Three' })).not.toContain('do not name');
    expect(await told(w, id)).toEqual([]);
    await press(w, id, 'keep');
    expect(await told(w, id)).toEqual(['d3']);
  });
  it('is of the page where the change is up by the time it is said', async () => {
    const { w, id } = await up({ open_source: [D3] }), r2 = (w.env as { R2: R2Bucket }).R2, put = r2.put.bind(r2);
    await waits(w, id, 'Two');
    r2.put = (async (k: string, ...a: [never]) => { const out = await put(k, ...a); if (k.endsWith('/change.json')) w.raw.prepare('UPDATE page_checks SET next = NULL, yours = 0 WHERE page_id = ?').run(id); return out; }) as never;
    expect(await tell(w, id, { open_source: [THREE] })).toContain('its Details name 1 open source: three.js');
    expect(await told(w, id)).toEqual(['three.js']);
  });
  it('is of the page where only a day\'s data waits: the page itself is the one that plays', async () => {
    const { w, id } = await up({ data: { note: 'clear skies' } });
    await w.call('set_page_data', { id, data: { note: 'Call me on 010-2345-6789' } }); await w.rest();
    expect(w.raw.prepare('SELECT yours FROM page_checks WHERE page_id = ?').get(id)).toEqual({ yours: 1 });
    await tell(w, id, { open_source: [D3] });
    expect(await told(w, id)).toEqual(['d3']);
    await w.timed(() => patchData(w.env, 'g_1', id, { note: 'rain' }, 'app:Claude'));
    expect(await told(w, id)).toEqual(['d3']);
  });
});

describe('a spin-off whose change waits', () => {
  it('adds to the list of the change, and to the one it carries on where the change says none', async () => {
    const { w, id: from } = await up({ open_source: [D3] });
    const id = ((await w.put({ title: 'Snow', html: html('Snow'), made_from: from, lounge: true })).out[0] as { id: string }).id; await w.rest();
    expect(await told(w, id)).toEqual(['d3']);
    await waits(w, id, 'Two'); await tell(w, id, { open_source: [THREE] });
    await waits(w, id, 'Three', { open_source: [OWN] });
    expect(await told(w, id)).toEqual(['d3']);
    await press(w, id, 'keep');
    expect(await told(w, id)).toEqual(['d3', 'three.js', 'Paper.js']);
  });
  it('carries on what the version it was made from stood on, said as it goes up or later', async () => {
    const { w, id: from } = await up({ open_source: [D3] });
    await tell(w, from, { html: html('Two'), change_description: 'Two', open_source: [THREE] });
    const made = async (title: string, more: object): Promise<string> => { const id = ((await w.put({ title, html: html(title), lounge: true, ...more })).out[0] as { id: string }).id; await w.rest(); return id; };
    expect([await told(w, await made('Snow', { made_from: from + '@1' })), await told(w, await made('Rain', { made_from: from }))]).toEqual([['d3'], ['three.js']]);
    const later = await made('Fog', {}); await tell(w, later, { made_from: from + '@1' });
    expect(await told(w, later)).toEqual(['d3']);
  });
});

describe('a version brought back', () => {
  it('stands on what it stood on then, and so does the later one brought back after it', async () => {
    const { w, id } = await up();
    await tell(w, id, { html: html('Two'), change_description: 'Two', open_source: [THREE] });
    expect([await told(w, id), await under(w, THREE)]).toEqual([['three.js'], [id]]);
    await w.timed(() => revertPage(w.env, 'g_1', id, 1)); await w.rest();
    expect([await told(w, id), await under(w, THREE)]).toEqual([[], []]);
    await w.timed(() => revertPage(w.env, 'g_1', id, 2)); await w.rest();
    expect([await told(w, id), await under(w, THREE)]).toEqual([['three.js'], [id]]);
  });
  it('of a page in Mine, changed at once, keeps its list as the next one comes with another', async () => {
    const { w, id } = await up({ lounge: false, open_source: [D3] });
    await tell(w, id, { html: html('Two'), change_description: 'Two', open_source: [THREE] });
    const lists = (w.raw.prepare('SELECT open_source AS l FROM page_versions WHERE page_id = ? ORDER BY version').all(id) as { l: string }[]).map((v) => names(JSON.parse(v.l) as OpenSource[]));
    expect(lists).toEqual([['d3'], ['three.js']]);
    await w.timed(() => revertPage(w.env, 'g_1', id, 1)); await w.rest();
    expect(await told(w, id, 'maker')).toEqual(['d3']);
  });
  it('is read with its own list, and one from before lists were kept with a version is told as not known', async () => {
    const { w, id } = await up({ open_source: [D3] });
    await tell(w, id, { html: html('Two'), change_description: 'Two', open_source: [THREE] });
    const of = async (version?: number): Promise<unknown> => (await w.call('get_page_version', { id, ...(version ? { version } : {}) })).out.structuredContent?.open_source;
    expect([await of(), await of(2), await of(1)]).toEqual([[THREE], [THREE], [D3]]);
    w.raw.prepare('UPDATE page_versions SET open_source = NULL WHERE page_id = ? AND version = 1').run(id);
    expect(await of(1)).toBeUndefined();
    // Brought back, the page goes on naming what it names.
    await w.timed(() => revertPage(w.env, 'g_1', id, 1)); await w.rest();
    expect(await told(w, id)).toEqual(['three.js']);
  });
  it('from before stays not known as the next one takes its place: what the page names then may have been said of a change', async () => {
    const { w, id } = await up({ open_source: [D3] });
    w.raw.prepare('UPDATE page_versions SET open_source = NULL WHERE page_id = ?').run(id);
    await waits(w, id, 'Two'); await press(w, id, 'keep');
    expect(w.raw.prepare('SELECT open_source AS l FROM page_versions WHERE page_id = ? ORDER BY version').all(id)).toEqual([{ l: null }, { l: JSON.stringify([D3]) }]);
    // Said of the page as it plays, it is that version's from then on.
    await tell(w, id, { open_source: [OWN] });
    expect(await told(w, id)).toEqual(['Paper.js']);
  });
  it('of a Lounge copy stands on what its original did as it was shared', async () => {
    const { w, id } = await up({ open_source: [D3], lounge: false }), [copy] = await shareCopy(w.env, 'g_1', id) as [{ id: string }, number];
    await shareCopy(w.env, 'g_1', id);
    expect(w.raw.prepare('SELECT open_source AS l FROM page_versions WHERE page_id = ?').all(copy.id)).toEqual([]);
    await tell(w, id, { html: html('Two'), assets: [{ name: 'a.json', base64: btoa('{}') }], change_description: 'Two', open_source: [THREE] });
    await shareCopy(w.env, 'g_1', id);
    expect(names(JSON.parse((w.raw.prepare('SELECT open_source AS l FROM page_versions WHERE page_id = ?').get(copy.id) as { l: string }).l) as OpenSource[])).toEqual(['three.js']);
  });
});

describe('a page its maker keeps in Mine', () => {
  it('is listed under no project, whatever is said, put up or brought back of it', async () => {
    const { w, id } = await up({ lounge: false, open_source: [D3] });
    await waits(w, id, 'Two'); await tell(w, id, { open_source: [THREE] });
    expect([await under(w, D3), await under(w, THREE)]).toEqual([[], []]);
    await press(w, id, 'keep');
    expect([await told(w, id, 'maker'), await told(w, id).catch(() => 'not told'), await under(w, THREE)]).toEqual([['three.js'], 'not told', []]);
    await w.timed(() => revertPage(w.env, 'g_1', id, 1)); await w.rest();
    expect([await told(w, id, 'maker'), await under(w, D3)]).toEqual([['d3'], []]);
  });
});

describe('a change taken back to its maker alone', () => {
  it('takes its list with it, and brings it again', async () => {
    const { w, id } = await up({ open_source: [D3] });
    await tell(w, id, { html: html('Two'), change_description: 'Two', open_source: [THREE] });
    expect((await w.timed(() => w.web(`/api/pages/${id}/change`, { method: 'POST', body: JSON.stringify({ do: 'only', version: 2, before: 1 }) }))).out.status).toBe(200); await w.rest();
    expect([await told(w, id), await under(w, THREE)]).toEqual([['d3'], []]);
    await press(w, id, 'keep');
    expect([await told(w, id), await under(w, THREE)]).toEqual([['three.js'], [id]]);
  });
});

describe('somebody else, who may make a spin-off of it', () => {
  const BEN = 'b'.repeat(32);
  /** The maker lets others make spin-offs of the work; Ben's agent asks for it every way it can. All it was answered, as text. */
  async function ben(w: W, id: string): Promise<(name: string, args: object) => Promise<string>> {
    w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run();
    w.raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'g_2', 'c_1', ?)").run(createHash('sha256').update(BEN).digest('hex'), Date.now() + 90 * 86_400_000);
    await allowRemix(w.db, 'g_1', id, true);
    // A picture is looked up by its etag (src/page/card.ts), which the stand-in's files have none of.
    const r2 = (w.env as { R2: R2Bucket }).R2, head = r2.head.bind(r2);
    r2.head = (async (k: string) => { const h = await head(k); return h && { ...h, etag: k }; }) as never;
    return async (name, args) => (await w.timed(async () => (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + BEN, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), w.env)).text())).out;
  }
  const spun = async (w: W, from: string, title: string): Promise<string[] | string> => {
    const [out] = (await w.timed(() => publishPage(w.env, 'g_2', { subject: title, title, html: html(title), made_from: from }, fetch, 'app:Claude'))).out as unknown as [{ id?: string; error?: string }]; await w.rest();
    return out.id ? names(JSON.parse((w.raw.prepare('SELECT open_source AS l FROM page_terms WHERE page_id = ?').get(out.id) as { l: string | null }).l ?? '[]') as OpenSource[]) : out.error!;
  };
  it('is told what the version that plays stands on, and nothing of the change that waits', async () => {
    const { w, id } = await up({ open_source: [D3] }), ask = await ben(w, id);
    await waits(w, id, 'Two'); await tell(w, id, { open_source: [THREE] });
    const source = await ask('get_page_source', { id });
    expect([source.includes(D3.url), source.includes(THREE.url)]).toEqual([true, false]);
    for (const [name, args] of [['open_page', { page: id }], ['get_page_version', { id }], ['get_page_version', { id, version: 1 }], ['get_page_version', { id, version: 2 }], ['list_page_versions', { id }], ['find_in_lounge', { about: 'Banff' }], ['find_in_lounge', { about: 'three.js' }]] as const) {
      const said = await ask(name, args); expect(said, name).toContain('"result"'); expect(said, name).not.toContain(THREE.url);
    }
    expect(await spun(w, id, 'Snow')).toEqual(['d3']);
    await press(w, id, 'keep');
    expect(await ask('get_page_source', { id })).toContain(THREE.url);
    expect(await spun(w, id, 'Rain')).toEqual(['three.js']);
  });
  it('is told nothing of a version its maker took back, by its number either', async () => {
    const { w, id } = await up({ open_source: [D3] }), ask = await ben(w, id);
    await tell(w, id, { html: html('Two'), change_description: 'Two', open_source: [THREE] });
    expect((await w.timed(() => w.web(`/api/pages/${id}/change`, { method: 'POST', body: JSON.stringify({ do: 'only', version: 2, before: 1 }) }))).out.status).toBe(200); await w.rest();
    for (const args of [{ id }, { id, version: 2 }, { id: id + '@2' }]) expect(await ask('get_page_version', args), JSON.stringify(args)).not.toContain(THREE.url);
    for (const args of [{ id }, { id: id + '@2' }]) expect(await ask('get_page_source', args), JSON.stringify(args)).not.toContain(THREE.url);
    // Its maker may start from it; nobody else can.
    expect([await spun(w, id, 'Snow'), await spun(w, id + '@2', 'Rain')]).toEqual([['d3'], 'BAD_ORIGINAL']);
  });
});
