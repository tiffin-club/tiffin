import { afterAll, describe, expect, it } from 'vitest';
import type { Rail, Rails, Sent } from '../src/model/ask.js';
import { keepDue } from '../src/keep/keeper.js';
import { patchData, publishPage } from '../src/page/bundle.js';
import { align, alignmentOf, say, tiffinFor } from '../src/track/align.js';
import { DISAPPOINTMENTS, dataFaults, htmlFaults, faceFaults, motionFaults } from '../src/track/character.js';
import { briefPage } from '../src/make/brief.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * The disappointments people are expected to have with a living page (12-09 synthetic consumer research, section 6),
 * each held off in code: a page that would disappoint is refused, whichever agent sends it, and the keeper does not
 * bother anyone for nothing. Every disappointment in DISAPPOINTMENTS is tested here, or the last test fails.
 */
const tested = new Set<string>();
const H = 3600_000, TODAY = new Date().toISOString().slice(0, 10);

function bucket() {
  const kept = new Map<string, string>();
  return { kept, r2: {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)! } : null),
  } as unknown as R2Bucket };
}

/** The fab feed the person agreed to: what it says can change between keepings. */
const feed = { items: [['TSMC Arizona fab 2 starts volume', 'https://fab.example/a']] as [string, string][], get: async (u: string): Promise<Response> => {
  if (u === 'https://fab.example/rss') return new Response(`<rss><channel>${feed.items.map(([t, l]) => `<item><title>${t}</title><link>${l}</link></item>`).join('')}</channel></rss>`);
  return new Response('', { status: 404 });
} };

function model(answer: (q: Sent, n: number) => unknown) {
  const sent: Sent[] = [];
  const rail: Rail = { chat: async (q) => { sent.push(q); return { text: JSON.stringify(answer(q, sent.length)) }; } };
  return { sent, rails: { house: rail } as Rails };
}

const TODAYS = { lede: 'Arizona fab 2 starts volume production', context: 'TSMC says the second Arizona fab is shipping N3 wafers.', since: 'first', parts: ['design', 'foundry', 'packaging', 'equipment'] };
const item = (o: Record<string, unknown> = {}) => ({ title: 'Arizona fab 2 starts volume', why: 'Your US customers get N3 parts without the Taiwan lead time.', source: 'https://fab.example/a', at: TODAY, area: 'foundry', ...o });
const good = { ...TODAYS, asOf: TODAY, items: [item(), item({ title: 'Taylor slips to 2027' }), item({ title: 'ASML ships High-NA #5' })] };
const PAGE = floorPage('<button onclick="flip()">Turn</button><script>function flip(){}</script>');

async function world(character: 'tracking' | 'travel' = 'tracking') {
  const shared = d1(), { r2, kept } = bucket();
  shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  const env = { DB: shared.db, R2: r2, APP_ORIGIN: 'https://staging.tiffin.club' };
  const t = (await tiffinFor(shared.db, 'p1', { subject: character === 'tracking' ? 'Chip supply chain' : 'Lisbon in March' }, '')) as { id: string };
  const sources = character === 'tracking'
    ? [{ kind: 'feed', url: 'https://fab.example/rss', gives: ['fab news'] }]
    : [{ kind: 'api', url: 'https://api.open-meteo.com/v1/forecast?latitude=38.72&longitude=-9.14', gives: ['forecast'] }, { kind: 'page', url: 'https://visitlisboa.example/', gives: ['what is on'] }];
  const agreed = await align(shared.db, 'p1', { tiffin: t.id, upkeep: { grows: 'one', watch: ['fabs'], note: 'One page, kept up.', sources, character } }, '');
  expect(agreed).not.toHaveProperty('error');
  const publish = (b: Record<string, unknown>) => publishPage(env, 'p1', { tiffin: t.id, title: 'Fab watch', html: PAGE, ...b }, feed.get, 'app:Claude');
  return { env, shared, kept, tiffin: t.id, publish };
}
const codes = (r: [unknown, number]) => ((r[0] as { faults?: { code: string }[] }).faults ?? []).map((f) => f.code);

