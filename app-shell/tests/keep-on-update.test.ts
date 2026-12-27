import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { live } from '../src/page/live.js';
import { keepAsked } from '../src/page/pipe.js';
import { floorPage } from './floor.js';
import { twinWorld, type TwinWorld } from './twin-world.js';
import { pressKeep } from './press-keep.js';

/*
 * 12-21: Brent crude in the Lounge was put up with no keep and stopped moving, and nothing could give it one later. Owner
 * 2026-12-22: update_page's keep is a contract. It is judged before the page is touched, takes the place of the page's
 * earlier pipe with no word to align, says what the tiffin now has, and never drops another page's pipe in silence.
 */
const A = 'https://api.example/a', B = 'https://api.example/b';
const keep = (url: string, more: Record<string, unknown> = {}) => ({ url, gives: ['the price'], pick: ['price', 'at'], into: { 'now.price': 'price', 'now.at': 'at' }, ...more });
const sources = (w: TwinWorld, tiffin: string) => ((JSON.parse((w.raw.prepare('SELECT upkeep FROM tracks WHERE id = ?').get(tiffin) as { upkeep: string | null }).upkeep ?? 'null') as { sources: { url: string; page?: string; every?: number }[] } | null)?.sources ?? []);
const update = (w: TwinWorld, id: string, more: Record<string, unknown>) => w.tool('staging', 'update_page', { id, html: floorPage('<p>two</p>'), change_description: 'Kept now', ...more });
let price = 1;
beforeEach(() => { price = 1; vi.stubGlobal('fetch', async (u: string | Request) => { const url = String(typeof u === 'string' ? u : u.url); return url.startsWith('https://api.example/') ? Response.json({ price: url.endsWith('b') ? price + 100 : price, at: 'now' }) : new Response('', { status: 404 }); }); });
afterEach(() => vi.unstubAllGlobals());
const data = { now: { price: 0, at: '' } };

describe('a page changed to keep up from an API', () => {
  it('has the new pipe in place of the old, and shows its value at once on an edge still warm with the old', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'Brent', 'Brent crude', { data, keep: keep(A, { every: 600 }) });
    expect(sources(w, p.tiffin)).toMatchObject([{ url: A, every: 600, page: p.id }]);
    const kept = new Map<string, Response>(), cache = { match: async (k: string) => kept.get(k)?.clone(), put: async (k: string, r: Response) => { kept.set(k, r.clone()); }, delete: async (k: string) => kept.delete(k) } as unknown as Cache;
    const look = async () => (await live({ DB: w.db }, new Request(`https://staging.tiffin.club/api/pages/${p.id}/live`), p.id, { cache })).json();
    expect(await look()).toMatchObject({ every: 600, set: { now: { price: 1 } } });
    const r = await update(w, p.id, { keep: keep(B, { every: 900 }), hold: true });
    expect(r.error).toBe(false);
    expect(r.text).toContain('\nkeep: as you set it, once the change is up');
    // The page others have goes on from the pipe it has, until its owner keeps the change.
    expect(sources(w, p.tiffin)).toMatchObject([{ url: A, every: 600, page: p.id }]);
    expect(await look()).toMatchObject({ every: 600, set: { now: { price: 1 } } });
    await pressKeep(w.envOf('staging'), p.id);
    expect(sources(w, p.tiffin)).toMatchObject([{ url: B, every: 900, page: p.id }]);
    expect(await look()).toMatchObject({ every: 900, set: { now: { price: 101 } } });
    expect(JSON.parse(w.store.text(`pages/${p.id}/data.json`))).toEqual({ now: { price: 101, at: 'now' } });
    // Agreed without a word to align, and the page's policy is written once.
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM alignment').get()).toEqual({ n: 0 });
    expect(w.raw.prepare('SELECT page_id, place, mode, trigger, updated_by FROM page_maintainers').all()).toEqual([{ page_id: p.id, place: '', mode: 'keep', trigger: 'manual', updated_by: 'app:Claude' }]);
  });

  it('gets its first pipe later, by keep or by its head, daily where it names no every; and keeps it when nothing is said of it', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'Brent', 'Brent crude', { data });
    const head = `<script type="application/json" id="tiffin-keep">${JSON.stringify(keep(A))}</script>`;
    await update(w, p.id, { html: floorPage('<p>two</p>', head) });
    // One made upon it before it is kept says nothing of the pipe, and has it still.
    await update(w, p.id, {}); await pressKeep(w.envOf('staging'), p.id);
    expect(sources(w, p.tiffin)).toMatchObject([{ url: A, page: p.id }]);
    const quiet = await update(w, p.id, {}); await pressKeep(w.envOf('staging'), p.id);
    expect(quiet.text).not.toContain('keep:');
    expect(quiet.structured).toMatchObject({ keep: null });
    expect(sources(w, p.tiffin)).toHaveLength(1);
  });

  it('keeps the policy someone set for it, and lets go of the pipe when asked', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'Brent', 'Brent crude', { data, keep: keep(A) });
    w.raw.prepare("UPDATE page_maintainers SET mode = 'both', trigger = 'source_changed'").run();
    await update(w, p.id, { keep: keep(B) }); await pressKeep(w.envOf('staging'), p.id);
    expect(w.raw.prepare('SELECT mode, trigger FROM page_maintainers').get()).toEqual({ mode: 'both', trigger: 'source_changed' });
    await update(w, p.id, { keep: { off: true } }); await pressKeep(w.envOf('staging'), p.id);
    expect(w.raw.prepare('SELECT upkeep FROM tracks').get()).toEqual({ upkeep: null });
    // A page nobody else can reach changes at once, and its answer says what became of the pipe.
    const own = await w.page('staging', 'Brent', 'Mine alone', { data, private: true });
    expect((await update(w, own.id, { keep: keep(A) })).text).toContain('\nkeep: api api.example/a → now.price, now.at; every 없음 (일일 keep) — new pipe');
    expect((await update(w, own.id, { keep: { off: true } })).text).toContain('\nkeep: off; its data stays');
    expect((await update(w, own.id, { keep: { off: true } })).text).toContain('it had no pipe');
  });
});

