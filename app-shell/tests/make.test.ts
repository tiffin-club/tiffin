import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { FIND, MAKE, MAKE_PAGE, TRIES, findSources, make, makePage, makeTiffin } from '../src/make/maker.js';
import { filesOf } from '../src/model/talk.js';
import type { Rail, Rails, Sent } from '../src/model/ask.js';
import { makeOf } from '../src/model/craft.js';
import { tiffinFor } from '../src/track/align.js';
import { d1 } from './d1.js';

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
  if (u.startsWith('https://geocoding-api.open-meteo.com/')) return Response.json({ results: [{ name: 'Lisbon', latitude: 38.7167, longitude: -9.1333, country: 'Portugal' }] });
  if (u.startsWith('https://api.open-meteo.com/')) return Response.json({ daily: { time: [TODAY], weather_code: [1], temperature_2m_max: [17], temperature_2m_min: [9], precipitation_probability_max: [10] } });
  return new Response('', { status: 404 });
} };

/** A model that answers the source finder and the page maker as the test says. */
function model(find: unknown, pages: unknown[]) {
  const sent: Sent[] = [];
  let n = 0;
  const rail: Rail = { chat: async (q) => { sent.push(q); return { text: JSON.stringify(q.system.startsWith(FIND.split('\n')[0]!) ? find : pages[Math.min(n++, pages.length - 1)]) }; } };
  return { sent, rails: { house: rail } as Rails };
}

const PAGE = '<!doctype html><html><head></head><body><div class="face back"><button onclick="more()">More</button></div><script>function more(){}</script></body></html>';
const item = (o: Record<string, unknown> = {}) => ({ title: 'HBM4 orders double', why: 'Your memory suppliers sell out a year ahead.', source: 'https://news.google.com/a/1', at: TODAY, ...o });

async function world() {
  const shared = d1(), { r2, kept } = bucket();
  shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  return { shared, kept, env: { DB: shared.db, R2: r2, APP_ORIGIN: ORIGIN } };
}

describe('the talk asks tiffin to make what the agent agreed to keep', () => {
  it('takes the ⊕ line off the reply', () => {
    expect(makeOf('I will watch HBM and fabs for you, every morning.\n⊕ tracking: AI chip supply chain')).toEqual({ text: 'I will watch HBM and fabs for you, every morning.', make: { character: 'tracking', subject: 'AI chip supply chain' } });
    expect(makeOf('Lisbon in March, then.\n⊕ Travel: Lisbon')).toMatchObject({ make: { character: 'travel', subject: 'Lisbon' } });
    expect(makeOf('Your album page, then.\n⊕ page: Music editions')).toMatchObject({ make: { character: 'page', subject: 'Music editions' } });
    expect(makeOf('Nice.\n⊕ shopping: shoes')).toEqual({ text: 'Nice.' });
    expect(makeOf('Just talk.')).toEqual({ text: 'Just talk.' });
  });
});

describe('the in-app agent makes a tiffin: sources proven, upkeep agreed, a first page that holds up', () => {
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

  it('makes a tracking tiffin, sending a page that would disappoint back with its faults until it holds up', async () => {
    const w = await world();
    const m = model({ sources: [] }, [
      { title: 'Chips', html: PAGE, data: { items: [item({ why: 'big' })] } },
      { title: 'AI chip supply chain', subtitle: 'What moved today', html: PAGE, data: { asOf: TODAY, items: [item(), item({ title: 'TSMC CoWoS +40%' }), item({ title: 'SK hynix M15X opens' })] } },
    ]);
    const out = await makeTiffin(w.env, { id: 'p1', topics: ['semiconductors'] }, { subject: 'AI chip supply chain', character: 'tracking' }, m.rails, web.get);
    expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 2, sources: 1 });
    const makes = m.sent.filter((q) => q.system.startsWith(MAKE.split('\n')[0]!));
    expect(makes).toHaveLength(2);
    expect(makes[0]!.user).toContain('HBM4 orders double');
    expect(makes[1]!.user).toMatch(/STALE[\s\S]*SHALLOW|SHALLOW[\s\S]*STALE/);
    const t = (await tiffinFor(w.shared.db, 'p1', { id: (out as { tiffin: string }).tiffin })) as { upkeep: { character: string; sources: { kind: string }[] }; keptBy: string };
    expect(t.upkeep).toMatchObject({ character: 'tracking', sources: [{ kind: 'feed' }] });
    expect(t.keptBy).toBe('tiffin');
    // What it read is marked, so the keeper's first keeping hears only what is new.
    expect(JSON.parse((w.shared.raw.prepare('SELECT seen FROM tracks').get() as { seen: string }).seen)).toHaveProperty(['https://news.google.com/rss/search?q=AI%20chip%20supply%20chain&hl=en']);
  });

  it('keeps nothing when the page never holds up', async () => {
    const w = await world();
    const m = model({ sources: [] }, [{ title: 'Chips', html: PAGE, data: { items: [] } }]);
    const out = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'AI chips', character: 'tracking' }, m.rails, web.get);
    expect(out).toMatchObject({ error: 'CHECK_FAILED', faults: expect.arrayContaining([expect.objectContaining({ code: 'SHALLOW' })]) });
    expect(m.sent.filter((q) => q.system.startsWith(MAKE.split('\n')[0]!))).toHaveLength(TRIES);
    expect(w.shared.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
  });

  it('makes a travel tiffin from the place\'s own forecast, and its page may ask where the person is', async () => {
    const w = await world();
    const spot = (title: string) => ({ title, why: 'Dry mornings this week, and quiet before ten.', source: 'https://api.open-meteo.com/' });
    const html = '<!doctype html><html><body><button onclick="here()">Here</button><script>function here(){ parent.postMessage({ tiffin: \'locate\' }, \'*\'); }</script></body></html>';
    const m = model({ sources: [] }, [{ title: 'Lisbon', html, data: { asOf: TODAY, place: { name: 'Lisbon', lat: 38.72, lon: -9.13 }, items: [spot('Alfama at 9'), spot('Belém by tram'), spot('Sintra on the dry day')] } }]);
    const out = await makeTiffin(w.env, { id: 'p1', topics: [] }, { subject: 'Lisbon', character: 'travel' }, m.rails, web.get);
    expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 1 });
    expect(m.sent.at(-1)!.user).toContain('"daily.temperature_2m_max":[17]');
    const t = (await tiffinFor(w.shared.db, 'p1', { subject: 'Lisbon' })) as { upkeep: { sources: { url: string }[] } };
    expect(t.upkeep.sources[0]!.url).toContain('latitude=38.72&longitude=-9.13');
  });

  it('is a route for the signed-in person, for the two characters only', async () => {
    const w = await world();
    const env = { ...w.env, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
    for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
      const r = (await account(new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), env))!;
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
    }
    const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    const post = (body: unknown, c: string | null = cookie) => make(new Request(ORIGIN + '/api/make', { method: 'POST', headers: { 'x-tiffin': '1', ...(c ? { cookie: c } : {}) }, body: JSON.stringify(body) }), env, { rails: () => model({ sources: [] }, []).rails, get: web.get });
    expect((await post({ subject: 'AI chips', character: 'tracking' }, null))!.status).toBe(401);
    expect((await post({ subject: 'Shoes', character: 'shopping' }))!.status).toBe(400);
    expect(await make(new Request(ORIGIN + '/api/other'), env)).toBeNull();
  });
});

