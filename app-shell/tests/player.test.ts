import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { PLAYER_MIME, PLAYER_URI, players } from '../src/connector/player.js';
import { APP_URI, CARD_URI } from '../src/connector/card.js';
import { PICK_APP_URI } from '../src/connector/picker.js';
import { d1 } from './d1.js';
import { floorPage, SAID } from './floor.js';

/*
 * The inline MCP Apps player (src/connector/player.ts, MCP Apps 2026-01-26 / io.modelcontextprotocol/ui):
 *   - the server says it speaks the ui extension, serves ui://tiffin/player with its CSP (resourceDomains,
 *     connectDomains, frameDomains), and binds it to the tools whose result it plays (preview_page, copy_template,
 *     get_page_version; the person's own page keeps the card, with model/app visibility);
 *   - the view does its own light JSON-RPC handshake, plays the html or address a tool hands over at once
 *     (ui/notifications/tool-input, ui/notifications/tool-result), and at its foot sends Change / Spin-off lines to
 *     the chat with ui/message and calls tiffin's tools with tools/call;
 *   - a terminal host that shows no view still gets the same text, link and structuredContent.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 't'.repeat(32);
const rpc = (method: string, params?: unknown, id = 1) => ({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) });
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function server(o: { cside?: boolean } = {}) {
  const { db, raw } = d1();
  const kept = new Map<string, unknown>();
  const r2 = { put: async (k: string, v: unknown) => { kept.set(k, v); return {}; }, get: async (k: string) => (kept.has(k) ? { text: async () => String(kept.get(k)), body: new Blob([kept.get(k) as string]).stream() } : null), list: async () => ({ objects: [], truncated: false }) } as unknown as R2Bucket;
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'Ana', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T), Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, ...(o.cside ? { CSIDE: {} } : {}) };
  type Answer = { result?: Record<string, unknown> & { content?: { type?: string; text?: string; data?: string; mimeType?: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> }; error?: unknown };
  const ask = async (method: string, params?: unknown): Promise<Answer> => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify(rpc(method, params)) }), env as never)).json()) as Answer;
  return { ask, kept, raw };
}

describe('the MCP server serves the inline player', () => {
  it('publishes the ui extension, the player resource and its CSP for every tiffin origin', async () => {
    const s = await server();
    const init = await s.ask('initialize', { protocolVersion: '2025-06-18' });
    expect(init.result!.capabilities).toMatchObject({
      tools: {}, resources: {},
      extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } },
    });
    const listed = (await s.ask('resources/list')).result!.resources as { uri: string; mimeType: string; _meta?: Record<string, unknown> }[];
    const player = listed.find((r) => r.uri === PLAYER_URI)!;
    expect(player).toMatchObject({ uri: 'ui://tiffin/player', mimeType: PLAYER_MIME });
    const read = (await s.ask('resources/read', { uri: PLAYER_URI })).result!.contents as { uri: string; mimeType: string; text: string; _meta: { ui: { csp: { connectDomains: string[]; resourceDomains: string[]; frameDomains: string[] }; prefersBorder: boolean } } }[];
    expect(read[0]).toMatchObject({ uri: PLAYER_URI, mimeType: 'text/html;profile=mcp-app' });
    const { csp } = read[0]!._meta.ui;
    // 3D, WebGL and audio come from tiffin's own places; the view itself loads nothing from outside.
    for (const key of ['connectDomains', 'resourceDomains', 'frameDomains'] as const) {
      expect(csp[key]).toEqual(expect.arrayContaining([ORIGIN, 'https://tiffin.club', 'https://staging.tiffin.club', 'https://*.tiffin.club']));
    }
    expect(csp.resourceDomains).toEqual(expect.arrayContaining(['https://cdn.jsdelivr.net', 'https://fonts.gstatic.com']));
    expect(read[0]!._meta.ui.prefersBorder).toBe(false);
    const text = read[0]!.text;
    // One light script, no external bundle: the handshake, both notifications, sandbox frames, the bar.
    for (const said of ['ui/initialize', 'ui/notifications/initialized', 'ui/notifications/tool-input', 'ui/notifications/tool-result', 'ui/notifications/size-changed', 'ui/message', 'tools/call', 'ui/open-link', 'ui/request-display-mode', 'sandbox', 'allow-scripts']) expect(text).toContain(said);
    // The html a tool hands over plays with no origin at all; an address frame is only ever a tiffin one.
    expect(text).toContain("allow-scripts allow-pointer-lock'); f.srcdoc = html;");
    expect(text).toContain('tiffin');
    expect(text).not.toMatch(/<script[^>]+src=|<link[^>]+href=/);
    // The card and the picker they play from carry the same frameDomains, so their frames are never refused.
    for (const uri of [APP_URI, PICK_APP_URI]) {
      const c = ((await s.ask('resources/read', { uri })).result!.contents as { _meta: { ui: { csp: { frameDomains: string[] } } } }[])[0]!;
      expect(c._meta.ui.csp.frameDomains).toEqual(expect.arrayContaining([ORIGIN, 'https://tiffin.club', 'https://*.tiffin.club']));
    }
  });

  it('binds the player to the tools whose result it plays, and gives the model and the app their own views', async () => {
    const s = await server({ cside: true });
    const tools = (await s.ask('tools/list')).result!.tools as { name: string; _meta?: { ui?: { resourceUri?: string; visibility?: string[] }; 'openai/outputTemplate'?: string } }[];
    const at = (n: string) => tools.find((t) => t.name === n)!;
    // The lighter player plays what preview_page, copy_template and get_page_version hand over.
    for (const name of ['preview_page', 'copy_template', 'get_page_version']) {
      expect([name, at(name)._meta?.ui], name).toEqual([name, { resourceUri: PLAYER_URI, visibility: ['model', 'app'] }]);
    }
    // The person's own page keeps the card (card.ts), which has its AIs, its line and Keep; the model and the app both see it.
    expect(at('publish_page')._meta).toMatchObject({ 'openai/outputTemplate': CARD_URI, ui: { resourceUri: APP_URI, visibility: ['model', 'app'] } });
    expect(at('update_page')._meta?.ui).toEqual({ resourceUri: APP_URI, visibility: ['model', 'app'] });
    expect(at('find_in_lounge')._meta?.ui).toEqual({ resourceUri: PICK_APP_URI, visibility: ['model', 'app'] });
    // The card's own tools stay the app's alone.
    expect(at('open_page')._meta?.ui).toEqual({ visibility: ['app'] });
  });

  it('keeps text, link and structuredContent for terminal hosts that show no view', async () => {
    const s = await server();
    const made = await s.ask('tools/call', { name: 'publish_page', arguments: { ...SAID, subject: 'Marble draw', title: 'Marble Grand Prix', html: floorPage('Marble') } });
    expect(made.result!.isError).toBeFalsy();
    const text = made.result!.content![0]!.text!;
    expect(text).toContain('Marble Grand Prix');
    expect(text).toContain(ORIGIN + '/?p=');
    expect(made.result!.structuredContent).toMatchObject({ page: expect.stringMatching(/^pg_/), title: 'Marble Grand Prix', kept: true, link: expect.stringContaining(ORIGIN + '/?p=') });
  });

  it('serves the player from one place, with no address kept from an older list', () => {
    const list = players(ORIGIN);
    expect(list.map((p) => p.uri)).toEqual(['ui://tiffin/player']);
    expect(list[0]!.mimeType).toBe(PLAYER_MIME);
  });
});

/** The player run in a stand-in host: window.parent.postMessage is the host, and the frames it makes are its own windows. */
function mountPlayer(html: string) {
  type Sent = { jsonrpc?: string; id?: number; method?: string; params?: any; result?: unknown; error?: unknown };
  const script = html.match(/<script>([\s\S]*)<\/script>/)![1]!;
  const posted: Sent[] = [], globalOn: Record<string, ((e: any) => void)[]> = {};
  const node = (tag: string): any => {
    const on: Record<string, ((e: any) => void)[]> = {}, attrs: Record<string, string> = {};
    const n: any = {
      tag, tagName: tag.toUpperCase(), attrs, kids: [] as any[], hidden: false, disabled: false, className: '', textContent: '', title: '', value: '', srcdoc: '', src: '', placeholder: '',
      style: null as any,
      setAttribute: (k: string, v: string) => { attrs[k] = v; }, removeAttribute: (k: string) => { delete attrs[k]; }, getAttribute: (k: string) => attrs[k],
      append: (...kids: any[]) => { for (const k of kids) { n.kids.push(k); if (k && typeof k === 'object') k.parent = n; } },
      appendChild: (k: any) => n.append(k),
      replaceChildren: (...kids: any[]) => { n.kids = []; n.append(...kids); },
      remove: () => { if (n.parent) n.parent.kids = n.parent.kids.filter((k: any) => k !== n); },
      addEventListener: (t: string, fn: (e: any) => void) => { (on[t] ||= []).push(fn); },
      fire: (t: string, e: any = {}) => { (on[t] || []).forEach((fn) => fn(e)); },
      querySelectorAll: (t: string) => n.kids.filter((k: any) => k && k.tag === t),
    };
    n.style = { setProperty: (k: string, v: string) => { n.style[k] = v; } };
    return n;
  };
  const ids = ['stage', 'bar', 'act', 'name', 'said', 'note', 'shot', 'enter', 'shut', 'full', 'out', 'reload', 'say', 'send', 'change', 'spin'];
  const byId: Record<string, any> = Object.fromEntries(ids.map((k) => [k, node(k === 'say' ? 'input' : k === 'act' ? 'form' : 'div')]));
  for (const k of ['stage', 'shot', 'shut', 'bar', 'act']) byId[k]!.hidden = true;
  const root = node('html'), document = { documentElement: root, getElementById: (k: string) => byId[k], createElement: node };
  const window = { parent: { postMessage: (m: Sent) => posted.push(m) } };
  new Function('window', 'document', 'addEventListener', 'innerWidth', script)(
    window, document, (t: string, fn: (e: any) => void) => { (globalOn[t] ||= []).push(fn); }, 390);
  const host = (data: unknown, source: unknown = window.parent) => { for (const l of globalOn.message ?? []) l({ data, source }); };
  const key = (e: unknown) => { for (const l of globalOn.keydown ?? []) l(e); };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const frame = () => byId.stage.kids.filter((k: any) => k.tag === 'iframe').at(-1);
  const starts = async (hostContext: unknown = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], containerDimensions: { maxHeight: 600 } }): Promise<void> => {
    host({ jsonrpc: '2.0', id: posted.find((m) => m.method === 'ui/initialize')!.id, result: { protocolVersion: '2026-01-26', hostInfo: { name: 'claude-ios' }, hostCapabilities: {}, hostContext } });
    await tick();
  };
  /** The host's answer to the last request of this method (or tool) the view sent. */
  const answer = async (method: string, result: unknown, tool?: string): Promise<any> => {
    const m = posted.filter((p) => p.method === method && (!tool || p.params?.name === tool)).at(-1)!;
    host({ jsonrpc: '2.0', id: m.id, result }); await tick(); return m.params;
  };
  return { posted, byId, root, host, key, tick, frame, starts, answer };
}
const playerText = async (): Promise<string> => {
  const s = await server();
  return ((await s.ask('resources/read', { uri: PLAYER_URI })).result!.contents as { text: string }[])[0]!.text;
};
const says = (v: ReturnType<typeof mountPlayer>, method: string) => v.posted.filter((m) => m.method === method);