describe('a keep that cannot be kept', () => {
  const bad: [string, Record<string, unknown> | string, RegExp][] = [
    ['an address that is not https', keep('http://api.example/a'), /url must be a public https address/],
    ['an address with a key', keep(A + '?api_key=x'), /no key, token or password/],
    ['a pick that is no path', keep(A, { pick: ['a b!'] }), /pick has "a b!"/],
    ['a value nothing picks', keep(A, { into: { x: 'volume' } }), /into takes "volume", which pick does not read/],
    ['a pace out of range', keep(A, { every: 7200 }), /every must be 30 to 3600 seconds/],
    ['nothing it gives', keep(A, { gives: [] }), /gives must be/],
    ['no object', 'https://api.example/a', /it must be an object/],
  ];
  it.each(bad)('is refused before the page is touched: %s', async (_, k, why) => {
    const w = await twinWorld(), p = await w.page('staging', 'Brent', 'Brent crude', { data, keep: keep(A) });
    const was = [w.raw.prepare('SELECT * FROM pages').all(), w.raw.prepare('SELECT upkeep FROM tracks').all(), w.store.text(`pages/${p.id}/index.html`)];
    const r = await update(w, p.id, { keep: k });
    expect([r.error, /^keep is not valid: /.test(r.text), /The page was not changed\.$/.test(r.text)]).toEqual([true, true, true]);
    expect(r.text).toMatch(why);
    expect([w.raw.prepare('SELECT * FROM pages').all(), w.raw.prepare('SELECT upkeep FROM tracks').all(), w.store.text(`pages/${p.id}/index.html`)]).toEqual(was);
    const fresh = await w.tool('staging', 'publish_page', { subject: 'New', title: 'New', html: floorPage('<p>n</p>'), keep: k });
    expect([fresh.error, /The page was not published\.$/.test(fresh.text)]).toEqual([true, true]);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM tracks').get()).toEqual({ n: 1 });
  });
  it('is refused in the page\'s head too, where it is not JSON', () => {
    expect(keepAsked({ html: '<script type="application/json" id="tiffin-keep">{oops</script>' })).toEqual({ why: 'the tiffin-keep block in the page\'s head is not a JSON object' });
    expect(keepAsked({ html: '<p>no block</p>' })).toBeNull();
  });
});

describe('a tiffin that is full', () => {
  it('refuses a sixth pipe, on a new page or an old one, and keeps the five', async () => {
    const w = await twinWorld(), first = await w.page('staging', 'Prices', 'P0', { data, keep: keep(A + '0') });
    for (let i = 1; i < 5; i++) await w.page('staging', 'Prices', 'P' + i, { data, keep: keep(A + i) });
    const five = sources(w, first.tiffin);
    expect(five).toHaveLength(5);
    const bare = await w.page('staging', 'Prices', 'Bare', { data });
    for (const r of [await update(w, bare.id, { keep: keep(B) }), await w.tool('staging', 'publish_page', { subject: 'Prices', title: 'Six', html: floorPage('<p>6</p>'), keep: keep(B) }), await w.tool('staging', 'publish_page', { tiffin: first.tiffin, title: 'Six', html: floorPage('<p>6</p>'), keep: keep(B) }), await w.tool('staging', 'publish_page', { take_of: first.id, title: 'Six', html: floorPage('<p>6</p>'), keep: keep(B) })]) {
      expect(r.error).toBe(true);
      expect(r.text).toMatch(/SOURCE_LIMIT/);
    }
    expect(sources(w, first.tiffin)).toEqual(five);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 6 });
    // One of the five changes its own.
    expect((await update(w, first.id, { keep: keep(B) })).error).toBe(false);
    expect(sources(w, first.tiffin)).toHaveLength(5);
  });
  it('says so when an address another page was kept from moves to this one', async () => {
    const w = await twinWorld(), a = await w.page('staging', 'Prices', 'Monday', { data, keep: keep(A) });
    const r = await w.tool('staging', 'publish_page', { subject: 'Prices', title: 'Tuesday', html: floorPage('<p>t</p>'), data, keep: keep(A) });
    expect(r.text).toContain(`taken over from ${a.id} (every 없음), which this API no longer moves`);
  });
});

describe('align', () => {
  it('stays out of the tools an app is offered', async () => {
    const w = await twinWorld();
    const r = await w.send('staging', '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + 'tok-staging-p1'.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) });
    const names = ((await r.json()) as { result: { tools: { name: string; description: string }[] } }).result.tools;
    expect(names.map((t) => t.name)).not.toContain('align');
    expect(names.find((t) => t.name === 'update_page')!.description).toMatch(/replaces the page's earlier pipe/);
  });
});
