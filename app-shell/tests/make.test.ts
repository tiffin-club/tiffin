import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { BRIEF, FIND, MAKE, TRIES, findSources, knownSources, makeTiffin, placeNamed } from '../src/make/maker.js';
import { dataSoFar, itemsOf } from '../src/make/early.js';
import { PICK, linesOf, toOpen } from '../src/make/pick.js';
import type { Rail, Rails, Sent } from '../src/model/ask.js';
import { makeOf } from '../src/model/craft.js';
import { TALK } from '../src/model/talk.js';
import { tiffinFor } from '../src/track/align.js';
import { d1 } from './d1.js';
import { briefKitOf } from '../src/make/briefkit.js';
import { floorPage } from './floor.js';
import { METEO } from './assets.js';

/*
 * tiffin's own agent making a tiffin in the app: sources found and proven, the upkeep and character agreed, and a
 * first page that holds up against the research's disappointments, or none.
 */
const ORIGIN = 'https://staging.tiffin.club', TODAY = new Date().toISOString().slice(0, 10);

function bucket() {
  const kept = new Map<string, string>();
  return { kept, r2: {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)! } : null),
  } as unknown as R2Bucket };
}

/** The web: a news feed for any subject, one real trade feed, a geocoder and a forecast. Anything else is not there. */
const web = { asked: [] as string[], get: async (u: string): Promise<Response> => {
  web.asked.push(u);
  if (u.startsWith('https://news.google.com/rss/search')) return new Response('<rss><channel><item><title>HBM4 orders double</title><link>https://news.google.com/a/1</link><pubDate>Tue, 08 Dec 2026 09:00:00 GMT</pubDate></item></channel></rss>');
  if (u === 'https://semi.example/rss') return new Response('<rss><channel><item><title>New 2nm line in Kumamoto</title><link>https://semi.example/k</link></item></channel></rss>');
  if (u.startsWith('https://nominatim.openstreetmap.org/search?')) return Response.json([{ name: 'Lisbon', lat: '38.7167', lon: '-9.1333', address: { country: 'Portugal', country_code: 'pt' } }]);
  if (u.startsWith('https://api.met.no/weatherapi/locationforecast/2.0/')) return Response.json(METEO);
  return new Response('', { status: 404 });
} };

/** A model that answers the source finder, the desk editor and the page maker as the test says. */
function model(find: unknown, pages: unknown[], picked: unknown = { events: [] }) {
  const sent: Sent[] = [];
  let n = 0;
  const rail: Rail = { chat: async (q) => { sent.push(q); return { text: JSON.stringify(q.system.startsWith(FIND.split('\n')[0]!) ? find : q.system.startsWith(PICK.split('\n')[0]!) ? picked : pages[Math.min(n++, pages.length - 1)]) }; } };
  return { sent, rails: { house: rail } as Rails };
}

const PAGE = '<!doctype html><html><head></head><body><div class="face back"><button onclick="more()">More</button></div><script>function more(){}</script></body></html>';
const KIT = { ground: '#101418', surface: '#EEF2F5', ink: '#EEF2F5', accent: '#3FA7FF', accentSoft: '#16283A', fontDisplay: 'Inter', badgeLabel: 'SEMI', crestUrl: null };
const TODAYS = { kit: KIT, lede: 'Arizona fab 2 starts volume production', context: 'TSMC says the second Arizona fab is shipping N3 wafers.', since: 'first', parts: ['design', 'foundry', 'packaging', 'equipment'] };
const item = (o: Record<string, unknown> = {}) => ({ title: 'HBM4 orders double', why: 'Your memory suppliers sell out a year ahead.', source: 'https://news.google.com/a/1', at: TODAY, area: 'foundry', ...o });

async function world() {
  const shared = d1(), { r2, kept } = bucket();
  shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  return { shared, kept, env: { DB: shared.db, R2: r2, APP_ORIGIN: ORIGIN } };
}