const b64 = (s: string) => Buffer.from(s).toString('base64');
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64');

describe('the in-app agent makes a page from what the person gives it (12-09: an album page made elsewhere had no way in)', () => {
  it('takes an html page they attached, and nothing that only claims to be one', () => {
    expect(filesOf({ files: [{ type: 'text/html', name: 'album.html', data: b64('\uFEFF\n<!doctype html><title>Day01</title>') }] })).toHaveLength(1);
    expect(filesOf({ files: [{ type: 'text/html', name: 'x.html', data: b64('MZ\x90 not a page') }] })).toBeNull();
    expect(filesOf({ files: [{ type: 'text/html', name: 'x.html', data: 'A'.repeat(12_000_004) }] })).toBeNull();
  });

  it('makes their own html the page as it is: no model reads it, its inline photos become its files', async () => {
    const w = await world();
    const html = `<!doctype html><html><head><title>Day01 · Soft Stone Morning</title></head><body><img src="data:image/jpeg;base64,${JPEG}"><a href="https://suno.example/playlist">Playlist</a></body></html>`;
    const m = model({ sources: [] }, []);
    const out = await makePage(w.env, { id: 'p1' }, { subject: 'Music editions', talk: 'Them: make this a tiffin page', files: [{ type: 'text/html', name: 'day01.html', data: b64(html) }] }, m.rails, web.get);
    expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 1 });
    expect(m.sent).toHaveLength(0);
    const id = (out as { page: string }).page;
    expect(w.kept.get(`pages/${id}/index.html`)).toContain('<img src="assets/inline-1.jpg">');
    expect(w.shared.raw.prepare('SELECT p.title, t.subject FROM pages p JOIN tracks t ON t.id = p.track_id').get()).toEqual({ title: 'Day01 · Soft Stone Morning', subject: 'Music editions' });
  });

  it('refuses their page where a tap would do nothing, and says where', async () => {
    const w = await world();
    const out = await makePage(w.env, { id: 'p1' }, { subject: 'Music editions', talk: '', files: [{ type: 'text/html', name: 'x.html', data: b64('<!doctype html><button onclick="play()">Play</button>') }] }, model({}, []).rails, web.get);
    expect(out).toMatchObject({ error: 'CHECK_FAILED', faults: [{ code: 'DEAD_TAP', says: 'play is not defined in the page' }] });
  });

  it('makes a page from their photos and words: the photos are its own files, and the model sees them', async () => {
    const w = await world();
    const html = '<!doctype html><html><body><img src="assets/photo-1.jpg"><button onclick="turn()">Turn</button><script>function turn(){document.body.classList.toggle("turned")}</script></body></html>';
    const m = model({}, [{ title: 'Morning walk', subtitle: 'Three photos', html, data: { n: 1 } }]);
    const out = await makePage(w.env, { id: 'p1' }, { subject: 'Walks', talk: 'Them: make a page from these', files: [{ type: 'image/jpeg', name: 'a.jpg', data: JPEG }] }, m.rails, web.get);
    expect(out).toMatchObject({ page: expect.stringMatching(/^pg_/), tries: 1 });
    expect(m.sent[0]!.system.startsWith(MAKE_PAGE.split('\n')[0]!)).toBe(true);
    expect(m.sent[0]!.files).toHaveLength(1);
    expect(m.sent[0]!.user).toContain('assets/photo-1.jpg');
    const id = (out as { page: string }).page;
    expect(Buffer.from(w.kept.get(`pages/${id}/assets/photo-1.jpg`)!, 'binary').length).toBeGreaterThan(0);
    void MAKE;
  });
});