describe('a page that still holds the words of a template is sent back (placeholder text left on the page)', () => {
  const srcs = [{ kind: 'feed' as const, url: 'https://fab.example/rss', gives: ['fabs'] }];
  const at = (data: unknown) => dataFaults('tracking', data, srcs).map((f) => `${f.code} ${f.at}`);
  it('refuses a title that is only a kind of thing and a number, filler text, and a title said twice', () => {
    expect(at({ ...good, items: [item({ title: 'Event 1 happened today' }), ...good.items.slice(1)] })).toEqual(['PLACEHOLDER items.0.title']);
    expect(at({ ...good, items: [item({ title: 'Item 2' }), ...good.items.slice(1)] })).toEqual(['PLACEHOLDER items.0.title']);
    expect(at({ ...good, lede: 'Lorem ipsum dolor sit amet' })).toEqual(['PLACEHOLDER lede']);
    expect(at({ ...good, items: [item({ why: 'TBD, to be written later on' }), ...good.items.slice(1)] })).toEqual(['PLACEHOLDER items.0.why']);
    expect(at({ ...good, items: [good.items[0], good.items[0], good.items[2]] })).toEqual(['PLACEHOLDER items.1.title']);
    tested.add('PLACEHOLDER');
  });
  it('a page that just appears, like a static document, is a disappointment held off: it must move in, and be calmable', () => {
    const still = '<html><body><h1>Norris</h1></body></html>';
    expect(motionFaults(still).map((f) => f.code)).toEqual(['STILL']);
    expect(motionFaults('<style>@keyframes up{from{opacity:0}}h1{animation:up 1s}</style>').map((f) => f.code)).toEqual(['NO_CALM']);
    expect(motionFaults('<style>@keyframes up{from{opacity:0}}h1{animation:up 1s}@media (prefers-reduced-motion: reduce){h1{animation:none}}</style>')).toEqual([]);
    // A hover transition on a page with no script is not an arrival.
    expect(motionFaults('<style>a{transition:color .2s}</style><a>x</a>').map((f) => f.code)).toEqual(['STILL']);
    tested.add('STILL').add('NO_CALM');
  });
  // Owner 12-15: one living scene is the standard; a page with two faces is still read as before.
  it('a page of one face passes with a way to its source; two faces still need the back to hold that link', () => {
    const front = '<section class="face front">x</section>', back = (a: string) => `<section class="face back">${a}</section>`;
    const sheet = '<main class="scene"><canvas></canvas><details><summary>Sources</summary><a href="https://a.co/x">s</a></details></main>';
    expect(faceFaults(sheet)).toEqual([]);
    expect(faceFaults(front + '<aside class="sheet"><a href="https://a.co/x">s</a></aside>')).toEqual([]);
    expect(faceFaults('<main class="scene"><canvas></canvas></main>').map((f) => `${f.code} ${f.at}`)).toEqual(['UNSOURCED page']);
    expect(faceFaults(back('<a href="https://a.co/x">s</a>')).map((f) => f.code)).toEqual(['ONE_FACED']);
    expect(faceFaults(front + back('<p>detail</p>')).map((f) => f.at)).toEqual(['back']);
    expect(faceFaults(front + back('<a href="https://a.co/x">source</a>'))).toEqual([]);
    tested.add('ONE_FACED');
  });
  it('lets real words through, numbers and "today" among them', () => {
    expect(at({ ...good, items: [item({ title: 'TSMC says 2 fabs happened to open today in Arizona' }), ...good.items.slice(1)] })).toEqual([]);
    expect(at({ ...good, items: [item({ title: 'Event rules change at the Tour de France' }), ...good.items.slice(1)] })).toEqual([]);
  });
});

