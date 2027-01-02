import { parseHTML } from 'linkedom';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { challengeOf } from '../src/account/google.js';
import { connector } from '../src/connector/routes.js';
import { handle } from '../src/worker.js';
import { ASSETS } from './assets.js';
import { d1 } from './d1.js';
import { floorPage, SAID } from './floor.js';

/*
 * A private page opened in the chat that made it (owner 12-18): the AI app shows a card in its message, the card asks
 * tiffin for the page with the person's own connection, and tiffin hands it over only to the person who made it.
 * No address, key or ticket in the message opens it; the page's html is never in a result the chat keeps.
 *
 * One card by two doors: ChatGPT's (text/html+skybridge, window.openai) and the MCP Apps view Claude renders
 * (text/html;profile=mcp-app, ui/initialize + ui/notifications/tool-result + tools/call over postMessage). How it feels in a
 * real browser is tests/card.e2e.mjs.
 */
const ORIGIN = 'https://staging.tiffin.club';
const BACK = 'https://chatgpt.com/connector_platform_oauth_redirect';
const VERIFIER = 'v'.repeat(64);
const rpc = (method: string, params?: unknown, id = 1) => ({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) });

function world() {
  const { db, raw } = d1();
  const kept = new Map<string, unknown>();
  const r2 = { put: async (k: string, v: unknown) => { kept.set(k, v); return {}; }, get: async (k: string) => (kept.has(k) ? { text: async () => String(kept.get(k)), body: new Blob([kept.get(k) as string]).stream() } : null) } as unknown as R2Bucket;
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const ask = async (req: Request): Promise<Response> => (await account(req, env as never)) ?? (await connector(req, env, async () => new Response('no', { status: 404 })))!;
  const app = (path: string, init: { form?: Record<string, string>; json?: unknown; token?: string } = {}): Promise<Response> => ask(new Request(ORIGIN + path, {
    method: 'POST',
    headers: { ...(init.token ? { authorization: 'Bearer ' + init.token } : {}), ...(init.json ? { 'content-type': 'application/json' } : {}) },
    body: init.form ? new URLSearchParams(init.form) : JSON.stringify(init.json ?? {}),
  }));
  /** A person who signs in to tiffin once and connects ChatGPT: their connection's token. */
  const connected = async (): Promise<string> => {
    const jar = new Map<string, string>();
    const browser = async (path: string, init: { method?: string; json?: unknown; form?: Record<string, string> | string[][] } = {}): Promise<Response> => {
      const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
      if (init.json !== undefined) headers.set('x-tiffin', '1');
      const body = init.form ? new URLSearchParams(init.form) : init.json !== undefined ? JSON.stringify(init.json) : undefined;
      const r = await handle(new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, body, redirect: 'manual' }), { ...env, ASSETS } as never);
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
      return r;
    };
    const reg = await (await app('/oauth/register', { json: { redirect_uris: [BACK], client_name: 'ChatGPT' } })).json() as { client_id: string };
    const q = new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: BACK, code_challenge: await challengeOf(VERIFIER), code_challenge_method: 'S256' });
    await browser('/api/me');
    await browser('/auth/test', { method: 'POST', json: {} });
    await browser('/api/age', { method: 'POST', json: { year: 1990 } });
    await browser('/api/join', { method: 'POST', json: {} });
    const page = await (await browser('/oauth/authorize?' + q)).text(), csrf = page.match(/name="csrf" value="([^"]+)"/)![1]!;
    // A browser sends the ticked boxes, all of them as the page stands (A2).
    const ticked = [...page.matchAll(/name="scope" value="([^"]+)" checked/g)].map((m) => ['scope', m[1]!]);
    const code = new URL((await browser('/oauth/authorize', { method: 'POST', form: [['csrf', csrf], ['decision', 'allow'], ...ticked] })).headers.get('location')!).searchParams.get('code')!;
    return ((await (await app('/oauth/token', { form: { grant_type: 'authorization_code', code, client_id: reg.client_id, redirect_uri: BACK, code_verifier: VERIFIER } })).json()) as { access_token: string }).access_token;
  };
  type Answer = { result?: Record<string, unknown> & { content?: { text: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> }; error?: unknown };
  const call = async (token: string, method: string, params?: unknown): Promise<Answer> => (await app('/mcp', { json: rpc(method, params), token })).json() as Promise<Answer>;
  return { connected, call, app, raw, kept };
}

