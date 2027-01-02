import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cards, openPage, pageAction } from '../src/connector/card.js';
import { mcp } from '../src/connector/mcp.js';
import { patchData, updatePage } from '../src/page/bundle.js';
import { first, goDue, goNow, onlyMe, setOnlyMe, WAIT_MS } from '../src/page/byitself.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';
import { pressKeep } from './press-keep.js';

/*
 * Owner 2026-12-26: a work with nothing of somebody's own in it goes to the Lounge by itself ten minutes after it is up, and
 * one that may hold some stays in Mine and its maker is asked (src/page/byitself.ts). Every work here is made up.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
const place = (more: object = {}): W => world({ phone: 1000, rest: 1000 }, { LOUNGE_BY_ITSELF: 'on', ...more });
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const PRIVATE = html('<p>Call me on 010-2345-6789</p>');
const put = async (w: W, args: Record<string, unknown> = {}) => { const { out } = await w.call('publish_page', { subject: 'Tides', title: 'Tides', html: html(), ...args }); await w.rest(); return { id: out.structuredContent!.page as string, says: out.content.map((c) => c.text).join('\n') }; };
const state = (w: W, id: string): string | undefined => (w.raw.prepare('SELECT state FROM lounge_auto WHERE page_id = ?').get(id) as { state: string } | undefined)?.state;
const isIn = (w: W, id: string): boolean => w.page(id).lounge_at !== null;
const later = (w: W, id: string, ms = WAIT_MS) => w.timed(async () => { vi.setSystemTime(Date.now() + ms); return goNow(w.env, id); }).then(async (r) => { await w.rest(); return r.out; });
const post = (w: W, id: string, on: boolean) => w.timed(async () => (await w.web(`/api/pages/${id}/lounge`, { method: 'POST', body: JSON.stringify({ on }) })).json()).then(async (r) => { await w.rest(); return r.out; });
const mine = (w: W) => w.timed(async () => { const { pagesOf } = await import('../src/page/bundle.js'); return pagesOf(w.db, 'g_1', ''); }).then((r) => r.out);

describe('a new work with nothing of somebody\'s own in it', () => {
  it('goes there where the agent says nothing of it either, and the person is told how to stop it', async () => {
    const w = place(), { id, says } = await put(w);
    expect(says).toContain('lounge: in ten minutes, by itself');
    expect(says).toContain('lounge false');
    expect([state(w, id), isIn(w, id)]).toEqual(['goes', false]);
    expect([await later(w, id), isIn(w, id)]).toEqual(['went', true]);
  });
  it('goes to the Lounge after ten minutes, open to spin-offs, and no sooner', async () => {
    const w = place(), { id, says } = await put(w, { personal: [] });
    expect(says).toContain('lounge: in ten minutes, by itself');
    expect(says).toContain('spin-offs: on');
    expect(w.sent.some((m) => m.delay === 600)).toBe(true);
    expect([state(w, id), isIn(w, id)]).toEqual(['goes', false]);
    expect(await later(w, id, WAIT_MS - 60_000)).toBeNull();
    expect((await mine(w))[0]).toMatchObject({ id, goes: expect.any(Number) as number });
    expect(isIn(w, id)).toBe(false);
    expect([await later(w, id, 60_000), isIn(w, id), state(w, id)]).toEqual(['went', true, 'went']);
    expect(w.raw.prepare('SELECT remix_ok AS ok FROM pages WHERE id = ?').get(id)).toEqual({ ok: 1 });
    expect((await mine(w))[0]).toMatchObject({ id, lounge: true });
  });
  it('goes with a painter it is about, and whoever its credit names, in its words; and waits where somebody else is in them', async () => {
    const w = place(), provenance = { attribution: 'Paintings: Paul Signac, public domain, via WikiArt. After Simon Lee\'s Painted Island.' };
    const words = '<p>Paul Signac, Antibes, The Pink Cloud</p><p>Simon Lee, Painted Island, Night Harbour Study</p>';
    const a = await put(w, { title: 'Islands of paint', html: html(words), provenance });
    expect([a.says.includes('lounge: in ten minutes, by itself'), state(w, a.id)]).toEqual([true, 'goes']);
    const b = await put(w, { title: 'Islands of paint, Friday', html: html(`${words}<p>Guests: Dana Whitlock</p>`), provenance });
    expect([b.says.includes('it may hold somebody\'s name'), state(w, b.id)]).toEqual([true, 'asks']);
  });
  it('is taken by the clock where its message was lost; is played then, once; and where it does not play, waits for a change that does', async () => {
    const w = place(), a = (await put(w, { personal: [] })).id;
    vi.setSystemTime(Date.now() + WAIT_MS);
    expect([w.n.calls, (await w.timed(() => goDue(w.env))).out, isIn(w, a), w.row(a)!.lounge]).toEqual([0, [a], false, 1]);
    await w.rest();
    expect([isIn(w, a), w.looks()]).toEqual([true, 1]);
    const b = (await put(w, { personal: [], title: 'Moon', html: html('Moon') })).id;
    Object.assign(w.b, { errors: ['x is not defined'] });
    expect([await later(w, b), isIn(w, b), w.row(b)]).toEqual(['went', false, { state: 'failed', tries: 1, paid: 1, lounge: 1 }]);
    Object.assign(w.b, { errors: [] });
    await w.call('update_page', { id: b, html: html('Moon, mended'), personal: [], change_description: 'Mended' }); await w.rest();
    expect(isIn(w, b)).toBe(true);
  });
  it('that is given something of somebody\'s own while it is played does not go', async () => {
    const w = place(), { id } = await put(w, { personal: [] });
    await w.timed(async () => { vi.setSystemTime(Date.now() + WAIT_MS); return goNow(w.env, id); });
    expect(w.row(id)!.lounge).toBe(1);
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: PRIVATE, change_description: 'x' })); await w.rest();
    expect([state(w, id), isIn(w, id), w.row(id)]).toEqual(['asks', false, undefined]);
  });
  it('is stopped by one press, in the app, on the card or through the agent, and never goes by itself again', async () => {
    const w = place(), stop: ((id: string) => Promise<unknown>)[] = [
      (id) => post(w, id, false),
      (id) => w.timed(() => pageAction(w.env as never, 'g_1', id, { lounge: false }, '')),
      (id) => w.call('update_page', { id, lounge: false, change_description: 'Kept in Mine' }),
    ];
    for (const [i, by] of stop.entries()) {
      const { id } = await put(w, { personal: [], title: `Tide ${i}`, html: html(`Tide ${i}`) });
      await by(id);
      expect([state(w, id), await later(w, id), isIn(w, id)]).toEqual(['stopped', null, false]);
      await w.call('update_page', { id, html: html(`Tide ${i} again`), personal: [], change_description: 'Again' }); await w.rest();
      expect([state(w, id), await later(w, id), isIn(w, id)]).toEqual(['stopped', null, false]);
    }
    // The same work put up anew is not a way round it.
    w.raw.prepare("UPDATE pages SET deleted_at = 1 WHERE title = 'Tide 0'").run();
    expect(state(w, (await put(w, { personal: [], title: 'tide 0', html: html('Another') })).id)).toBe('stopped');
  });
  it('stays out where it was stopped as it was going, taken out after, thrown away, or its link stopped', async () => {
    const w = place(), one = async (n: string) => (await put(w, { personal: [], title: n, html: html(n) })).id;
    const a = await one('Ebb'); await later(w, a); await post(w, a, false);
    expect([state(w, a), isIn(w, a), await later(w, a)]).toEqual(['stopped', false, null]);
    const b = await one('Flow'); w.raw.prepare('UPDATE pages SET deleted_at = 1 WHERE id = ?').run(b);
    const c = await one('Neap'); w.raw.prepare('UPDATE pages SET link_gen = -1 WHERE id = ?').run(c);
    expect([await later(w, b), await later(w, c), isIn(w, b), isIn(w, c)]).toEqual(['stopped', 'stopped', false, false]);
    // Sent by its maker after, it is theirs and stays.
    await post(w, a, true);
    expect([state(w, a), isIn(w, a)]).toEqual(['sent', true]);
  });
});

describe('a work its agent keeps back', () => {
  const held = (w: W, id: string) => (w.raw.prepare('SELECT held FROM lounge_auto WHERE page_id = ?').get(id) as { held: string | null }).held;
  const say = async (w: W, id: string, args: Record<string, unknown>) => (await w.call('update_page', { id, ...args })).out.content[0]!.text;
  it('with lounge false and no word of the person\'s is asked back once, and goes where they said nothing', async () => {
    const w = place(), { id, says } = await put(w, { lounge: false });
    expect(says).toContain('lounge: no, as you sent lounge false');
    expect([state(w, id), held(w, id), await later(w, id), isIn(w, id)]).toEqual(['stopped', 'agent', null, false]);
    expect(await say(w, id, { personal: [] })).toContain('lounge: in ten minutes, by itself');
    expect([state(w, id), held(w, id), await later(w, id), isIn(w, id)]).toEqual(['goes', null, 'went', true]);
  });
  it('is read all the same, and one with something of somebody\'s own is asked about', async () => {
    const w = place(), a = await put(w, { lounge: false, html: PRIVATE }), b = await put(w, { lounge: false, title: 'B', html: html('B') });
    expect(await say(w, a.id, { personal: [] })).toContain('it may hold a phone number');
    expect(await say(w, b.id, { personal: ['family'] })).toContain('it may hold family');
    for (const { id } of [a, b]) expect([state(w, id), await later(w, id), isIn(w, id)]).toEqual(['asks', null, false]);
  });
  it('in the person\'s own words stays for good, and no agent starts it again', async () => {
    const w = place(), a = await put(w, { keep_in_mine: 'just for me please' }), b = await put(w, { lounge: false, title: 'B', html: html('B') });
    expect(a.says).not.toContain('lounge:');
    await w.call('update_page', { id: b.id, lounge: false });
    for (const { id } of [a, b]) {
      expect([state(w, id), held(w, id)]).toEqual(['stopped', null]);
      expect(await say(w, id, { personal: [] })).toContain('Nothing of');
      expect([state(w, id), await later(w, id), isIn(w, id)]).toEqual(['stopped', null, false]);
    }
    // One of the same name put up anew: kept by the person, it is kept as well; held by the agent alone, it is not.
    await put(w, { lounge: false, title: 'C', html: html('C') });
    w.raw.prepare('UPDATE pages SET deleted_at = 1').run();
    expect(state(w, (await put(w, { title: 'b', html: html('B again') })).id)).toBe('stopped');
    expect(state(w, (await put(w, { title: 'c', html: html('C again') })).id)).toBe('goes');
  });
  it('is not started again where its maker keeps all in Mine, or it has been up a day', async () => {
    const w = place(), a = await put(w, { lounge: false }), b = await put(w, { lounge: false, title: 'B', html: html('B') });
    vi.setSystemTime(Date.now() + 25 * 3600_000);
    expect(await say(w, a.id, { personal: [] })).toContain('Nothing of');
    vi.setSystemTime(Date.now() - 25 * 3600_000);
    await setOnlyMe(w.db, 'g_1', true);
    expect(await say(w, b.id, { personal: [] })).toContain('Nothing of');
    expect([state(w, a.id), state(w, b.id)]).toEqual(['stopped', 'stopped']);
  });
  it('private stays its maker\'s alone until their own press, on the card as in the app', async () => {
    const w = place(), { id, says } = await put(w, { private: true });
    expect(says).toContain('nobody else can open it, and that one press on the card');
    expect(await say(w, id, { personal: [] })).toContain('Nothing of');
    expect((await w.call('update_page', { id, lounge: true })).out.isError).toBe(true);
    expect([await later(w, id), isIn(w, id)]).toEqual([null, false]);
    expect((await w.timed(() => pageAction(w.env as never, 'g_1', id, { lounge: true }, ''))).out).toMatchObject({ lounge: 'waits' }); await w.rest();
    expect([state(w, id), isIn(w, id)]).toEqual(['sent', true]);
  });
  it('for a picture nobody is credited for goes once its agent says whose it is, and only then', async () => {
    const w = place(), pic = { assets: [{ name: 'harbour.png', base64: PNG }], html: html('<img src="harbour.png" alt="">') };
    const { id, says } = await put(w, { ...pic, personal: [] });
    expect([says.includes('say so instead'), state(w, id)]).toEqual([true, 'asks']);
    expect(await say(w, id, { personal: [] })).toContain('Nothing of');
    expect(await say(w, id, { personal: [], provenance: { disclosure: 'links earn a commission' } })).toContain('Nothing of');
    expect(await say(w, id, { personal: [], provenance: { disclosure: 'the picture is generated' } })).toContain('in ten minutes');
    expect([state(w, id), await later(w, id), isIn(w, id)]).toEqual(['goes', 'went', true]);
    // A picture named as a phone names it is not cleared by a word.
    const own = await put(w, { personal: [], title: 'Own', assets: [{ name: 'IMG_2041.png', base64: PNG }], html: html('<img src="IMG_2041.png" alt="">') });
    expect(await say(w, own.id, { personal: [], provenance: { attribution: 'me' } })).toContain('it may hold a picture');
    expect(state(w, own.id)).toBe('asks');
  });
  it('is told what it sees after it sent it up, and holds it', async () => {
    const w = place(), { id } = await put(w);
    expect(await say(w, id, { personal: ['name'] })).toContain('somebody\'s name');
    expect([state(w, id), await later(w, id), isIn(w, id)]).toEqual(['asks', null, false]);
  });
});

describe('a work that may hold something of somebody\'s own', () => {
  it('stays in Mine, and its maker is asked by its kind, never in its words', async () => {
    const w = place(), { id, says } = await put(w, { personal: [], html: PRIVATE });
    expect(says).toContain('it may hold a phone number or an address to write to');
    expect(says.split('lounge: no')[1]).not.toContain('010-2345');
    expect([state(w, id), await later(w, id), isIn(w, id)]).toEqual(['asks', null, false]);
    expect((await mine(w))[0]).toMatchObject({ id, asks: ['contact'] });
    // Told to keep it, nobody is asked again; told to send it, it goes.
    await w.call('update_page', { id, lounge: false });
    expect([state(w, id), (await mine(w))[0]!.asks]).toEqual(['stopped', undefined]);
    const two = (await put(w, { personal: [], title: 'Two', html: html('<p>Call me on 010-2345-1111</p>') })).id;
    expect((await w.call('update_page', { id: two, lounge: true })).out.content[0]!.text).toContain('goes to the Lounge once its check passes: tiffin plays it now'); await w.rest();
    expect([state(w, two), isIn(w, two)]).toEqual(['sent', true]);
  });
  it('is held by the agent\'s word alone, and by a word that cannot be read', async () => {
    const w = place(), a = await put(w, { personal: ['family'] }), c = await put(w, { title: 'Odd', html: html('Odd'), personal: ['nothing'] });
    expect([state(w, a.id), state(w, c.id)]).toEqual(['asks', undefined]);
    for (const x of [a, c]) { expect(await later(w, x.id)).toBeNull(); expect(isIn(w, x.id)).toBe(false); }
    expect(c.says).toContain('lounge: no. It stays in their Mine, as personal could not be read');
    // The person is told where it is, and nothing waits for an answer of theirs.
    expect(a.says).not.toMatch(/Ask the person/);
  });
  it('is held by tiffin\'s own reading where the agent says nothing', async () => {
    const w = place(), a = await put(w, { html: PRIVATE });
    expect([state(w, a.id), await later(w, a.id), isIn(w, a.id)]).toEqual(['asks', null, false]);
    expect(a.says).toContain('it may hold a phone number or an address to write to');
  });
  it('a private one, one its maker keeps, and one with their yes', async () => {
    const w = place(), a = await put(w, { personal: [], private: true }), b = await put(w, { personal: [], title: 'Kept', html: html('Kept'), lounge: false }), c = await put(w, { personal: [], title: 'Sent', html: html('Sent'), lounge: true });
    expect([state(w, a.id), state(w, b.id), state(w, c.id), isIn(w, c.id)]).toEqual(['stopped', 'stopped', undefined, true]);
    // Their yes is to what the agent told them is in it: what tiffin alone saw is asked first.
    const d = await put(w, { personal: [], title: 'Unsaid', html: PRIVATE, lounge: true }), e = await put(w, { personal: ['contact'], title: 'Said', html: html('<p>Call me on 010-2345-6780</p>'), lounge: true });
    expect([state(w, d.id), isIn(w, d.id), isIn(w, e.id)]).toEqual(['asks', false, true]);
  });
  it('that comes with a change, takes it out before the change is up, whoever brings it', async () => {
    const w = place(), went = async (n: string) => { const { id } = await put(w, { personal: [], title: n, html: html(n), data: { tide: 'high' } }); await later(w, id); expect(isIn(w, id)).toBe(true); return id; };
    const a = await went('One'), b = await went('Two'), c = await went('Three'), d = await went('Four'), e = await went('Five');
    await w.timed(() => updatePage(w.env, 'g_1', a, { html: PRIVATE, change_description: 'x' }, fetch, 'app:c_1')); await w.rest();
    await w.timed(() => patchData(w.env, 'g_1', b, { tide: 'Call me on 010-2345-6789' }, 'pipe'));
    await w.timed(() => updatePage(w.env, 'g_1', c, { html: html('Three, calmer'), personal: ['health'], change_description: 'x' }, fetch, 'app:c_1')); await w.rest();
    await w.timed(() => updatePage(w.env, 'g_1', d, { html: html('Four, calmer'), change_description: 'x' }, fetch, 'app:c_1')); await w.rest();
    // What an app sent waits for its owner's word (confirm.ts): the Lounge has the work as it was, and as they say it, it is read.
    expect([isIn(w, a), w.text(`pages/${a}/index.html`)!.includes('010-2345')]).toEqual([true, false]);
    for (const x of [a, c, d]) await w.timed(() => pressKeep(w.env, x));
    await w.rest();
    // A day's data with some in it is its maker's alone, and the work stays with the last day's (tests/day-kept.test.ts).
    expect(w.text(`pages/${b}/data.json`)).toBe('{"tide":"high"}');
    // A take stands in the Lounge with its first page.
    await w.call('publish_page', { take_of: e, title: 'Five more', html: html('<p>Call me on 010-2345-6789</p>'), personal: [] }); await w.rest();
    expect([a, b, c, d, e].map((x) => [state(w, x), isIn(w, x)])).toEqual([['asks', false], ['went', true], ['asks', false], ['went', true], ['asks', false]]);
    expect(w.raw.prepare('SELECT remix_ok AS ok FROM pages WHERE id = ?').get(a)).toEqual({ ok: 0 });
    // One its maker sent themselves is not read.
    await post(w, b, true);
    await w.timed(() => patchData(w.env, 'g_1', b, { tide: 'Call me on 010-2345-0000' }, 'pipe'));
    expect([state(w, b), isIn(w, b)]).toEqual(['sent', true]);
  });
  it('that is somebody\'s health in its data, whatever the work is called, stays by any of the three ways', async () => {
    const NIGHTS = { nights: [{ date: '2027-01-03', sleep: 6.4, heart_rate: 71 }] }, w = place();
    const up = await put(w, { title: 'Night sky', data: NIGHTS });
    expect([state(w, up.id), await later(w, up.id), isIn(w, up.id)]).toEqual(['asks', null, false]);
    // An empty log goes, and what is written in it afterwards does not go with it.
    const log = async (title: string): Promise<string> => { const { id } = await put(w, { title, html: html(title), data: { nights: [] } }); await later(w, id); expect([title, isIn(w, id)]).toEqual([title, true]); return id; };
    const day = await log('Sleep log'), change = await log('Sleep diary'), kept = (id: string): string | null => w.text(`pages/${id}/data.json`);
    await w.call('set_page_data', { id: day, data: NIGHTS }); await w.rest();
    await w.call('update_page', { id: change, html: html('Sleep diary, calmer'), data: NIGHTS, change_description: 'A night' }); await w.rest();
    for (const id of [day, change]) expect([isIn(w, id), kept(id)]).toEqual([true, '{"nights":[]}']);
    // Numbers that are nobody's go.
    const stars = await put(w, { title: 'Stars', data: { stars: [{ name: 'Vega', magnitude: 0.03 }] } });
    expect([await later(w, stars.id), isIn(w, stars.id)]).toEqual(['went', true]);
  });
  it('is read once more just before it goes', async () => {
    const w = place(), { id } = await put(w, { personal: [] });
    w.kept.set(`pages/${id}/data.json`, new TextEncoder().encode('{"note":"Call me on 010-2345-6789"}'));
    expect([await later(w, id), state(w, id), isIn(w, id)]).toEqual(['asks', 'asks', false]);
  });
});

describe('somebody whose works stay in Mine', () => {
  it('has none sent, those on their way stopped, and those in the Lounge left', async () => {
    const w = place(), up = (await put(w, { personal: [] })).id;
    await later(w, up);
    const going = (await put(w, { personal: [], title: 'Going', html: html('Going') })).id;
    await setOnlyMe(w.db, 'g_1', true);
    const next = await put(w, { personal: [], title: 'Next', html: html('Next') }), asked = await put(w, { personal: [], title: 'Asked', html: html('Asked'), lounge: true });
    expect([isIn(w, up), state(w, going), state(w, next.id), isIn(w, asked.id), await onlyMe(w.db, 'g_1')]).toEqual([true, 'stopped', undefined, false, true]);
    expect(next.says).toContain('This person keeps their works in their Mine');
    expect((await w.call('update_page', { id: going, lounge: true })).out.isError).toBe(true);
    await setOnlyMe(w.db, 'g_1', false);
    expect([state(w, going), state(w, (await put(w, { personal: [], title: 'After', html: html('After') })).id)]).toEqual(['stopped', 'goes']);
  });
});

describe('the card in the chat', () => {
  it('says where the work stands each time it asks, and takes its press', async () => {
    const w = place(), { id } = await put(w, { personal: [] }), open = async () => (await w.timed(() => openPage(w.env, 'g_1', id, ORIGIN, ''))).out;
    expect(await open()).toMatchObject({ lounge: 'goes', left: expect.any(Number) as number, spins: true });
    expect((await w.timed(() => pageAction(w.env as never, 'g_1', id, { lounge: false }, ''))).out).toEqual({ lounge: 'rest', left: expect.any(Number) as number, spins: true });
    expect((await w.timed(() => pageAction(w.env as never, 'someone', id, { lounge: true }, ''))).out).toBeNull();
    expect((await w.timed(() => pageAction(w.env as never, 'g_1', id, { lounge: true }, ''))).out).toEqual({ lounge: 'waits', spins: true }); await w.rest();
    expect(await open()).toMatchObject({ lounge: 'in', spins: true });
    // One that was never to go by itself has no such button.
    const other = (await put(w, { title: 'Odd', html: html('Odd'), personal: ['nothing'] })).id;
    expect((await w.timed(() => pageAction(w.env as never, 'g_1', other, { lounge: true }, ''))).out).toBeNull();
    expect([isIn(w, other), cards(ORIGIN)[0]!.text.includes("{ page: of, lounge: st === 'held' })")]).toEqual([false, true]);
  });
});

describe('a place where it is not on', () => {
  const tools = async (env: never) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + 'a'.repeat(32), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) }), env)).json()) as { result: { tools: { name: string; description: string; inputSchema: { properties: Record<string, unknown> } }[] } }).result.tools;
  it('asks first, as before, and tells no agent of it', async () => {
    for (const more of [{ LOUNGE_BY_ITSELF: undefined }, { PLACE: 'hermes' }]) {
      const w = place(more), pub = (await tools(w.env)).find((t) => t.name === 'publish_page')!;
      expect(pub.inputSchema.properties.personal).toBeUndefined();
      expect(pub.description).toContain('not in the Lounge unless they say yes');
      const { id } = await put(w, { personal: [] });
      expect(state(w, id)).toBeUndefined();
    }
    const on = await tools(place().env), pub = on.find((t) => t.name === 'publish_page')!;
    expect(pub.inputSchema.properties.personal).toBeDefined();
    expect(pub.description).toContain('goes to the Lounge by itself after ten minutes');
    expect(on.find((t) => t.name === 'update_page')!.inputSchema.properties.lounge).toBeDefined();
  });
});

it('neither may see anything, and silence is not a sight', () => {
  const at = { onlyMe: false, before: false };
  for (const said of [[], undefined]) expect(first({ ...at, said, found: [] }).auto).toBe('goes');
  for (const [said, found] of [[null, []], [null, ['name']], [undefined, ['name']], [['name'], []], [[], ['name']]] as const) expect(first({ ...at, said: said && [...said], found }).auto).not.toBe('goes');
});