describe('the player as an MCP Apps host renders it', () => {
  it('handshakes, plays the html a tool handed in at once, and says what preview_page found', async () => {
    const v = mountPlayer(await playerText());
    // 1. ui/initialize with the protocol and display modes it supports, then initialized and its size.
    expect(v.posted[0]).toMatchObject({ jsonrpc: '2.0', id: 1, method: 'ui/initialize', params: { protocolVersion: '2026-01-26', appInfo: { name: 'tiffin player' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } } });
    await v.starts();
    expect(v.posted[1]).toEqual({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
    expect(v.posted[2]).toMatchObject({ method: 'ui/notifications/size-changed', params: { width: 390, height: 1 } });
    // 2. The model called preview_page: tool-input carries the page, which plays in its own frame at once.
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { title: 'Low tide', html: '<!doctype html><p>Low tide</p>' } } });
    await v.tick();
    const f = v.frame();
    expect([f.srcdoc, f.attrs.sandbox, f.attrs.allow]).toEqual(['<!doctype html><p>Low tide</p>', 'allow-scripts allow-pointer-lock', 'autoplay; fullscreen']);
    expect([v.byId.stage.hidden, v.byId.bar.hidden, v.byId.act.hidden, v.byId.name.textContent]).toEqual([false, false, false, 'Low tide']);
    expect(v.root.style['--tall']).toBe('600px');
    f.fire('load'); expect(f.className).toBe('on');
    // 3. The tool's result: what tiffin's look found is said over the work; the frame it already plays is not built again.
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { content: [{ type: 'text', text: 'Fix this first: low contrast\nMore.' }], structuredContent: { first: 'low contrast', kept: false } } });
    await v.tick();
    expect([v.frame() === f, v.byId.said.textContent]).toEqual([true, 'Fix first: low contrast']);
    // 4. A result with no page (only a picture) shows the picture, and an error says its line.
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { isError: true, content: [{ type: 'text', text: 'The page was not kept.\nSecond line.' }] } });
    await v.tick();
    expect(v.byId.said.textContent).toBe('The page was not kept.');
  });

  it('opens a page by its id through tools/call, and sends Change and Spin-off lines to the chat with ui/message', async () => {
    const v = mountPlayer(await playerText());
    await v.starts();
    // copy_template answered: its page has an id, and the player asks tiffin for the page itself (never a cookie in the chat).
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { content: [{ type: 'text', text: 'It is in their Mine' }], structuredContent: { page: 'pg_koi', title: 'Koi' } } });
    await v.tick();
    expect(v.posted.filter((m) => m.method === 'tools/call').at(-1)).toMatchObject({ params: { name: 'open_page', arguments: { page: 'pg_koi' } } });
    await v.answer('tools/call', { content: [{ type: 'text', text: 'Opened.' }], structuredContent: { title: 'Koi', url: `${ORIGIN}/?p=pg_koi`, html: '<p>koi</p>', version: 2 } }, 'open_page');
    expect(v.frame().srcdoc).toBe('<p>koi</p>');
    expect([v.byId.name.textContent, v.byId.reload.hidden, v.byId.out.hidden]).toEqual(['Koi', false, false]);
    // The person types a change: it goes to the chat as their own line, with the page and its version.
    v.byId.say.value = 'make   it rain'; v.byId.say.fire('input');
    expect(v.byId.send.disabled).toBe(false);
    v.byId.act.fire('submit', { preventDefault: () => undefined });
    await v.tick();
    expect(v.posted.filter((m) => m.method === 'ui/message').at(-1)).toMatchObject({ jsonrpc: '2.0', method: 'ui/message', params: { role: 'user', content: [{ type: 'text', text: 'Change tiffin pg_koi@2: make it rain' }] } });
    await v.answer('ui/message', {});
    expect([v.byId.say.value, v.byId.said.textContent]).toEqual(['', 'Sent to your agent']);
    // Spin-off: the same line says it is a new private page of their own.
    v.byId.spin.fire('click');
    expect([v.byId.spin.attrs['aria-pressed'], v.byId.change.attrs['aria-pressed'], v.byId.say.placeholder]).toEqual(['true', 'false', 'How should your spin-off differ?']);
    v.byId.say.value = 'snow at night'; v.byId.say.fire('input');
    await v.key({ key: 'Enter', target: v.byId.say, preventDefault: () => undefined }); await v.tick();
    expect(v.posted.filter((m) => m.method === 'ui/message').at(-1)!.params!.content[0].text).toBe('Make me a spin-off of tiffin pg_koi@2, as a new private page: snow at night');
    // A host that will not pass the line on leaves it there for the person to take.
    v.host({ jsonrpc: '2.0', id: v.posted.at(-1)!.id, error: { code: -32601, message: 'Not supported' } }); await v.tick();
    expect(v.byId.said.textContent).toBe('Make me a spin-off of tiffin pg_koi@2, as a new private page: snow at night');
  });

  it('reloads with tools/call, opens on tiffin with ui/open-link, asks for fullscreen, and takes only the host\'s words', async () => {
    const v = mountPlayer(await playerText());
    await v.starts();
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { id: 'pg_koi@3' } } });
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { content: [{ type: 'image', data: 'AAAA', mimeType: 'image/jpeg' }], structuredContent: { page_id: 'pg_koi', version: 3, handle: 'pg_koi@3', title: 'Koi at 3' } } });
    await v.tick();
    // A version's picture stands where the page would, and its reload asks get_page_version for it.
    expect([v.byId.shot.src, v.byId.shot.hidden, v.byId.name.textContent]).toEqual(['data:image/jpeg;base64,AAAA', false, 'Koi at 3']);
    expect(v.frame()).toBeUndefined();
    v.byId.reload.fire('click'); await v.tick();
    expect(v.posted.filter((m) => m.method === 'tools/call').at(-1)).toMatchObject({ params: { name: 'get_page_version', arguments: { id: 'pg_koi@3' } } });
    await v.answer('tools/call', { content: [{ type: 'image', data: 'BBBB', mimeType: 'image/png' }], structuredContent: { page_id: 'pg_koi', version: 3, handle: 'pg_koi@3', title: 'Koi at 3' } }, 'get_page_version');
    expect(v.byId.shot.src).toBe('data:image/png;base64,BBBB');
    // Words that are not the host's, and a ping from anywhere, are not taken.
    const before = v.posted.length;
    v.host({ jsonrpc: '2.0', id: 90, method: 'ping' }, {}); expect(v.posted).toHaveLength(before);
    v.host({ jsonrpc: '2.0', id: 91, method: 'ping' }); expect(v.posted.at(-1)).toEqual({ jsonrpc: '2.0', id: 91, result: {} });
    v.host({ jsonrpc: '2.0', id: 92, method: 'ui/resource-teardown', params: { reason: 'closed' } }); expect(v.posted.at(-1)).toEqual({ jsonrpc: '2.0', id: 92, result: {} });
    // Sized to the host, in its theme, and fullscreen on a press where the host offers it.
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { theme: 'dark', displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], containerDimensions: { maxHeight: 500 } } });
    expect(v.root.attrs['data-theme']).toBe('dark');
    v.byId.full.fire('click'); await v.tick();
    expect(v.posted.filter((m) => m.method === 'ui/request-display-mode').at(-1)!.params).toEqual({ mode: 'fullscreen' });
    // open-link: the page on tiffin, only for an https address.
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { page: 'pg_koi', title: 'Koi', url: `${ORIGIN}/?p=pg_koi`, html: '<p>koi</p>' } } });
    await v.tick();
    v.byId.out.fire('click'); await v.tick();
    expect(v.posted.filter((m) => m.method === 'ui/open-link').at(-1)!.params).toEqual({ url: `${ORIGIN}/?p=pg_koi` });
  });

  it('waits for the handshake, and plays a preview handed over before it finishes', async () => {
    const v = mountPlayer(await playerText());
    v.host({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { html: '<p>early</p>' } } });
    await v.tick();
    expect(v.frame()).toBeUndefined();
    await v.starts();
    expect(v.frame().srcdoc).toBe('<p>early</p>');
  });
});
