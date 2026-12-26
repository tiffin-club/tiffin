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
 * Two cards: ChatGPT's skybridge card (text/html+skybridge, window.openai) and the MCP Apps view Claude renders
 * (text/html;profile=mcp-app, ui/initialize + ui/notifications/tool-result + tools/call over postMessage).
 */
const ORIGIN = 'https://staging.tiffin.club';
const BACK = 'https://chatgpt.com/connector_platform_oauth_redirect';
const VERIFIER = 'v'.repeat(64);
const rpc = (method: string, params?: unknown, id = 1) => ({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) });

function world() {
  const { db } = d1();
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
  return { connected, call, app };
}

describe('a private page, opened in the chat that made it', () => {
  it('says it has a card, and serves it as the chat asks', async () => {
    const w = world(); const me = await w.connected();
    const init = await w.call(me, 'initialize', { protocolVersion: '2025-06-18' });
    expect(init.result!.capabilities).toMatchObject({ tools: {}, resources: {} });
    const listed = (await w.call(me, 'resources/list')).result!.resources as { uri: string; mimeType: string }[];
    // The page's two, the Lounge picker's two, and the picker's address of before (lounge-find.test.ts).
    expect(listed).toHaveLength(5);
    // ChatGPT's skybridge card.
    const uri = listed.find((r) => r.mimeType === 'text/html+skybridge')!.uri;
    expect(uri).toMatch(/^ui:\/\/tiffin\/page-v\d+\.html$/);
    const read = (await w.call(me, 'resources/read', { uri })).result!.contents as { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> }[];
    expect(read[0]).toMatchObject({ uri, mimeType: 'text/html+skybridge' });
    expect(read[0]!.text).toContain("callTool('open_page'");
    // The card runs the page in a frame of its own, with no origin, as the app does.
    expect(read[0]!.text).toContain('sandbox');
    expect(read[0]!.text).not.toContain('allow-same-origin');
    const csp = read[0]!._meta['openai/widgetCSP'] as { connect_domains: string[]; resource_domains: string[] };
    expect(csp.connect_domains).toEqual([]);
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
    expect(readApp[0]!.text).not.toContain('window.openai');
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
 * The MCP Apps view run in a stand-in host: window.parent.postMessage is the host, and the page inside the view's
 * frame is another window. Holds the handshake Claude requires (ui/initialize -> initialized -> tool-result) and the
 * calls the view makes with the host's tools/call: open_page when publish_page answered, page_action when the page
 * asks.
 */
function mountView(html: string) {
  const script = html.match(/<script>([\s\S]*)<\/script>/)![1]!;
  const posted: { jsonrpc?: string; id?: number; method?: string; params?: any; result?: unknown; error?: unknown }[] = [];
  const framePosted: any[] = [];
  const listeners: ((e: { data: any; source?: unknown }) => void)[] = [];
  const attrs: Record<string, string> = {};
  let load: (() => void) | null = null;
  const frame: any = { hidden: false, className: '', srcdoc: '', contentWindow: { postMessage: (m: unknown) => framePosted.push(m) }, addEventListener: (t: string, fn: () => void) => { if (t === 'load') load = fn; } };
  const shut = { hidden: true };
  const document = {
    getElementById: (id: string) => (id === 'f' ? frame : shut),
    documentElement: { style: {}, setAttribute: (k: string, v: string) => { attrs[k] = v; }, getAttribute: (k: string) => attrs[k], clientWidth: 390 },
  };
  const window = { parent: { postMessage: (m: (typeof posted)[number]) => posted.push(m) }, innerWidth: 390, innerHeight: 844, addEventListener: (t: string, fn: any) => { if (t === 'message') listeners.push(fn); } };
  new Function('window', 'document', script)(window, document);
  const host = (data: unknown, source: unknown = {}) => { for (const l of listeners) l({ data, source }); };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  return { posted, framePosted, frame, shut, attrs, host, tick, load: () => load?.() };
}

describe('the MCP Apps view Claude renders', () => {
  it('does the handshake and opens the page publish_page made, through the host', async () => {
    const w = world(); const me = await w.connected();
    const readApp = (await w.call(me, 'resources/read', { uri: 'ui://tiffin/page-app-v1.html' })).result!.contents as { text: string }[];
    const v = mountView(readApp[0]!.text);
    // 1. ui/initialize, with the display modes it supports.
    expect(v.posted[0]).toMatchObject({ jsonrpc: '2.0', id: 1, method: 'ui/initialize', params: { protocolVersion: '2026-01-26', appInfo: { name: 'tiffin page' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } } });
    v.host({ jsonrpc: '2.0', id: 1, result: { protocolVersion: '2026-01-26', hostInfo: { name: 'claude-ios' }, hostCapabilities: {}, hostContext: { displayMode: 'inline', containerDimensions: { maxWidth: 390, maxHeight: 700 } } } });
    await v.tick();
    // 2. initialized, then its height (620, within the host's 700).
    expect(v.posted[1]).toEqual({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
    expect(v.posted[2]).toMatchObject({ jsonrpc: '2.0', method: 'ui/notifications/size-changed', params: { width: 390, height: 620 } });
    expect(v.attrs['data-mode']).toBe('inline');
    // 3. The host hands the view publish_page's result; the view asks for the page with the person's own tools/call.
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { content: [{ type: 'text', text: 'Marble Grand Prix is in their Mine' }], structuredContent: { page: 'pg_1', title: 'Marble Grand Prix' } } });
    await v.tick();
    const open = v.posted[3]!;
    expect(open).toMatchObject({ jsonrpc: '2.0', method: 'tools/call', params: { name: 'open_page', arguments: { page: 'pg_1' } } });
    v.host({ jsonrpc: '2.0', id: open.id, result: { content: [{ type: 'text', text: 'Opened.' }], structuredContent: { title: 'Marble Grand Prix', html: '<!doctype html><p>Marble</p>', data: { n: 1 }, mine: {} } } });
    await v.tick();
    expect(v.frame.srcdoc).toBe('<!doctype html><p>Marble</p>');
    v.load();
    expect(v.frame.className).toBe('on');
    expect(v.framePosted).toContainEqual({ tiffin: 'stage', on: true });
    // 4. The page in its frame asks for its data, and the view answers as the app does.
    v.host({ tiffin: 'ask', n: 7, op: 'load' }, v.frame.contentWindow);
    expect(v.framePosted).toContainEqual({ tiffin: 'answer', n: 7, ok: true, body: { data: { n: 1 }, mine: {} } });
    // 5. What the person did on the page goes through page_action, the card's own tool.
    v.host({ tiffin: 'ask', n: 8, op: 'action', body: { set: { winner: 'B' } } }, v.frame.contentWindow);
    const act = v.posted.find((m) => m.method === 'tools/call' && m.params?.name === 'page_action')!;
    expect(act.params).toEqual({ name: 'page_action', arguments: { page: 'pg_1', set: { winner: 'B' } } });
    v.host({ jsonrpc: '2.0', id: act.id, result: { structuredContent: { mine: { winner: 'B' } } } });
    await v.tick();
    expect(v.framePosted).toContainEqual({ tiffin: 'answer', n: 8, ok: true, body: { mine: { winner: 'B' } } });
    // 6. Another connection (someone else's) is answered shut, as the maker-only rule says.
    v.host({ jsonrpc: '2.0', id: 99, method: 'ui/resource-teardown', params: { reason: 'closed' } });
    expect(v.posted).toContainEqual({ jsonrpc: '2.0', id: 99, result: {} });
  });

  it('follows fullscreen, fills a fixed host height, and stays blank when publishing failed', async () => {
    const w = world(); const me = await w.connected();
    const readApp = (await w.call(me, 'resources/read', { uri: 'ui://tiffin/page-app-v1.html' })).result!.contents as { text: string }[];
    const fixed = mountView(readApp[0]!.text);
    fixed.host({ jsonrpc: '2.0', id: 1, result: { hostContext: { displayMode: 'inline', containerDimensions: { width: 390, height: 500 } } } });
    await fixed.tick();
    expect(fixed.attrs['data-fill']).toBe('');
    const before = fixed.posted.filter((m) => m.method === 'ui/notifications/size-changed').length;
    fixed.host({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'fullscreen' } });
    expect(fixed.attrs['data-mode']).toBe('fullscreen');
    expect(fixed.posted.filter((m) => m.method === 'ui/notifications/size-changed').length).toBe(before);

    const failed = mountView(readApp[0]!.text);
    failed.host({ jsonrpc: '2.0', id: 1, result: { hostContext: {} } });
    await failed.tick();
    failed.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { isError: true, content: [{ type: 'text', text: 'Give the page a title.' }] } });
    await failed.tick();
    expect(failed.posted.some((m) => m.method === 'tools/call')).toBe(false);

    // A host that hands the result before the initialize answer is still served once the handshake is done.
    const early = mountView(readApp[0]!.text);
    early.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { content: [], structuredContent: { page: 'pg_2', title: 'Early' } } });
    await early.tick();
    expect(early.posted.some((m) => m.method === 'tools/call')).toBe(false);
    early.host({ jsonrpc: '2.0', id: 1, result: { hostContext: {} } });
    await early.tick();
    expect(early.posted.find((m) => m.method === 'tools/call')).toMatchObject({ method: 'tools/call', params: { name: 'open_page', arguments: { page: 'pg_2' } } });
  });
});
