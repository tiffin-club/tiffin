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

  it('keeps a news click-through as the article it wraps, and an http article at its https address', () => {
    // Bing News links each headline through apiclick.aspx with the article in `url`; the box opens no http:// page.
    const click = 'http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;aid=&amp;tid=t1&amp;url=http%3a%2f%2fwww.jemin.com%2fnews%2farticleView.html%3fidxno%3d1&amp;c=1&amp;mkt=ko-kr';
    expect(itemsOf(RSS([['HBM4 orders double', click], ['Fab news', 'http://fab.example/1']])).map((i) => i.link)).toEqual(['https://www.jemin.com/news/articleView.html?idxno=1', 'https://fab.example/1']);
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

describe('an mcp source: a public MCP server\'s tool, called the same way each time', () => {
  const FLIGHTS = { kind: 'mcp', url: 'https://mcp.flights.example/mcp', gives: ['flight status'], tool: 'flight_status', args: { flight: 'KE17', date: '2026-12-20' }, pick: ['status', 'gate'] };
  /** A Streamable HTTP MCP server: initialize gives a session, tools/call answers as JSON or as an event stream. */
  const mcp = (results: unknown[], sse = false) => {
    const asked: { method: string; params?: unknown; session?: string }[] = [];
    let n = 0;
    const get = async (_url: string, init?: RequestInit) => {
      const h = (init?.headers ?? {}) as Record<string, string>;
      const m = JSON.parse(String(init?.body)) as { id?: number; method: string; params?: unknown };
      asked.push({ method: m.method, params: m.params, session: h['mcp-session-id'] });
      if (m.method === 'initialize') return Response.json({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'f', version: '1' } } }, { headers: { 'mcp-session-id': 'sess-1' } });
      if (m.method === 'notifications/initialized') return new Response(null, { status: 202 });
      const result = results[Math.min(n++, results.length - 1)];
      const msg = JSON.stringify({ jsonrpc: '2.0', id: m.id, result });
      return sse ? new Response(`event: message\ndata: ${msg}\n\n`, { headers: { 'content-type': 'text/event-stream' } }) : new Response(msg, { headers: { 'content-type': 'application/json' } });
    };
    return { asked, get };
  };

  it('says which tool it calls and with what; nothing private in its arguments, and a pick only into what it answers', () => {
    expect(sourceOf(FLIGHTS)).toEqual(FLIGHTS);
    expect(sourceOf({ ...FLIGHTS, tool: undefined })).toBeNull();
    expect(sourceOf({ ...FLIGHTS, tool: 'rm -rf' })).toBeNull();
    expect(sourceOf({ ...FLIGHTS, args: { api_key: 'x' } })).toBeNull();
    expect(sourceOf({ ...FLIGHTS, args: { nested: { token: 'x' } } })).toBeNull();
    expect(sourceOf({ ...FLIGHTS, args: ['KE17'] })).toBeNull();
    expect(sourceOf({ ...FLIGHTS, args: { q: 'x'.repeat(1001) } })).toBeNull();
    expect(sourceOf({ kind: 'feed', url: 'https://x.example/rss', gives: ['a'], tool: 'x' })).toBeNull();
    const s = sourcesOf([{ kind: 'page', url: 'https://a.example/', gives: ['w'] }, FLIGHTS, { kind: 'feed', url: 'https://a.example/rss', gives: ['n'] }, { kind: 'api', url: 'https://a.example/j', gives: ['j'] }]) as Source[];
    expect(s.map((x) => x.kind)).toEqual(['api', 'feed', 'mcp', 'page']);
  });

  it('opens a session, calls its tool, reads only what it picks, and is unchanged when it says the same', async () => {
    const answer = { structuredContent: { status: 'on time', gate: '12', crew: ['x'] }, content: [{ type: 'text', text: 'on time' }] };
    const w = mcp([answer, answer]);
    const first = await readSource(FLIGHTS as Source, {}, w.get);
    expect(first.text).toBe('{"status":"on time","gate":"12"}');
    expect(w.asked.map((a) => a.method)).toEqual(['initialize', 'notifications/initialized', 'tools/call']);
    expect(w.asked[2]).toMatchObject({ session: 'sess-1', params: { name: 'flight_status', arguments: { flight: 'KE17', date: '2026-12-20' } } });
    const again = await readSource(FLIGHTS as Source, first.mark, w.get);
    expect(again).toMatchObject({ text: null, same: true });
  });

  it('reads an answer sent as an event stream, or as text, and nothing from a tool that failed', async () => {
    const { pick: _, ...plainTool } = FLIGHTS;
    const sse = mcp([{ content: [{ type: 'text', text: 'KE17 delayed 40 minutes' }] }], true);
    expect((await readSource(plainTool as Source, {}, sse.get)).text).toBe('KE17 delayed 40 minutes');
    const failed = mcp([{ isError: true, content: [{ type: 'text', text: 'unknown flight' }] }]);
    expect(await readSource(FLIGHTS as Source, {}, failed.get)).toMatchObject({ text: null, same: false });
  });
});

describe('a source that answers with a redirect', () => {
  it('is not followed: the read fails, its body is let go, and only the address given was asked', async () => {
    const asked: string[] = [], inits: RequestInit[] = [];
    let cancelled = false;
    const get = async (url: string, init?: RequestInit): Promise<Response> => {
      asked.push(url); inits.push(init ?? {});
      const body = new ReadableStream({ cancel() { cancelled = true; } });
      return new Response(body, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data' } });
    };
    const s = sourceOf({ kind: 'api', url: 'https://api.example/now', gives: ['t'], pick: ['t'] })!;
    const r = await readSource(s, {}, get);
    expect(r.text).toBeNull();
    expect(r.same).toBe(false);
    expect(asked).toEqual(['https://api.example/now']);
    expect(inits[0]!.redirect).toBe('manual');
    expect(cancelled).toBe(true);
  });

  it('an MCP source asks with redirects held too', async () => {
    const inits: RequestInit[] = [];
    const get = async (_: string, init?: RequestInit): Promise<Response> => { inits.push(init ?? {}); return new Response(null, { status: 307, headers: { location: 'http://localhost/' } }); };
    const s = sourceOf({ kind: 'mcp', url: 'https://mcp.flights.example/mcp', gives: ['flight status'], tool: 'flight_status', args: { flight: 'KE17', date: '2026-12-20' }, pick: ['status', 'gate'] } as never)!;
    expect((await readSource(s, {}, get)).text).toBeNull();
    expect(inits.length).toBeGreaterThan(0);
    expect(inits.every((i) => i.redirect === 'manual')).toBe(true);
  });
});
