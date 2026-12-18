import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { challengeOf } from '../src/account/google.js';
import { connector } from '../src/connector/routes.js';
import { handle } from '../src/worker.js';
import { ASSETS } from './assets.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * A private page opened in the chat that made it (owner 12-18): the AI app shows a card in its message, the card asks
 * tiffin for the page with the person's own connection, and tiffin hands it over only to the person who made it.
 * No address, key or ticket in the message opens it; the page's html is never in a result the chat keeps.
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
    const browser = async (path: string, init: { method?: string; json?: unknown; form?: Record<string, string> } = {}): Promise<Response> => {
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
    const csrf = (await (await browser('/oauth/authorize?' + q)).text()).match(/name="csrf" value="([^"]+)"/)![1]!;
    const code = new URL((await browser('/oauth/authorize', { method: 'POST', form: { csrf, decision: 'allow' } })).headers.get('location')!).searchParams.get('code')!;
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
    expect(listed).toHaveLength(1);
    const uri = listed[0]!.uri;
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

    const tools = (await w.call(me, 'tools/list')).result!.tools as { name: string; _meta?: Record<string, unknown> }[];
    const publish = tools.find((t) => t.name === 'publish_page')!;
    expect(publish._meta).toMatchObject({ 'openai/outputTemplate': uri, ui: { resourceUri: uri } });
    // The card's own way in is not the model's: the model never reads a page's html into the chat.
    const open = tools.find((t) => t.name === 'open_page')!;
    expect(open._meta).toMatchObject({ 'openai/visibility': 'private', 'openai/widgetAccessible': true, ui: { visibility: ['app'] } });
  });

  it('hands the page to the person who made it, and to nobody else', async () => {
    const w = world(); const me = await w.connected(); const other = await w.connected();
    const made = await w.call(me, 'tools/call', { name: 'publish_page', arguments: { subject: 'Marble draw', title: 'Marble Grand Prix', html: floorPage('Marble'), data: { names: ['A', 'B'] } } });
    expect(made.result!.isError).toBeFalsy();
    const card = made.result!.structuredContent as { page: string; title: string };
    expect(card).toEqual({ page: expect.stringMatching(/^pg_/), title: 'Marble Grand Prix' });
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
    expect(page.html).toContain(`<base href="${ORIGIN}/play/${card.page}/">`);
    expect(page.html).toContain('window.__INITIAL_DATA__={"names":["A","B"]');
    expect(page.html).toMatch(/<meta http-equiv="Content-Security-Policy" content="[^"]*default-src 'none'[^"]*connect-src blob: data:/);
    expect(page.html).toContain('tiffinOnStage');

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
    const made = await w.call(me, 'tools/call', { name: 'publish_page', arguments: { subject: 'Marble draw', title: 'Marble Grand Prix', html: floorPage('Marble') } });
    const page = (made.result!.structuredContent as { page: string }).page;
    const kept = await w.call(me, 'tools/call', { name: 'page_action', arguments: { page, set: { winner: 'B' } } });
    expect(kept.result!.structuredContent).toEqual({ mine: { winner: 'B' } });
    expect(((await w.call(me, 'tools/call', { name: 'open_page', arguments: { page } })).result!.structuredContent as { mine: unknown }).mine).toEqual({ winner: 'B' });
    expect((await w.call(other, 'tools/call', { name: 'page_action', arguments: { page, set: { winner: 'C' } } })).result!.isError).toBe(true);
  });
});