describe('the talk asks tiffin to make what the agent agreed to keep', () => {
  it('takes the ⊕ line off the reply', () => {
    expect(makeOf('I will watch HBM and fabs for you, every morning.\n⊕ tracking: AI chip supply chain')).toEqual({ text: 'I will watch HBM and fabs for you, every morning.', make: { character: 'tracking', subject: 'AI chip supply chain' } });
    expect(makeOf('Lisbon in March, then.\n⊕ Travel: Lisbon')).toMatchObject({ make: { character: 'travel', subject: 'Lisbon' } });
    expect(makeOf('Nice.\n⊕ shopping: shoes')).toEqual({ text: 'Nice.' });
    // The subject is the tiffin's name: it says what it is about, never who made it. The agent is told so.
    expect(TALK).toContain('never who made it');
    expect(makeOf('On it.\n⊕ tracking: From tiffin')).toEqual({ text: 'On it.' });
    expect(makeOf('On it.\n⊕ tracking: 뜨개질 요즘')).toMatchObject({ make: { subject: '뜨개질 요즘' } });
    expect(makeOf('Just talk.')).toEqual({ text: 'Just talk.' });
  });
});

describe('the in-app agent makes a tiffin: sources proven, upkeep agreed, a first page that holds up', () => {
  it('knows a second news feed for tracking, whose links are the articles themselves and not a redirect Google guards', () => {
    expect(knownSources('tracking', 'HBM 공급', null, 'ko').map((s) => s.url)).toEqual([
      'https://news.google.com/rss/search?q=HBM%20%EA%B3%B5%EA%B8%89&hl=ko',
      'https://www.bing.com/news/search?q=HBM%20%EA%B3%B5%EA%B8%89&format=rss&setlang=ko',
    ]);
  });

  it('proves every source before agreeing it: tiffin\'s own news feed, and only the named ones that answer', async () => {
    const m = model({ sources: [
      { kind: 'feed', url: 'https://semi.example/rss', gives: ['fab news'] },
      { kind: 'feed', url: 'https://made-up.example/rss', gives: ['rumours'] },
      { kind: 'api', url: 'https://x.example/?api_key=1', gives: ['secrets'] },
    ] }, []);
    const s = await findSources('tracking', 'AI chip supply chain', null, m.rails, web.get, 'ko');
    expect(s!.map((x) => x.url)).toEqual(['https://news.google.com/rss/search?q=AI%20chip%20supply%20chain&hl=ko', 'https://semi.example/rss']);
    // The address with a key in it was never even asked for.
    expect(web.asked).not.toContain('https://x.example/?api_key=1');
  });

  it('reads tiffin\'s own feed while the model names more, and every named source at once, so the wait is the slowest and not the sum', async () => {
    const at: string[] = [];
    const get = async (u: string): Promise<Response> => {
      at.push('ask ' + u);
      // Each answer comes a moment later: a source asked only after another has answered is not at once.
      await new Promise((r) => setTimeout(r, 25));
      at.push('answered ' + u);
      return web.get(u);
    };
    const rail: Rail = { chat: async () => {
      // The model names its sources only after a moment; tiffin's feed must already have been asked for by then.
      await new Promise((r) => setTimeout(r, 10));
      at.push('model answers');
      return { text: JSON.stringify({ sources: [{ kind: 'feed', url: 'https://semi.example/rss', gives: ['fab news'] }, { kind: 'feed', url: 'https://made-up.example/rss', gives: ['rumours'] }] }) };
    } };
    const s = await findSources('tracking', 'AI chips', null, { house: rail }, get);
    expect(s!.map((x) => x.url)).toEqual(['https://news.google.com/rss/search?q=AI%20chips&hl=en', 'https://semi.example/rss']);
    expect(at.indexOf('ask https://news.google.com/rss/search?q=AI%20chips&hl=en')).toBeLessThan(at.indexOf('model answers'));
    // Both named sources were asked before either of them answered.
    expect(at.indexOf('ask https://made-up.example/rss')).toBeLessThan(at.indexOf('answered https://semi.example/rss'));
  });

  it('makes a tracking tiffin, sending a page that would disappoint back with its faults until it holds up', async () => {
    const w = await world();
    const m = model({ sources: [] }, [
      { title: 'Chips', html: PAGE, data: { items: [item({ why: 'big' })] } },
      { title: 'AI chip supply chain', subtitle: 'What moved today', html: PAGE, data: { ...TODAYS, asOf: TODAY, items: [item(), item({ title: 'TSMC CoWoS +40%' }), item({ title: 'SK hynix M15X opens' })] } },
    ]);
    const out = await makeTiffin(w.env, { id: 'p1', topics: ['semiconductors'] }, { subject: 'AI chip supply chain', character: 'tracking' }, m.rails, web.get);
    expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 2, sources: 1 });
    const makes = m.sent.filter((q) => q.system.startsWith(BRIEF.split('\n')[0]!));
    expect(makes).toHaveLength(2);
    expect(makes[0]!.user).toContain('HBM4 orders double');
    expect(makes[1]!.user).toMatch(/STALE[\s\S]*SHALLOW|SHALLOW[\s\S]*STALE/);
    // The first answer wrote no kit: that comes back with the rest, not in a round of its own.
    expect(makes[1]!.user).toContain('"at":"kit"');
    const t = (await tiffinFor(w.shared.db, 'p1', { id: (out as { tiffin: string }).tiffin }, '')) as { upkeep: { character: string; sources: { kind: string }[] }; keptBy: string };
    expect(t.upkeep).toMatchObject({ character: 'tracking', sources: [{ kind: 'feed' }] });
    expect(t.keptBy).toBe('tiffin');
    // What it read is marked, so the keeper's first keeping hears only what is new.
    expect(JSON.parse((w.shared.raw.prepare('SELECT seen FROM tracks').get() as { seen: string }).seen)).toHaveProperty(['https://news.google.com/rss/search?q=AI%20chip%20supply%20chain&hl=en']);
  });

  it('groups the headlines by event, opens each event\'s own article in C-Side, and makes the page from words (plumbing: a fake box and model)', async () => {
    const w = await world();
    const feeds = async (u: string): Promise<Response> => {
      if (u.startsWith('https://news.google.com/rss/search')) return new Response('<rss><channel>'
        + '<item><title>HBM4 orders double - 전자신문</title><link>https://news.google.com/rss/articles/A1</link><pubDate>Tue, 08 Dec 2026 09:00:00 GMT</pubDate></item>'
        + '<item><title>A game console sale</title><link>https://news.google.com/rss/articles/Z9</link><pubDate>Tue, 08 Dec 2026 08:00:00 GMT</pubDate></item></channel></rss>');
      if (u === 'https://semi.example/rss') return new Response('<rss><channel><item><title>SK hynix: HBM4 orders for 2027 double</title><link>https://semi.example/hbm4</link><pubDate>2026-12-08 10:00:00</pubDate></item></channel></rss>');
      // The article draws its words with scripts: a plain read finds none, so it is opened in C-Side.
      if (u === 'https://semi.example/hbm4') return new Response('<html><body><div id="app"></div></body></html>', { headers: { 'content-type': 'text/html' } });
      return web.get(u);
    };
    const asked: { url: string; steps: Record<string, unknown>[] }[] = [];
    const env = { ...w.env, CSIDE: { fetch: async (_u: string, init: RequestInit) => {
      const b = JSON.parse(String(init.body)) as { loads: { url: string; steps: Record<string, unknown>[] }[] };
      return Response.json({ outs: b.loads.map((l) => { asked.push(l); return { ok: true, url: l.url, outputs: [`<html><head><title>SK hynix HBM4</title></head><body><main><p>${'SK hynix said on Tuesday that HBM4 orders for 2027 have doubled. '.repeat(8)}</p></main></body></html>`] }; }) });
    } } as unknown as Fetcher };
    const good = { title: 'AI chip supply chain', html: PAGE, data: { ...TODAYS, asOf: TODAY, items: [item(), item({ title: 'TSMC CoWoS +40%' }), item({ title: 'SK hynix M15X opens' })] } };
    const m = model({ sources: [{ kind: 'feed', url: 'https://semi.example/rss', gives: ['fab news'] }] }, [good], { events: [{ name: 'HBM4 orders for 2027 double', lines: [1, 3], weight: 3 }] });
    const out = await makeTiffin(env, { id: 'p1', topics: [] }, { subject: 'AI chip supply chain', character: 'tracking' }, m.rails, feeds);
    expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 1 });
    // The desk saw every headline, numbered; the game sale it left out is on no page.
    const pick = m.sent.find((q) => q.system.startsWith(PICK.split('\n')[0]!))!;
    expect(pick.user).toContain('[2]');
    // The event's own article was opened, the publisher's address and not the aggregator's redirect; no photographs.
    // (The publish gate plays the house's own page too, one gate for every maker: that look is not an article read.)
    const read = asked.filter((x) => typeof x.url === 'string' && x.url.startsWith('https://'));
    expect(read.map((x) => x.url)).toEqual(['https://semi.example/hbm4']);
    expect(read.every((x) => x.steps.every((st) => !('pictures' in st)))).toBe(true);
    const make = m.sent.find((q) => q.system.startsWith(BRIEF.split('\n')[0]!))!.user;
    expect(make).toContain('1. HBM4 orders for 2027 double (weight 3)');
    expect(make).toContain('HBM4 orders for 2027 have doubled');
    expect(make).toContain('for the event "HBM4 orders for 2027 double"');
    expect(make).not.toContain('A game console sale (weight');
  });

  it('the desk\'s headlines keep their day and site, and each event opens its publisher first, a second outlet for the strong ones', () => {
    const read = [{ source: { kind: 'feed', url: 'https://news.google.com/rss/search?q=x', gives: [] }, same: false, mark: {}, text: 'Tue, 08 Dec 2026 09:00:00 GMT HBM4 orders double - 전자신문 <https://news.google.com/rss/articles/A1>\nno address here' },
      { source: { kind: 'feed', url: 'https://www.thelec.kr/rss', gives: [] }, same: false, mark: {}, text: '2026-12-09 14:47:57 SK하이닉스, 페낭에 후공정 거점 <https://www.thelec.kr/news/articleView.html?idxno=66621>\n2026-12-09 HBM4 수주 두 배 <https://www.thelec.kr/news/articleView.html?idxno=66622>' }] as never;
    const lines = linesOf(read);
    expect(lines).toEqual([
      { n: 1, at: 'Tue, 08 Dec 2026 09:00:00 GMT', title: 'HBM4 orders double - 전자신문', url: 'https://news.google.com/rss/articles/A1', host: 'news.google.com', from: 'https://news.google.com/rss/search?q=x' },
      { n: 2, at: '2026-12-09 14:47:57', title: 'SK하이닉스, 페낭에 후공정 거점', url: 'https://www.thelec.kr/news/articleView.html?idxno=66621', host: 'thelec.kr', from: 'https://www.thelec.kr/rss' },
      { n: 3, at: '2026-12-09', title: 'HBM4 수주 두 배', url: 'https://www.thelec.kr/news/articleView.html?idxno=66622', host: 'thelec.kr', from: 'https://www.thelec.kr/rss' },
    ]);
    const open = toOpen([{ name: 'HBM4', weight: 3, lines: [lines[0]!, lines[2]!] }, { name: 'Penang', weight: 1, lines: [lines[1]!] }]);
    expect(open.map((o) => o.url)).toEqual(['https://www.thelec.kr/news/articleView.html?idxno=66622', 'https://www.thelec.kr/news/articleView.html?idxno=66621']);
  });

  it('reads every source at once, not one after another', async () => {
    let now = 0, most = 0;
    const slow = async (u: string): Promise<Response> => { now++; most = Math.max(most, now); await new Promise((r) => setTimeout(r, 20)); now--; return web.get(u); };
    const m = model({ sources: [{ kind: 'feed', url: 'https://semi.example/rss', gives: ['fab news'] }, { kind: 'feed', url: 'https://made-up.example/rss', gives: ['x'] }] }, []);
    await findSources('tracking', 'AI chip supply chain', null, m.rails, slow, 'ko');
    expect(most).toBeGreaterThanOrEqual(3);
  });

  it('tells the card what the model does while it writes the first page, not only once it has finished (plumbing: a fake model that is heard)', async () => {
    const w = await world();
    const told: { step: string; chars?: number }[] = [];
    const rail: Rail = { chat: async (q, hear) => {
      if (q.system.startsWith(FIND.split('\n')[0]!)) return { text: JSON.stringify({ sources: [] }) };
      // A rail that streams tells each stretch of the page as it is written; the answer comes after.
      hear?.({ step: 'write', chars: 2000 });
      hear?.({ step: 'write', chars: 4000 });
      return { text: JSON.stringify({ title: 'Chips', html: PAGE, data: { ...TODAYS, asOf: TODAY, items: [item(), item({ title: 'B' }), item({ title: 'C' })] } }) };
    } };
    await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'AI chip supply chain', character: 'tracking' }, { house: rail }, web.get, Date.now(), (s) => told.push(s as { step: string; chars?: number }));
    expect(told.filter((s) => s.step === 'write').map((s) => s.chars).slice(0, 2)).toEqual([2000, 4000]);
  });

  it('shows the first items on the card once the data at the head of the answer closes and passes, while the page is still being written (plumbing: a fake model that streams)', async () => {
    const w = await world();
    const data = { ...TODAYS, asOf: TODAY, items: [item(), item({ title: 'TSMC CoWoS +40%' }), item({ title: 'SK hynix M15X opens' })] };
    const full = JSON.stringify({ data, title: 'Chips', subtitle: 'What moved', html: PAGE });
    const events: string[] = [];
    const rail: Rail = { chat: async (q, hear) => {
      if (q.system.startsWith(FIND.split('\n')[0]!)) return { text: JSON.stringify({ sources: [] }) };
      expect(q.stream).toBe(true);
      for (let i = 0; i < full.length; i += 97) hear?.({ step: 'say', d: full.slice(i, i + 97) });
      events.push('answer');
      return { text: full };
    } };
    const told: { step: string; title?: string; url?: string }[] = [];
    const out = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'AI chip supply chain', character: 'tracking' }, { house: rail }, web.get, Date.now(), (s) => { told.push(s as never); if (s.step === 'item') events.push('item'); });
    expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 1 });
    // Three items, each with the address it came from, told before the answer was whole.
    expect(told.filter((s) => s.step === 'item')).toEqual([
      { step: 'item', title: 'HBM4 orders double', url: 'https://news.google.com/a/1' },
      { step: 'item', title: 'TSMC CoWoS +40%', url: 'https://news.google.com/a/1' },
      { step: 'item', title: 'SK hynix M15X opens', url: 'https://news.google.com/a/1' },
    ]);
    expect(events.indexOf('item')).toBeLessThan(events.indexOf('answer'));
    // How much is written is told as well, from the words streamed.
    expect(told.some((s) => s.step === 'write')).toBe(true);
  });

  it('shows no item for data that breaks the contract, and each item once when a later answer holds', async () => {
    const w = await world();
    const bad = { ...TODAYS, asOf: TODAY, items: [item({ source: 'https://unagreed.example/x' }), item({ title: 'B' }), item({ title: 'C' })] };
    const good = { ...TODAYS, asOf: TODAY, items: [item(), item({ title: 'B' }), item({ title: 'C' })] };
    const answers = [JSON.stringify({ data: bad, title: 'Chips', html: PAGE }), JSON.stringify({ data: good, title: 'Chips', html: PAGE }), JSON.stringify({ data: good, title: 'Chips', html: PAGE })];
    let n = 0;
    const rail: Rail = { chat: async (q, hear) => {
      if (q.system.startsWith(FIND.split('\n')[0]!)) return { text: JSON.stringify({ sources: [] }) };
      const text = answers[Math.min(n++, answers.length - 1)]!;
      hear?.({ step: 'say', d: text });
      return { text };
    } };
    const items: string[] = [];
    // The first answer breaks the contract and shows nothing; the second is the first to pass and shows its items once.
    const out = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'AI chip supply chain', character: 'tracking' }, { house: rail }, web.get, Date.now(), (s) => { if (s.step === 'item') items.push((s as { title: string }).title); });
    expect(out).toMatchObject({ tries: 2 });
    expect(items).toEqual(['HBM4 orders double', 'B', 'C']);
  });

  it('reads the data off the head of a streamed answer, only once it has closed', () => {
    expect(dataSoFar('{"data":{"asOf":"2026-12-09","items":[{"title":"A \\"q\\" }"')).toBeUndefined();
    expect(dataSoFar('{"data":{"asOf":"x","items":[{"title":"A \\"q\\" }"}]},"title":"T","html":"<!doc')).toEqual({ asOf: 'x', items: [{ title: 'A "q" }' }] });
    expect(dataSoFar('```json\n{ "data" : {"a":1}, "title"')).toEqual({ a: 1 });
    // An answer that does not lead with its data has none to show early; the whole answer is still checked as ever.
    expect(dataSoFar('{"title":"T","data":{"a":1}}')).toBeUndefined();
    expect(itemsOf({ items: [{ title: 'x', source: 'https://a.example/' }, { title: '', source: 'https://a.example/' }, { source: 'https://a.example/' }, 3] })).toEqual([{ title: 'x', url: 'https://a.example/' }]);
  });

  it('a tracking page is drawn by tiffin from the brief the model writes; the first says it is the first, the next is held against the last', async () => {
    const w = await world();
    const brief = (since: string) => ({ title: 'AI chip supply chain', subtitle: 'Penang', html: '<p>ignored</p>', data: { ...TODAYS, since, asOf: TODAY, items: [item(), item({ title: 'TSMC CoWoS +40%' }), item({ title: 'SK hynix M15X opens' })] } });
    const m = model({ sources: [] }, [brief('HBM4 moved from talk to orders.'), brief('Since Monday: CoWoS capacity added.')]);
    const one = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'AI chip supply chain', character: 'tracking', lang: 'ko' }, m.rails, web.get) as { page: string };
    const html = w.kept.get(`pages/${one.page}/index.html`)!;
    expect(html).toContain('data-lede');
    expect(html).not.toContain('ignored');
    expect(html).toContain('lang="ko"');
    // Nothing was before it: tiffin says so, whatever the model wrote.
    expect(JSON.parse(w.kept.get(`pages/${one.page}/data.json`)!)).toMatchObject({ since: 'first', lede: TODAYS.lede });
    // Its kit is kept on the tiffin, never in the page's data; the next page is made to it and its own kit is not read.
    expect(JSON.parse(w.kept.get(`pages/${one.page}/data.json`)!)).not.toHaveProperty('kit');
    expect(briefKitOf((w.shared.raw.prepare('SELECT kit FROM tracks').get() as { kit: string }).kit)).toEqual(KIT);
    const two = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'AI chip supply chain', character: 'tracking', lang: 'ko' }, m.rails, web.get, Date.now() + 1000) as { page: string };
    const writes = m.sent.filter((q) => q.system.startsWith(BRIEF.split('\n')[0]!));
    expect(writes[0]!.user).not.toContain('previous');
    expect(writes[1]!.user).toContain('previous');
    expect(writes[1]!.user).toContain(TODAYS.lede);
    expect(writes[0]!.user).not.toContain('SEMI');
    expect(writes[1]!.user).toContain('SEMI');
    expect(JSON.parse(w.kept.get(`pages/${two.page}/data.json`)!)).toMatchObject({ since: 'Since Monday: CoWoS capacity added.' });
  });

  it('writes the brief at medium effort with room to finish: its thinking is spent on today\'s data, not a page', async () => {
    // Measured 12-09 on staging's runs: at high effort a page's answer was about a quarter of the tokens it spent (26,878 out
    // for 18,794 characters), at 120 tokens a second. A brief is data from articles already read and events already picked.
    const w = await world();
    const m = model({ sources: [] }, [{ title: 'Chips', data: { ...TODAYS, asOf: TODAY, items: [item(), item({ title: 'B' }), item({ title: 'C' })] } }]);
    await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'AI chip supply chain', character: 'tracking' }, m.rails, web.get);
    const write = m.sent.find((q) => q.system.startsWith(BRIEF.split('\n')[0]!))!;
    expect(write).toMatchObject({ tier: 'top', effort: 'medium' });
    // Thinking counts against the cap: a brief cut off mid-answer is written again from the start.
    expect(write.maxTokens).toBeGreaterThanOrEqual(32_000);
  });

  it('makes the page from the sources\' words alone where there is no C-Side', async () => {
    const w = await world();
    const m = model({ sources: [] }, [{ title: 'Chips', html: PAGE, data: { ...TODAYS, asOf: TODAY, items: [item(), item({ title: 'B' }), item({ title: 'C' })] } }]);
    expect(await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'AI chip supply chain', character: 'tracking' }, m.rails, web.get)).toMatchObject({ tries: 1 });
    const u = m.sent.find((q) => q.system.startsWith(BRIEF.split('\n')[0]!))!.user;
    expect(u).not.toContain('seen 1');
    expect(u).not.toContain('web-1');
  });

  it('keeps nothing when the page never holds up', async () => {
    const w = await world();
    const m = model({ sources: [] }, [{ title: 'Chips', html: PAGE, data: { items: [] } }]);
    const out = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'AI chips', character: 'tracking' }, m.rails, web.get);
    expect(out).toMatchObject({ error: 'CHECK_FAILED', faults: expect.arrayContaining([expect.objectContaining({ code: 'SHALLOW' })]) });
    expect(m.sent.filter((q) => q.system.startsWith(BRIEF.split('\n')[0]!))).toHaveLength(TRIES);
    expect(w.shared.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
  });

  it('finds a place named in the person\'s language, with a manual redirect that refuses a 302, and reads tiffin\'s own feed again when it did not answer once', async () => {
    const inits: (RequestInit | undefined)[] = [];
    const geo = async (u: RequestInfo | URL, init?: RequestInit): Promise<Response> => { web.asked.push(String(u)); inits.push(init); return Response.json([{ name: '리스본', lat: '38.72', lon: '-9.15', address: { country: '포르투갈' } }]); };
    expect((await placeNamed('리스본', geo, 'ko-KR'))!.lat).toBe(38.72);
    expect(web.asked.at(-1)).toContain('accept-language=ko');
    expect(inits.at(-1)?.redirect).toBe('manual');
    expect(inits.at(-1)?.redirect).not.toBe('error'); // workerd throws on redirect: 'error'
    // Under redirect: 'manual' a 302 is returned rather than thrown: placeNamed refuses it and never follows.
    expect(await placeNamed('리스본', async () => new Response(null, { status: 302, headers: { location: 'https://evil.example/next' } }), 'ko-KR')).toBeNull();
    let busy = 1;
    const flaky = async (u: string): Promise<Response> => (u.startsWith('https://news.google.com/') && busy-- > 0 ? new Response('', { status: 503 }) : web.get(u));
    const s = await findSources('tracking', 'AI chip supply chain', null, model({ sources: [] }, []).rails, flaky, 'ko');
    expect(s!.map((x) => x.url)).toEqual(['https://news.google.com/rss/search?q=AI%20chip%20supply%20chain&hl=ko']);
  });

  it('makes a travel tiffin from the place\'s own forecast, and its page may ask where the person is', async () => {
    const w = await world();
    const spot = (title: string) => ({ title, why: 'Dry mornings this week, and quiet before ten.', source: 'https://api.met.no/' });
    const html = floorPage('<button onclick="here()">Here</button><script>function here(){ parent.postMessage({ tiffin: \'locate\' }, \'*\'); }</script>');
    const m = model({ sources: [] }, [{ title: 'Lisbon', html, data: { asOf: TODAY, place: { name: 'Lisbon', lat: 38.72, lon: -9.13 }, items: [spot('Alfama at 9'), spot('Belém by tram'), spot('Sintra on the dry day')] } }]);
    const out = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'Lisbon', character: 'travel' }, m.rails, web.get);
    expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 1 });
    expect(m.sent.at(-1)!.user).toContain('"properties.timeseries.0.data.instant.details.air_temperature":1.6');
    const t = (await tiffinFor(w.shared.db, 'p1', { subject: 'Lisbon' }, '')) as { upkeep: { sources: { url: string }[] } };
    expect(t.upkeep.sources[0]!.url).toContain('https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=38.72&lon=-9.13');
  });

  describe('a travel page the model wrote is held to the stage floor and played before it is kept', () => {
    const spot = (title: string) => ({ title, why: 'Dry mornings this week, and quiet before ten.', source: 'https://api.met.no/' });
    const data = { asOf: TODAY, place: { name: 'Lisbon', lat: 38.72, lon: -9.13 }, items: [spot('Alfama at 9'), spot('Belém by tram'), spot('Sintra on the dry day')] };
    const good = floorPage('<button onclick="here()">Here</button><script>function here(){}</script>');
    const linear = floorPage('', '<style>h1{animation:up 1s linear}</style>');
    it('a page that breaks the stage floor is written again, told what it broke', async () => {
      const w = await world();
      const m = model({ sources: [] }, [{ title: 'Lisbon', html: linear, data }, { title: 'Lisbon', html: good, data }]);
      const out = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'Lisbon', character: 'travel' }, m.rails, web.get);
      expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 2 });
      expect(m.sent.at(-1)!.user).toContain('no linear timing');
    });
    it('the page is played with its pictures and kept as the look mended it', async () => {
      const w = await world();
      const m = model({ sources: [] }, [{ title: 'Lisbon', html: good, data }]);
      const seen: string[] = [];
      const out = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'Lisbon', character: 'travel' }, m.rails, web.get, Date.now(), () => {}, async (html) => { seen.push(html); return { html: html.replace('<h1>Front</h1>', '<h1 id="mended">Front</h1>') }; });
      expect(seen).toEqual([good]);
      expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 1 });
      expect(w.kept.get(`pages/${(out as { page: string }).page}/index.html`)).toContain('id="mended"');
    });
    it('a page the look cannot keep goes back to the model with what the look found', async () => {
      const w = await world();
      const m = model({ sources: [] }, [{ title: 'Lisbon', html: good, data }, { title: 'Lisbon', html: good + '<!-- again -->', data }]);
      let n = 0;
      const out = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'Lisbon', character: 'travel' }, m.rails, web.get, Date.now(), () => {}, async (html) => (n++ ? { html } : { failed: ['the page throws: THREE is not defined'] }));
      expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 2 });
      expect(m.sent.at(-1)!.user).toContain('the page throws: THREE is not defined');
    });
  });
});