describe('a tracking page is a brief, not a list of headlines', () => {
  const srcs = [{ kind: 'feed' as const, url: 'https://fab.example/rss', gives: ['fabs'] }];
  const at = (data: unknown) => dataFaults('tracking', data, srcs).map((f) => `${f.code} ${f.at}`);
  it('says today\'s change, against the last page, on the subject\'s parts, each event placed on one, its other reports on agreed sources', () => {
    expect(at(good)).toEqual([]);
    expect(at({ ...good, lede: undefined })).toEqual(['SHALLOW lede']);
    expect(at({ ...good, since: '' })).toEqual(['SHALLOW since']);
    expect(at({ ...good, parts: ['one'] })).toContain('SHALLOW parts');
    expect(at({ ...good, items: [item({ area: 'catering' }), ...good.items.slice(1)] })).toEqual(['SHALLOW items.0.area']);
    expect(at({ ...good, items: [item({ also: ['https://fab.example/b', 'https://rumours.example/r'] }), ...good.items.slice(1)] })).toEqual(['UNSOURCED items.0.also.1']);
  });
  it('is drawn by tiffin from its data alone: every tap works, nothing is loaded from elsewhere, the subject is only text', () => {
    const html = briefPage('<b>AI</b> 반도체', 'ko');
    expect(htmlFaults(html, 'tracking')).toEqual([]);
    expect(html).not.toMatch(/<script[^>]+src=|<link[^>]+href=|@import|url\(/);
    expect(html).toContain('&lt;b&gt;AI&lt;/b&gt; 반도체');
    expect(html).toContain('window.__INITIAL_DATA__');
  });
});

describe('the disappointments of the research, held off in code', () => {
  it('정보가 오래되었음: a page says the day it was made true, and when each thing happened', async () => {
    const w = await world();
    expect(codes(await w.publish({ data: { ...good, asOf: undefined } }))).toEqual(['STALE']);
    expect(codes(await w.publish({ data: { ...good, items: [item({ at: '2031-01-01' }), ...good.items.slice(1)] } }))).toContain('STALE');
    expect(codes(await w.publish({ data: { ...good, items: [item({ at: undefined }), ...good.items.slice(1)] } }))).toContain('STALE');
    const [ok, status] = await w.publish({ data: good });
    expect(status).toBe(200);
    expect(ok).toMatchObject({ id: expect.stringMatching(/^pg_/) });
    tested.add('STALE');
  });

  it('아름답지만 내용이 피상적임: three sourced facts at least, each with why it matters, from the agreed sources only', async () => {
    const w = await world();
    const [r, status] = await w.publish({ data: { ...TODAYS, asOf: TODAY, items: [item({ why: 'Big news!' })] } });
    expect(status).toBe(422);
    expect((r as { error: string }).error).toBe('CHECK_FAILED');
    expect(codes([r, status])).toEqual(expect.arrayContaining(['SHALLOW']));
    // One item with its facts under it is as deep as three.
    expect(codes(await w.publish({ data: { ...TODAYS, asOf: TODAY, items: [item({ facts: ['2 fabs', 'N3 and N2'] })] } }))).toEqual([]);
    // A source nobody agreed to is made up, as far as the person can tell.
    expect(codes(await w.publish({ data: { ...good, items: [item({ source: 'https://rumours.example/x' }), ...good.items.slice(1)] } }))).toEqual(['UNSOURCED']);
    expect(codes(await w.publish({ data: { ...good, items: [item({ source: 'https://news.fab.example/b' }), ...good.items.slice(1)] } }))).toEqual([]);
    tested.add('SHALLOW').add('UNSOURCED');
  });

  it('불필요한 알림이 많음: the keeper asks no model when nothing changed, and no second question while one waits', async () => {
    const w = await world();
    const [page] = await w.publish({ data: good });
    const due = () => w.shared.raw.prepare('UPDATE tracks SET kept_at = ? WHERE id = ?').run(Date.now() - 25 * H, w.tiffin);
    due();
    const m = model(() => ({ pages: [], add: null, ask: 'Also watch memory makers?' }));
    expect((await keepDue(w.env, Date.now(), { rails: () => m.rails, get: feed.get }))[0]).toMatchObject({ outcome: 'kept' });
    expect(m.sent).toHaveLength(1);
    // A day on, the feed has nothing new and nobody said anything: kept without a model.
    due();
    expect((await keepDue(w.env, Date.now(), { rails: () => m.rails, get: feed.get }))[0]).toMatchObject({ outcome: 'kept', quiet: true, changed: 0 });
    expect(m.sent).toHaveLength(1);
    // Something new in the feed: the model hears only that, and its question waits behind the one already asked.
    feed.items = [['Samsung Taylor slips to 2027', 'https://fab.example/b'], ...feed.items];
    due();
    await keepDue(w.env, Date.now(), { rails: () => m.rails, get: feed.get });
    expect(m.sent).toHaveLength(2);
    expect(m.sent[1]!.user).toContain('Samsung Taylor slips to 2027');
    expect(m.sent[1]!.user).not.toContain('TSMC Arizona fab 2 starts volume');
    expect((await alignmentOf(w.shared.db, 'p1', w.tiffin)).filter((l) => l.who === 'curator')).toHaveLength(1);
    // The person answering is something to keep for, even when the sources are quiet.
    await say(w.shared.db, w.tiffin, 'person', 'Yes, memory too.');
    due();
    await keepDue(w.env, Date.now(), { rails: () => m.rails, get: feed.get });
    expect(m.sent).toHaveLength(3);
    expect(page).toBeTruthy();
    tested.add('NOISY');
  });

  it('업데이트할 때 디자인이 망가짐: new data keeps the shape the page was made for', async () => {
    const w = await world();
    const [page] = await w.publish({ data: good });
    const id = (page as { id: string }).id;
    const renamed = { asOf: TODAY, entries: good.items };
    expect(codes(await patchData(w.env, 'p1', id, renamed, 'tiffin'))).toContain('SHAPE_CHANGED');
    expect(codes(await patchData(w.env, 'p1', id, { ...good, items: [{ ...item(), at: 20261209 }, ...good.items.slice(1)] }, 'tiffin'))).toContain('SHAPE_CHANGED');
    // More items, and new keys beside the old ones, still fit.
    const [ok, status] = await patchData(w.env, 'p1', id, { ...good, items: [...good.items, item({ title: 'Rapidus pilot line' })], changed: 'Rapidus' }, 'tiffin');
    expect(status).toBe(200);
    expect(ok).toMatchObject({ id });
    tested.add('SHAPE_CHANGED');
  });

  it('인터랙션이 작동하지 않음: every tap does something, and a page asks the app only for what its character grants', async () => {
    expect(htmlFaults('<a href="javascript:void(0)">x</a><a href="/more">more</a><a href="#top">top</a><a href="https://x.example">x</a>', null).map((f) => f.code)).toEqual(['DEAD_TAP', 'DEAD_TAP']);
    expect(htmlFaults('<script src="https://evil.example/x.js"></script><script src="//evil.example/y.js"></script><script src="../x.js"></script>', null).map((f) => [f.code, f.at])).toEqual([
      ['NOT_GRANTED', 'script[src="https://evil.example/x.js"]'], ['NOT_GRANTED', 'script[src="//evil.example/y.js"]'], ['NOT_GRANTED', 'script[src="../x.js"]']]);
    expect(htmlFaults('<script src="https://cdnjs.cloudflare.com/a.js"></script><script src="https://unpkg.com/b"></script><script src="/assets/tiffin-kit.js"></script><script src="https://app.tiffin.club/assets/tiffin-kit.js"></script><script>1</script>', null)).toEqual([]);
    expect(htmlFaults('<button onclick="buy()">Buy</button>', null)).toMatchObject([{ code: 'DEAD_TAP', says: 'buy is not defined in the page' }]);
    expect(htmlFaults('<button onclick="go()">Go</button><script>const go = () => {}</script>', null)).toEqual([]);
    expect(htmlFaults('<form action="https://x.example/"></form>', null).map((f) => f.code)).toEqual(['DEAD_TAP']);
    const locate = floorPage('<button onclick="here()">Here</button><script>function here(){ parent.postMessage({ tiffin: \'locate\' }, \'*\'); }</script>');
    const w = await world();
    expect(codes(await w.publish({ html: locate, data: good }))).toEqual(['NOT_GRANTED']);
    const travel = await world('travel');
    const spot = (title: string) => ({ title, why: 'Quiet in March and ten minutes from your stay.', source: 'https://visitlisboa.example/spots' });
    expect(codes(await travel.publish({ html: locate, data: { asOf: TODAY, place: { name: 'Lisbon', lat: 38.72, lon: -9.14 }, items: [spot('Alfama'), spot('LX Factory'), spot('Belém')] } }))).toEqual([]);
    tested.add('DEAD_TAP').add('NOT_GRANTED');
  });

  it('광고와 추천이 구분되지 않음: anything to buy or book says whether someone paid for it to be there', async () => {
    const w = await world();
    const offer: { asOf: string; items: Record<string, unknown>[] } = { ...good, items: [item({ price: '$1,299', buy: 'https://fab.example/shop' }), ...good.items.slice(1)] };
    expect(codes(await w.publish({ data: offer }))).toEqual(['UNMARKED_AD']);
    offer.items[0] = { ...offer.items[0]!, sponsored: false };
    expect(codes(await w.publish({ data: offer }))).toEqual([]);
    tested.add('UNMARKED_AD');
  });

  it('the keeper is told what its answer broke and answers once more, so a page that would disappoint never lands', async () => {
    const w = await world();
    const [page] = await w.publish({ data: good });
    const id = (page as { id: string }).id;
    feed.items = [['Rapidus 2nm pilot ships', 'https://fab.example/r'], ...feed.items];
    w.shared.raw.prepare('UPDATE tracks SET kept_at = ? WHERE id = ?').run(Date.now() - 25 * H, w.tiffin);
    const m = model((_, n) => (n === 1
      ? { pages: [{ id, data: { ...TODAYS, asOf: TODAY, items: [item({ title: 'Rapidus ships', why: 'wow', source: 'https://rumours.example/r' })] } }], add: null, ask: null }
      : { pages: [{ id, data: { ...good, items: [item({ title: 'Rapidus 2nm pilot ships', source: 'https://fab.example/r' }), ...good.items] } }], add: null, ask: null }));
    const [r] = await keepDue(w.env, Date.now(), { rails: () => m.rails, get: feed.get });
    expect(m.sent).toHaveLength(2);
    expect(m.sent[1]!.user).toContain('UNSOURCED');
    expect(r).toMatchObject({ outcome: 'kept', changed: 1 });
    expect(r).not.toHaveProperty('faults');
    expect(JSON.parse(w.kept.get(`pages/${id}/data.json`)!).items[0].title).toBe('Rapidus 2nm pilot ships');
  });
});

afterAll(() => {
  // Every disappointment of the research has its test above.
  const all = DISAPPOINTMENTS.flatMap((d) => d.faults as readonly string[]);
  const missing = all.filter((c) => !tested.has(c));
  if (missing.length) throw new Error(`no test holds off ${missing.join(', ')}`);
});