describe('a private page, opened in the chat that made it', () => {
  it('says it has a card, and serves it as the chat asks', async () => {
    const w = world(); const me = await w.connected();
    const init = await w.call(me, 'initialize', { protocolVersion: '2025-06-18' });
    expect(init.result!.capabilities).toMatchObject({ tools: {}, resources: {} });
    const listed = (await w.call(me, 'resources/list')).result!.resources as { uri: string; mimeType: string }[];
    // The page's two, the Lounge row's two, and the addresses they had before, still read.
    expect(listed).toHaveLength(73);
    // Each view is one script put together of shared pieces (view.ts): no piece says a name that another has said.
    for (const r of listed) {
      const js = /<script>([\s\S]*)<\/script>/.exec((((await w.call(me, 'resources/read', { uri: r.uri })).result!.contents) as { text: string }[])[0]!.text)![1]!;
      const names = [...js.matchAll(/^  function (\w+)\(/gm)].map((m) => m[1]!).concat([...js.matchAll(/^  var (.*);/gm)].flatMap((m) => [...m[1]!.matchAll(/(?:^|, )(\w+) = /g)].map((v) => v[1]!)));
      expect(names.length).toBeGreaterThan(60); expect(names.filter((n, i) => names.indexOf(n) !== i), r.uri).toEqual([]);
    }
    // ChatGPT's skybridge card.
    const uri = listed.find((r) => r.mimeType === 'text/html+skybridge')!.uri;
    expect(uri).toMatch(/^ui:\/\/tiffin\/page-v\d+\.html$/);
    const read = (await w.call(me, 'resources/read', { uri })).result!.contents as { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> }[];
    expect(read[0]).toMatchObject({ uri, mimeType: 'text/html+skybridge' });
    expect(read[0]!.text).toContain("tool('open_page'");
    // The card runs the page in a frame of its own, with no origin, as the app does.
    expect(read[0]!.text).toContain('sandbox');
    expect(read[0]!.text).not.toContain('allow-same-origin');
    const csp = read[0]!._meta['openai/widgetCSP'] as { connect_domains: string[]; resource_domains: string[] };
    // A page in it reads its own files, so tiffin is where it may ask.
    expect(csp.connect_domains).toEqual([ORIGIN]);
    expect(csp.resource_domains).toContain(ORIGIN);
    expect((await w.call(me, 'resources/read', { uri: 'ui://tiffin/other.html' })).error).toBeTruthy();

    // The MCP Apps view Claude (and other MCP Apps hosts) renders: the MIME type and handshake the spec requires.
    const app = listed.find((r) => r.mimeType === 'text/html;profile=mcp-app')!;
    expect(app).toBeTruthy();
    expect(app.uri).toMatch(/^ui:\/\/tiffin\/.+\.html$/);
    const readApp = (await w.call(me, 'resources/read', { uri: app.uri })).result!.contents as { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> }[];
    expect(readApp[0]).toMatchObject({ uri: app.uri, mimeType: 'text/html;profile=mcp-app' });
    expect(readApp[0]!.text).toContain('ui/initialize');
    expect(readApp[0]!.text).toContain('ui/notifications/initialized');
    expect(readApp[0]!.text).toContain('ui/notifications/tool-result');
    expect(readApp[0]!.text).toContain('ui/notifications/size-changed');
    expect(readApp[0]!.text).toContain('sandbox');
    expect(readApp[0]!.text).not.toContain('allow-same-origin');
    const appCsp = readApp[0]!._meta.ui as { csp: { connectDomains: string[]; resourceDomains: string[] } };
    expect(appCsp.csp.connectDomains).toEqual([ORIGIN]);
    expect(appCsp.csp.resourceDomains).toContain(ORIGIN);

    const tools = (await w.call(me, 'tools/list')).result!.tools as { name: string; _meta?: Record<string, unknown> }[];
    const publish = tools.find((t) => t.name === 'publish_page')!;
    // ChatGPT reads openai/outputTemplate (skybridge); MCP Apps hosts read ui.resourceUri (the mcp-app view).
    expect(publish._meta).toMatchObject({ 'openai/outputTemplate': uri, ui: { resourceUri: app.uri } });
    // The card's own way in is not the model's: the model never reads a page's html into the chat.
    const open = tools.find((t) => t.name === 'open_page')!;
    expect(open._meta).toMatchObject({ 'openai/visibility': 'private', 'openai/widgetAccessible': true, ui: { visibility: ['app'] } });
  });

  it('hands the page to the person who made it, and to nobody else', async () => {
    const w = world(); const me = await w.connected(); const other = await w.connected();
    const made = await w.call(me, 'tools/call', { name: 'publish_page', arguments: { ...SAID, subject: 'Marble draw', title: 'Marble Grand Prix', html: floorPage('Marble'), data: { names: ['A', 'B'] } } });
    expect(made.result!.isError).toBeFalsy();
    const card = made.result!.structuredContent as { page: string; title: string };
    expect(card).toMatchObject({ page: expect.stringMatching(/^pg_/), title: 'Marble Grand Prix', kept: true });
    // Nothing the chat keeps from publishing holds the page itself, or a key to it.
    const kept = JSON.stringify(made.result);
    expect(kept).not.toContain('<html');
    expect(kept).not.toMatch(/[?&]k=/);

    const mine = await w.call(me, 'tools/call', { name: 'open_page', arguments: { page: card.page } });
    expect(mine.result!.isError).toBeFalsy();
    const page = mine.result!.structuredContent as { title: string; html: string; mine: unknown };
    expect(page.title).toBe('Marble Grand Prix');
    expect(page.mine).toEqual({});
    // Played as /play plays it: its data from the first frame, its files from its own place, the bridge, and the play floor.
    // The app's frame refuses a <base>: its files are named in full (src/play/away.ts).
    expect(page.html).toContain(`<script data-at="${ORIGIN}/play/${card.page}/">`);
    expect(page.html).not.toContain('<base href');
    expect(page.html).toContain('window.__INITIAL_DATA__={"names":["A","B"]');
    expect(page.html).toMatch(/<meta http-equiv="Content-Security-Policy" content="[^"]*default-src 'none'[^"]*connect-src blob: data:/);
    expect(page.html).toContain('tiffinOnStage');

    // A page with files of its own asks for them under their stamp, which the card's play floor lets through.
    const tune = await w.call(me, 'tools/call', { name: 'publish_page', arguments: { ...SAID, subject: 'Marble draw', title: 'Marble tune', html: floorPage('Tune'), assets: [{ name: 'tune.mp3', base64: 'SUQz' }] } });
    const { page: tuned } = tune.result!.structuredContent as { page: string };
    const played = (await w.call(me, 'tools/call', { name: 'open_page', arguments: { page: tuned } })).result!.structuredContent as { html: string };
    expect(played.html).toMatch(new RegExp(`<script data-at="${ORIGIN}/play/${tuned}/~v[0-9a-f]{10}/">`));
    expect(played.html).toMatch(new RegExp(`media-src data: blob: ${ORIGIN}/play/${tuned}/[;"]`));

    // Someone else's connection, or a page that does not exist, gets the same nothing.
    const theirs = await w.call(other, 'tools/call', { name: 'open_page', arguments: { page: card.page } });
    const none = await w.call(other, 'tools/call', { name: 'open_page', arguments: { page: 'pg_000000000000' } });
    expect(theirs.result!.isError).toBe(true);
    expect(theirs.result!.structuredContent).toBeUndefined();
    expect(JSON.stringify(theirs)).not.toContain('Marble');
    expect(theirs.result!.content).toEqual(none.result!.content);
    // And no connection at all is turned away before anything is read.
    expect((await w.app('/mcp', { json: rpc('tools/call', { name: 'open_page', arguments: { page: card.page } }) })).status).toBe(401);
  });

  it('shows its maker a change while it waits for its look, once, and nothing where nothing changed', async () => {
    const w = world(), me = await w.connected(), NEXT = 'ab'.repeat(10);
    const made = await w.call(me, 'tools/call', { name: 'publish_page', arguments: { ...SAID, subject: 'Marble draw', title: 'Marble Grand Prix', html: floorPage('Day') } });
    const page = (made.result!.structuredContent as { page: string }).page;
    const open = async (have?: string) => { const { foot: _, ...of } = (await w.call(me, 'tools/call', { name: 'open_page', arguments: { page, ...(have ? { have } : {}) } })).result!.structuredContent!; return of as { html?: string; stamp: string; version?: number; said?: string; same?: string }; };
    const day = await open();
    expect([day.version, await open(day.stamp)]).toEqual([1, { same: day.stamp }]);
    // A change kept apart until its look passes (src/page/next.ts): its maker plays it from the first.
    const night = String(w.kept.get(`pages/${page}/index.html`)).replace('Day', 'Night');
    w.kept.set(`next/${page}/${NEXT}/index.html`, night);
    w.kept.set(`next/${page}/${NEXT}/change.json`, JSON.stringify({ title: 'Marble Grand Prix', message: 'It is night' }));
    w.raw.prepare("INSERT INTO page_checks (page_id, state, next, next_at, at) VALUES (?, 'waiting', ?, 0, 0) ON CONFLICT (page_id) DO UPDATE SET state = 'waiting', next = excluded.next").run(page, NEXT);
    const waits = await open(day.stamp);
    expect([waits.html!.includes('Night'), waits.said, waits.version]).toEqual([true, 'It is night', undefined]);
    // It takes the page's place: what they are playing goes on, and is not loaded again.
    w.kept.set(`pages/${page}/index.html`, night);
    w.raw.prepare('UPDATE page_checks SET next = NULL WHERE page_id = ?').run(page);
    w.raw.prepare('UPDATE pages SET updated_at = updated_at + 5 WHERE id = ?').run(page);
    const landed = await open(waits.stamp);
    expect([Object.keys(landed), await open(landed.same)]).toEqual([['same'], { same: landed.same }]);
    // One whose look failed is the maker's to fix, and the page as it was plays.
    w.raw.prepare("UPDATE page_checks SET state = 'failed', next = ? WHERE page_id = ?").run(NEXT, page);
    w.kept.set(`pages/${page}/index.html`, night.replace('Night', 'Day'));
    expect((await open()).html).toContain('Day');
  });

  it('keeps what the person did on the page, for them alone', async () => {
    const w = world(); const me = await w.connected(); const other = await w.connected();
    const made = await w.call(me, 'tools/call', { name: 'publish_page', arguments: { ...SAID, subject: 'Marble draw', title: 'Marble Grand Prix', html: floorPage('Marble') } });
    const page = (made.result!.structuredContent as { page: string }).page;
    const kept = await w.call(me, 'tools/call', { name: 'page_action', arguments: { page, set: { winner: 'B' } } });
    expect(kept.result!.structuredContent).toEqual({ mine: { winner: 'B' } });
    expect(((await w.call(me, 'tools/call', { name: 'open_page', arguments: { page } })).result!.structuredContent as { mine: unknown }).mine).toEqual({ winner: 'B' });
    expect((await w.call(other, 'tools/call', { name: 'page_action', arguments: { page, set: { winner: 'C' } } })).result!.isError).toBe(true);
  });
});

/**
 * The card run in a stand-in host: window.parent.postMessage is the host, and the page inside the card's frame is another
 * window. Holds the handshake Claude requires (ui/initialize -> initialized -> tool-result) and the calls the card makes
 * with the host's tools/call: open_page when publish_page answered, page_action when the page asks.
 */
function mountView(html: string) {
  type Said = { jsonrpc?: string; id?: number; method?: string; params?: any; result?: unknown; error?: unknown };
  const posted: Said[] = [], framePosted: any[] = [], listeners: ((e: { data: any; source?: unknown }) => void)[] = [], timers: (() => void)[] = [];
  const { document } = parseHTML(html) as any, root = document.documentElement;
  // What a frame of the card hears. Nothing is laid out here, so nothing has a size.
  const made = document.createElement.bind(document), wins = new Map<any, unknown>();
  document.createElement = (t: string) => { const n = made(t); if (t === 'iframe') { wins.set(n, { postMessage: (m: unknown) => framePosted.push(m) }); Object.defineProperty(n, 'contentWindow', { get: () => wins.get(n) }); } n.focus = () => undefined; return n; };
  for (const n of document.querySelectorAll('*')) n.focus = () => undefined;
  Object.defineProperty(root, 'offsetHeight', { get: () => 0 }); Object.defineProperty(document.getElementById('under'), 'offsetHeight', { get: () => 90 }); const top = document.getElementById('top'); if (top) Object.defineProperty(top, 'offsetHeight', { get: () => (top.hidden ? 0 : 60) });
  const window: any = { parent: { postMessage: (m: Said) => posted.push(m) }, tiffinGlass: () => ({ picture: () => undefined, over: () => undefined, draw: () => undefined }) };
  const script = [...document.querySelectorAll('script')].at(-1).textContent;
  new Function('window', 'document', 'tiffinGlass', 'matchMedia', 'addEventListener', 'innerWidth', 'innerHeight', 'BroadcastChannel', 'setInterval', 'clearInterval', script)(
    window, document, window.tiffinGlass, () => ({ matches: false, addEventListener: () => undefined }), (t: string, fn: any) => { if (t === 'message') listeners.push(fn); }, 390, 500, undefined, (fn: () => void) => { timers.push(fn); return timers.length; }, (n: number) => { delete timers[n - 1]; });
  const byId: Record<string, any> = Object.fromEntries(['top', 'go', 'stage', 'enter', 'shut'].map((k) => [k, document.getElementById(k)]));
  const host = (data: unknown, source: unknown = window.parent) => { for (const l of listeners) l({ data, source }); };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const frame = () => [...byId.stage.querySelectorAll('iframe')].at(-1);
  /** The host's answer to the last the card asked by this tool. */
  const answers = async (tool: string, structuredContent: unknown): Promise<any> => { const m = posted.filter((p) => p.method === 'tools/call' && p.params.name === tool).at(-1)!; host({ jsonrpc: '2.0', id: m.id, result: { content: [], structuredContent } }); await tick(); return m.params.arguments; };
  const starts = async (hostContext: unknown): Promise<void> => { host({ jsonrpc: '2.0', id: posted.find((m) => m.method === 'ui/initialize')!.id, result: { protocolVersion: '2026-01-26', hostInfo: { name: 'claude-ios' }, hostCapabilities: {}, hostContext } }); await tick(); };
  return { posted, framePosted, frame, byId, root, host, tick, answers, starts, beat: () => timers.forEach((f) => f()), asks: (tool: string) => posted.filter((m) => m.method === 'tools/call' && m.params.name === tool).length };
}
const loaded = (f: any) => f.dispatchEvent(new (parseHTML('') as any).Event('load'));
const published = (page: string) => ({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { content: [{ type: 'text', text: 'It is in their Mine' }], structuredContent: { page, title: 'Marble Grand Prix' } } });
const OPENED = { title: 'Marble Grand Prix', url: `${ORIGIN}/?p=pg_1`, html: '<!doctype html><p>Marble</p>', data: { n: 1 }, mine: {}, stamp: 'a1.100', version: 1 };

describe('the card as Claude renders it', () => {
  const card = async (): Promise<string> => { const w = world(), me = await w.connected(); return ((await w.call(me, 'resources/read', { uri: 'ui://tiffin/page-app-v4.html' })).result!.contents as { text: string }[])[0]!.text; };

  it('does the handshake and opens the page publish_page made, through the host', async () => {
    const v = mountView(await card());
    // 1. ui/initialize, with the display modes it supports.
    expect(v.posted[0]).toMatchObject({ jsonrpc: '2.0', id: 1, method: 'ui/initialize', params: { protocolVersion: '2026-01-26', appInfo: { name: 'tiffin page' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } } });
    await v.starts({ displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], containerDimensions: { maxWidth: 390, maxHeight: 600 } });
    // 2. initialized; no room is taken in the message until there is a page to show.
    expect(v.posted[1]).toEqual({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
    expect(v.posted[2]).toMatchObject({ method: 'ui/notifications/size-changed', params: { width: 390, height: 1 } });
    // 3. The host hands the card publish_page's result; the card asks for the page with the person's own tools/call.
    v.host(published('pg_1')); await v.tick();
    expect(v.posted[3]).toMatchObject({ method: 'ui/notifications/size-changed', params: { width: 390, height: 540 } });
    expect(v.posted[4]).toMatchObject({ jsonrpc: '2.0', method: 'tools/call', params: { name: 'open_page', arguments: { page: 'pg_1' } } });
    await v.answers('open_page', OPENED);
    expect(v.frame().srcdoc).toBe('<!doctype html><p>Marble</p>');
    expect(v.frame().getAttribute('sandbox')).toBe('allow-scripts allow-pointer-lock');
    loaded(v.frame());
    // It plays, and the chat keeps its drags until the person presses it.
    expect([v.frame().className, v.framePosted]).toEqual(['on', [{ tiffin: 'still', on: false }, { tiffin: 'stage', on: true }]]);
    // 4. The page in its frame asks for its data, and the card answers as the app does.
    v.host({ tiffin: 'ask', n: 7, op: 'load' }, v.frame().contentWindow);
    expect(v.framePosted).toContainEqual({ tiffin: 'answer', n: 7, ok: true, body: { data: { n: 1 }, mine: {} } });
    // 5. What the person did on the page goes through page_action, the card's own tool.
    v.host({ tiffin: 'ask', n: 8, op: 'action', body: { set: { winner: 'B' } } }, v.frame().contentWindow);
    expect(await v.answers('page_action', { mine: { winner: 'B' } })).toEqual({ page: 'pg_1', set: { winner: 'B' } });
    expect(v.framePosted).toContainEqual({ tiffin: 'answer', n: 8, ok: true, body: { mine: { winner: 'B' } } });
    // An app the person did not let change pages is refused that: it is kept while the page plays.
    v.host({ tiffin: 'ask', n: 9, op: 'action', body: { set: { lap: 2 } } }, v.frame().contentWindow);
    v.host({ jsonrpc: '2.0', id: v.posted.at(-1)!.id, result: { isError: true, content: [] } }); await v.tick();
    expect(v.framePosted).toContainEqual({ tiffin: 'answer', n: 9, ok: true, body: { mine: { winner: 'B', lap: 2 } } });
    // Words from anywhere but the host are not the host's.
    const before = v.posted.length;
    v.host({ jsonrpc: '2.0', id: 98, method: 'ping' }, {});
    expect(v.posted).toHaveLength(before);
    v.host({ jsonrpc: '2.0', id: 99, method: 'ui/resource-teardown', params: { reason: 'closed' } });
    expect(v.posted).toContainEqual({ jsonrpc: '2.0', id: 99, result: {} });
  });

  it('has the way to tiffin on its first line, before anything is played and before the work has come', async () => {
    const v = mountView(await card()), went = () => v.posted.filter((m) => m.method === 'ui/open-link').map((m) => m.params.url);
    await v.starts({ displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] });
    expect(v.byId.top.hidden).toBe(true);
    v.host(published('pg_1')); await v.tick();
    // Above the work, never over it: an app may fold a long message, and what is a page's own stands at its top.
    expect([v.byId.top.hidden, v.byId.top.contains(v.byId.go), v.byId.go.hidden, v.byId.go.getAttribute('aria-label')]).toEqual([false, true, false, 'Open in tiffin']);
    expect(v.byId.top.querySelector('.name').textContent).toBe('Marble Grand Prix');
    v.byId.go.onclick(); expect(went()).toEqual([`${ORIGIN}/?p=pg_1`]);
    await v.answers('open_page', OPENED); loaded(v.frame());
    v.byId.go.onclick(); expect(went()).toEqual([`${ORIGIN}/?p=pg_1`, OPENED.url]);
    // One press, and no room beside the chat asked for on the way.
    expect(v.posted.some((m) => m.method === 'ui/request-display-mode')).toBe(false);
    // In their hands the work has the whole height, and the same button stands on it.
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'fullscreen' } });
    expect(v.byId.stage.contains(v.byId.go)).toBe(true);
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'inline' } });
    expect(v.byId.top.contains(v.byId.go)).toBe(true);
  });

  it('has no way to a page that did not come', async () => {
    const v = mountView(await card()); await v.starts({ displayMode: 'inline' });
    v.host(published('pg_1')); await v.tick(); await v.answers('open_page', null);
    expect([v.byId.shut.hidden, v.byId.top.hidden]).toEqual([false, true]);
  });

  it('gives the page into the person\'s hands, tells the agent what they watch, and brings a change up in the same place', async () => {
    const v = mountView(await card()), told = () => v.posted.filter((m) => m.method === 'ui/update-model-context').at(-1)?.params.content[0].text as string;
    await v.starts({ displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] });
    v.host(published('pg_1')); await v.tick(); await v.answers('open_page', OPENED); loaded(v.frame());
    v.beat(); expect(v.asks('open_page')).toBe(1);
    v.byId.enter.onclick();
    expect(v.posted.find((m) => m.method === 'ui/request-display-mode')!.params).toEqual({ mode: 'fullscreen' });
    expect(v.framePosted.at(-1)).toEqual({ tiffin: 'inside', on: true });
    expect(told()).toMatch(/^The person is watching pg_1@1, a page of their own\..*update_page changes it.*publish_page with made_from pg_1@1 /);
    expect(told()).not.toContain('Marble');
    // Asked again by what it shows; nothing changed, so nothing is loaded.
    v.beat(); expect(await v.answers('open_page', { same: 'a1.100' })).toEqual({ page: 'pg_1', have: 'a1.100' });
    const first = v.frame();
    v.beat(); await v.answers('open_page', { ...OPENED, html: '<p>night</p>', stamp: 'b2.200', version: 2, said: 'It is night' });
    // The page before stands until the new one is there.
    expect([v.frame() === first, v.frame().srcdoc, v.byId.stage.contains(first)]).toEqual([false, '<p>night</p>', true]);
    loaded(v.frame());
    expect(v.framePosted.slice(-2)).toEqual([{ tiffin: 'stage', on: true }, { tiffin: 'inside', on: true }]);
    expect(told()).toContain('pg_1@2');
    await new Promise((r) => setTimeout(r, 340));
    expect(v.byId.stage.contains(first)).toBe(false);
    // Back in the message, nothing is asked any more.
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'fullscreen' } });
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'inline' } });
    expect([v.framePosted.filter((m) => m.tiffin === 'inside').at(-1), told()]).toEqual([{ tiffin: 'inside', on: false }, 'The person has stopped watching pg_1@2.']);
    const asked = v.asks('open_page'); v.beat(); expect(v.asks('open_page')).toBe(asked);
  });

  it('fills a fixed host height, takes no room when publishing failed, and waits for the handshake', async () => {
    const text = await card(), fixed = mountView(text);
    await fixed.starts({ displayMode: 'inline', containerDimensions: { width: 390, height: 500 } });
    expect(fixed.root.getAttribute('data-fill')).toBe('');
    expect(fixed.posted.some((m) => m.method === 'ui/notifications/size-changed')).toBe(false);

    const failed = mountView(text);
    await failed.starts({});
    failed.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { isError: true, content: [{ type: 'text', text: 'Give the page a title.' }] } });
    await failed.tick();
    expect([failed.asks('open_page'), failed.posted.filter((m) => m.method === 'ui/notifications/size-changed').map((m) => m.params.height)]).toEqual([0, [1]]);

    // A host that hands the result before the initialize answer is still served once the handshake is done.
    const early = mountView(text);
    early.host(published('pg_2')); await early.tick();
    expect(early.asks('open_page')).toBe(0);
    await early.starts({});
    // Another person's connection opens nothing, and the card says whose it is.
    early.host({ jsonrpc: '2.0', id: early.posted.find((m) => m.method === 'tools/call')!.id, result: { isError: true, content: [] } }); await early.tick();
    expect([early.asks('open_page'), early.byId.shut.hidden, early.byId.enter.hidden]).toEqual([1, false, true]);
  });
});
