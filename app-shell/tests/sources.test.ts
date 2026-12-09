import { describe, expect, it } from 'vitest';
import { itemsOf, readSource, robotsAllow, sourceOf, sourcesOf, USER_AGENT, type Source } from '../src/track/sources.js';

/** The web as a test says it answers, keeping what was asked and with which headers. */
function web(answer: (u: string, h: Record<string, string>) => Response) {
  const asked: { url: string; headers: Record<string, string> }[] = [];
  return { asked, get: async (url: string, init?: RequestInit) => { const headers = (init?.headers ?? {}) as Record<string, string>; asked.push({ url, headers }); return answer(url, headers); } };
}

const RSS = (items: [string, string][]) => `<?xml version="1.0"?><rss><channel><title>Fab</title>${items.map(([t, l]) => `<item><title><![CDATA[${t}]]></title><link>${l}</link><pubDate>Tue, 08 Dec 2026 09:00:00 GMT</pubDate></item>`).join('')}</channel></rss>`;

describe('sources: where a tiffin\'s facts come from, and the rules for reading them', () => {
  it('says what each source is and gives; reads api, then feed, then page, the cheapest first', () => {
    const s = sourcesOf([
      { kind: 'page', url: 'https://club.example/', gives: ['squad news'] },
      { kind: 'feed', url: 'https://club.example/rss', gives: ['results'] },
      { kind: 'api', url: 'https://api.open-meteo.com/v1/forecast?latitude=37.57&longitude=126.98', gives: ['forecast'], pick: ['current.temperature_2m'] },
    ]) as Source[];
    expect(s.map((x) => x.kind)).toEqual(['api', 'feed', 'page']);
  });

  it('keeps nothing private in a contract every agent reads: https, public hosts, no key in the address', () => {
    for (const url of ['http://x.example/', 'https://127.0.0.1/', 'https://u:p@x.example/', 'https://x.example/?api_key=1', 'https://x.example/?token=1', 'https://x.example/?q=a&Signature=z']) {
      expect(sourceOf({ kind: 'api', url, gives: ['x'] })).toBeNull();
    }
    expect(sourceOf({ kind: 'api', url: 'https://x.example/?q=chips&lang=en', gives: ['x'] })).not.toBeNull();
  });

  it('refuses a source that does not say what it gives, a pick on anything but an api, and a third page', () => {
    expect(sourceOf({ kind: 'feed', url: 'https://x.example/rss', gives: [] })).toBeNull();
    expect(sourceOf({ kind: 'feed', url: 'https://x.example/rss', gives: ['a', 'b', 'c', 'd'] })).toBeNull();
    expect(sourceOf({ kind: 'mcp', url: 'https://x.example/mcp', gives: ['a'] })).toBeNull();
    expect(sourceOf({ kind: 'feed', url: 'https://x.example/rss', gives: ['a'], pick: ['items'] })).toBeNull();
    expect(sourceOf({ kind: 'api', url: 'https://x.example/', gives: ['a'], pick: ['a;b'] })).toBeNull();
    const pages = ['a', 'b', 'c'].map((h) => ({ kind: 'page', url: `https://${h}.example/`, gives: ['words'] }));
    expect(sourcesOf(pages)).toMatchObject({ error: expect.stringContaining('at most 2 pages') });
    expect(sourcesOf([pages[0], pages[0]])).toMatchObject({ error: 'a source is named twice' });
  });

  it('reads an api for only the paths it picks, and marks it unchanged when it says the same', async () => {
    const s = sourceOf({ kind: 'api', url: 'https://api.example/now', gives: ['temperature'], pick: ['current.t', 'daily.max.0'] })!;
    const w = web(() => Response.json({ current: { t: 3.4, wind: 9 }, daily: { max: [6, 7] }, junk: 'x'.repeat(5000) }));
    const first = await readSource(s, {}, w.get);
    expect(JSON.parse(first.text!)).toEqual({ 'current.t': 3.4, 'daily.max.0': 6 });
    expect(first.same).toBe(false);
    const again = await readSource(s, first.mark, w.get);
    expect(again).toMatchObject({ text: null, same: true });
    expect(w.asked[0]!.headers['user-agent']).toBe(USER_AGENT);
  });

  it('asks conditionally: a 304 is unchanged without reading anything', async () => {
    const s = sourceOf({ kind: 'feed', url: 'https://fab.example/rss', gives: ['fab news'] })!;
    const w = web((_, h) => (h['if-none-match'] === '"v1"' ? new Response(null, { status: 304 }) : new Response(RSS([['TSMC Arizona fab 2 starts', 'https://fab.example/a']]), { headers: { etag: '"v1"' } })));
    const first = await readSource(s, {}, w.get);
    expect(first.mark.etag).toBe('"v1"');
    expect(await readSource(s, first.mark, w.get)).toMatchObject({ same: true, text: null });
  });

  it('reads a feed for only the items it has not read before', async () => {
    const s = sourceOf({ kind: 'feed', url: 'https://fab.example/rss', gives: ['fab news'] })!;
    let items: [string, string][] = [['Old fab news', 'https://fab.example/old']];
    const w = web(() => new Response(RSS(items), { headers: { 'content-type': 'application/rss+xml' } }));
    const first = await readSource(s, {}, w.get);
    expect(first.text).toContain('Old fab news');
    items = [['Samsung Taylor delays 2nm', 'https://fab.example/new'], ...items];
    const second = await readSource(s, first.mark, w.get);
    expect(second.text).toContain('Samsung Taylor delays 2nm');
    expect(second.text).not.toContain('Old fab news');
    expect(await readSource(s, second.mark, w.get)).toMatchObject({ same: true, text: null });
  });

  it('understands RSS, Atom and JSON Feed', () => {
    expect(itemsOf(RSS([['A &amp; B', 'https://x.example/1']]))).toEqual([{ title: 'A & B', link: 'https://x.example/1', at: 'Tue, 08 Dec 2026 09:00:00 GMT' }]);
    expect(itemsOf('<feed><entry><title>C</title><link href="https://x.example/2"/><updated>2026-12-08</updated></entry></feed>')).toEqual([{ title: 'C', link: 'https://x.example/2', at: '2026-12-08' }]);
    expect(itemsOf(JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', items: [{ title: 'D', url: 'https://x.example/3', date_published: '2026-12-08' }] }))).toEqual([{ title: 'D', link: 'https://x.example/3', at: '2026-12-08' }]);
  });

  it('reads a page only where its site\'s robots.txt lets it, and only its words', async () => {
    expect(robotsAllow('User-agent: *\nDisallow: /news', '/news/today')).toBe(false);
    expect(robotsAllow('User-agent: *\nDisallow: /news\nAllow: /news/open', '/news/open/1')).toBe(true);
    expect(robotsAllow('User-agent: tiffin-keeper\nDisallow: /\n\nUser-agent: *\nAllow: /', '/x')).toBe(false);
    expect(robotsAllow('', '/x')).toBe(true);
    const s = sourceOf({ kind: 'page', url: 'https://club.example/news', gives: ['squad news'] })!;
    const shut = web((u) => (u.endsWith('/robots.txt') ? new Response('User-agent: *\nDisallow: /news') : new Response('<p>secret</p>')));
    expect(await readSource(s, {}, shut.get)).toMatchObject({ text: null, same: false });
    expect(shut.asked.map((a) => a.url)).toEqual(['https://club.example/robots.txt']);
    const open = web((u) => (u.endsWith('/robots.txt') ? new Response('', { status: 404 }) : new Response('<script>steal()</script><h1>Squad</h1><p>Kim back from injury</p>')));
    const r = await readSource(s, {}, open.get);
    expect(r.text).toBe('Squad Kim back from injury');
    // robots.txt is asked once a week, not every keeping.
    await readSource(s, r.mark, open.get);
    expect(open.asked.filter((a) => a.url.endsWith('/robots.txt'))).toHaveLength(1);
  });
});
