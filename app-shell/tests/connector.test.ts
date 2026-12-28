import { MORE } from '../src/worker.js';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { challengeOf } from '../src/account/google.js';
import { connector } from '../src/connector/routes.js';
import { NAME } from '../src/model/persona.js';
import { handle } from '../src/worker.js';
import { ASSETS } from './assets.js';
import { d1 } from './d1.js';
import { floorPage, SAID, stated } from './floor.js';

const ORIGIN = 'https://staging.tiffin.club';
const BACK = 'https://claude.ai/api/mcp/auth_callback';
const VERIFIER = 'v'.repeat(64);

/** A store with one product, describing itself in JSON-LD. */
const STORE: Record<string, string> = {
  'https://m.knit.example/': '<html><head><meta property="og:site_name" content="KNIT-A"></head><body><a href="/product/detail.html?product_no=1">a</a></body></html>',
  'https://m.knit.example/product/detail.html?product_no=1': `<html><head><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: 'Silk Mohair', image: 'https://m.knit.example/web/product/big/1.jpg', offers: { '@type': 'Offer', priceCurrency: 'KRW', price: 16000, availability: 'https://schema.org/InStock' } })}</script></head></html>`,
};
const get = async (u: string): Promise<Response> => STORE[u] ? new Response(STORE[u], { headers: { 'content-type': 'text/html' } }) : new Response('no', { status: 404 });

/** A browser on staging (cookies kept, through the whole worker), and an AI app talking to the same routes without them. */
function world() {
  const { db, raw } = d1();
  const kept = new Map<string, unknown>();
  const r2 = { put: async (k: string, v: unknown) => { kept.set(k, v); return {}; }, get: async (k: string) => (kept.has(k) ? { text: async () => String(kept.get(k)), body: new Blob([kept.get(k) as string]).stream() } : null) } as unknown as R2Bucket;
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const jar = new Map<string, string>();
  const ask = async (req: Request): Promise<Response> => (await account(req, env as never)) ?? (await connector(req, { ...env, MORE }, get))!;
  const browser = async (path: string, init: { method?: string; json?: unknown; form?: Record<string, string> | string[][] } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.json !== undefined) headers.set('x-tiffin', '1');
    const body = init.form ? new URLSearchParams(init.form) : init.json !== undefined ? JSON.stringify(init.json) : undefined;
    const r = await handle(new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, body, redirect: 'manual' }), { ...env, ASSETS } as never);
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  const app = (path: string, init: { form?: Record<string, string>; json?: unknown; token?: string } = {}): Promise<Response> => ask(new Request(ORIGIN + path, {
    method: 'POST',
    headers: { ...(init.token ? { authorization: 'Bearer ' + init.token } : {}), ...(init.json ? { 'content-type': 'application/json' } : {}) },
    body: init.form ? new URLSearchParams(init.form) : JSON.stringify(init.json ?? {}),
  }));
  return { browser, app, raw };
}

const rpc = (method: string, params?: unknown, id = 1) => ({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) });

/** What a browser sends of the consent form's ticked boxes, as they stand. */
const ticked = (html: string): string[][] => [...html.matchAll(/name="scope" value="([^"]+)" checked/g)].map((m) => ['scope', m[1]!]);

describe('tiffin as an MCP server an AI app connects to', () => {
  it('describes itself where MCP clients look', async () => {
    const { browser } = world();
    expect(await (await browser('/.well-known/oauth-protected-resource/mcp')).json()).toMatchObject({ resource: ORIGIN + '/mcp', authorization_servers: [ORIGIN] });
    expect(await (await browser('/.well-known/oauth-authorization-server')).json()).toMatchObject({ registration_endpoint: ORIGIN + '/oauth/register', code_challenge_methods_supported: ['S256'] });
  });

  it('connects an app once the person signs in and allows it, then makes tiffins for them', async () => {
    const w = world(); const { browser, app } = w;
    const reg = await (await app('/oauth/register', { json: { redirect_uris: [BACK], client_name: 'Claude' } })).json() as { client_id: string };
    const q = new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: BACK, code_challenge: await challengeOf(VERIFIER), code_challenge_method: 'S256', state: 's1' });

    // Signed out, the person signs in to tiffin, and joining brings them back to the app's request.
    expect((await browser('/oauth/authorize?' + q)).headers.get('location')).toBe('/auth/google/start');
    await browser('/api/me');
    await browser('/auth/test', { method: 'POST', json: {} });
    await browser('/api/age', { method: 'POST', json: { year: 1990 } });
    const { then } = await (await browser('/api/join', { method: 'POST', json: {} })).json() as { then: string };
    expect(then).toMatch(/^\/oauth\/authorize\?ask=/);

    const consent = await (await browser(then)).text();
    // P0-4 (2026-12-21): the screen names what the app's listed tools do, and nothing on hold (tracks, a store's tiffin).
    expect(consent).toContain('Claude wants to upload to your tiffin');
    expect(consent).toContain('Add private pages to your Mine');
    expect(consent).toContain('Change your pages, shared ones too');
    expect(consent).toContain('Read and draft your journal');
    expect(consent).toContain('Stop it any time in <a href="/mcp/doctor"');
    expect(consent).not.toMatch(/Keep what you track|store’s address|can’t buy, share or delete/);
    expect(consent).toContain('claude.ai');
    const csrf = consent.match(/name="csrf" value="([^"]+)"/)![1]!;
    const allowed = await browser('/oauth/authorize', { method: 'POST', form: [['csrf', csrf], ['decision', 'allow'], ...ticked(consent)] });
    const back = new URL(allowed.headers.get('location')!);
    expect(back.origin + back.pathname).toBe(BACK);
    expect(back.searchParams.get('state')).toBe('s1');

    const code = back.searchParams.get('code')!;
    const swap = { grant_type: 'authorization_code', code, client_id: reg.client_id, redirect_uri: BACK, code_verifier: VERIFIER };
    const t = await (await app('/oauth/token', { form: swap })).json() as { access_token: string; refresh_token: string };
    expect(t.access_token).toBeTruthy();
    // A code works once.
    expect((await app('/oauth/token', { form: swap })).status).toBe(400);

    const call = async (body: unknown) => (await app('/mcp', { json: body, token: t.access_token })).json() as Promise<{ result: { tools?: { name: string }[]; content?: { text: string }[]; isError?: boolean } }>;
    // The upload pivot: an agent is offered upload and share alone; the curator's tracks, alignment and a store's tiffin are on hold, not listed.
    expect((await call(rpc('tools/list'))).result.tools!.map((x) => x.name)).toEqual(['my_tiffins', 'group_tiffins', 'find_capabilities', 'get_model_guide', 'find_in_lounge', 'read_comments', 'comment_page', 'take_ask', 'notice_page', 'copy_template', 'publish_page', 'update_page', 'get_page_source', 'list_page_versions', 'get_page_version', 'revert_page', 'delete_page', 'restore_page', 'start_page_upload', 'append_page_chunk', 'open_page', 'page_action', 'set_page_data', 'tiffin_pages', 'page_status', 'squirrel_inbox', 'squirrel_draft', 'squirrel_events', 'squirrel_note']);
    // Owner 12-15: a subject they already keep grows in its own tiffin, and a page that keeps up is updated, not made again.
    const listed = (await call(rpc('tools/list'))).result.tools as unknown as { name: string; description: string; inputSchema: { properties: Record<string, { description: string }> } }[];
    const pub = listed.find((x) => x.name === 'publish_page')!;
    expect(pub.description).toMatch(/already keep.*my_tiffins.*its id.*new tiffin only for a new subject/s);
    expect(pub.description).toMatch(/one page keeps up.*set_page_data.*not publish another/s);
    expect(pub.inputSchema.properties.subject!.description).toMatch(/only for a subject they do not keep yet/);
    // The Mine redesign: a card shows its cover whole, with its name under it, so the cover asked for is a picture taller than wide, with no words on it.
    expect(pub.inputSchema.properties.cover!.description).toMatch(/taller than wide/);
    expect(pub.inputSchema.properties.cover!.description).toMatch(/no words/);
    expect(pub.inputSchema.properties.cover!.description).toMatch(/left out.*first screen/is);
    // The upload pivot (2026-12-19): an app is told plainly what tiffin does, uploading and sharing, in no curator's voice.
    const hello = (await call(rpc('initialize', { protocolVersion: '2025-06-18' }))).result as unknown as { instructions: string };
    expect(hello.instructions).toMatch(/upload it with publish_page/);
    expect(hello.instructions).toMatch(/listed nowhere else[^.]*link[^.]*until the person stops/);
    // Owner 12-23: an app is told near the start that the name is a name and who it is;
    // it is still handed no voice to speak in, and nothing on hold.
    expect(hello.instructions.indexOf(NAME)).toBeGreaterThanOrEqual(0);
    expect(hello.instructions.indexOf(NAME)).toBeLessThan(2048);
    expect(NAME).toMatch(/never translated/);
    expect(NAME).toMatch(/티핀/);
    expect(NAME).toMatch(/concierge curator.*very young, very capable French gentleman/);
    expect(hello.instructions).not.toMatch(/speak as|you are its|keep_track/i);
    // The curator's pages: an app publishes one into the person's tiffin, then keeps its data current.
    const page = (await call(rpc('tools/call', { name: 'publish_page', arguments: { ...SAID, subject: 'Banff trip', title: 'Banff, this week', html: floorPage('Banff'), assets: [{ name: 'dot.png', base64: 'iVBORw0KGgo=' }], cover: 'dot.png', data: { n: 1 } } }))).result;
    expect(page.isError).toBeUndefined();
    const pg = page.content![0]!.text.match(/id: (pg_[a-z0-9]+)/)![1]!;
    // Owner 12-18: the link opens for its maker alone; where their browser has no tiffin session it asks for one sign-in and comes back.
    // 2026-12-28: where the page stands is three plain lines — visibility, link, remix — said the same in every answer.
    const banff = page.content![0]!.text;
    expect(banff).toContain('Banff, this week is in their Mine, private, with no link.');
    expect(banff).toContain('visibility: in their Mine, private — no link; only the person, signed in, can play it');
    expect(banff).toContain(`link: none — it opens for the person alone in this chat, or after one sign-in to tiffin at ${ORIGIN}/?p=${pg}`);
    expect(banff).toContain('remix: off — no one else may make a spin-off of it');
    expect(banff).not.toMatch(/share/i);
    expect((await call(rpc('tools/call', { name: 'set_page_data', arguments: { id: pg, data: { n: 2 } } }))).result.content![0]!.text).toContain('up to date');
    // What making a page took, as the app that made it says (kept apart from what tiffin measures for its own agent): kept with the page, read back by its person, and told to the agent that asks.
    const metered = (await call(rpc('tools/call', { name: 'publish_page', arguments: { thinking: 'high', subject: 'Banff trip', title: 'Banff, metered', html: floorPage('Banff'), meta: { model: 'claude-opus-5-5', turns: 4, tokens_in: 12000, tokens_out: 3000, ms: 41000, first_pass: true } } }))).result.content![0]!.text.match(/id: (pg_[a-z0-9]+)/)![1]!;
    const own = await (await browser(`/api/pages/${metered}/meta`)).json() as { listUsd: number; source: string };
    expect(own).toMatchObject({ reported: true, models: ['claude-opus-5-5'], turns: 4, tokens: { in: 12000, out: 3000, cacheRead: 0, cacheWrite: 0 }, ms: 41000, enriched: false, costUsd: null });
    expect(own.listUsd).toBeCloseTo((12000 * 4 + 3000 * 20) / 1e6, 6);
    // A page whose app said nothing of its work has a row that says so, never numbers made up.
    expect(await (await browser(`/api/pages/${pg}/meta`)).json()).toMatchObject({ reported: true, models: ['claude-opus-5-6'], turns: null, tokens: null, listUsd: null });
    expect((await call(rpc('tools/call', { name: 'tiffin_pages', arguments: { tiffin: 'Banff trip' } }))).result.content![0]!.text).toContain(`\n  made: ${own.source} reported, claude-opus-5-5 (thinking high), 4 turns, 12000+3000 tokens, $0.108 at list price, 41000 ms, first page stayed`.replace('first page stayed', 'first page stayed'));
    expect((await call(rpc('tools/call', { name: 'publish_page', arguments: { ...SAID, subject: 'Banff trip', title: 'x', html: '<p>', assets: [{ name: 'three.js', url: 'https://x.example/three.js' }] } }))).result.isError).toBe(true);
    // The whole loop through the worker, as the person's app does it: the page plays framed with its data set, its
    // own picture is served, what they keep stays theirs, and what they say comes back to the app that made the page.
    const play = await browser(`/play/${pg}`);
    expect(play.status).toBe(200);
    expect(play.headers.get('x-frame-options')).toBeNull();
    expect(play.headers.get('content-security-policy')).toContain(`img-src data: blob: ${ORIGIN}/play/${pg}/`);
    expect(await play.text()).toContain('window.__INITIAL_DATA__={"n":2}');
    expect((await browser(`/play/${pg}/assets/dot.png`)).headers.get('content-type')).toBe('image/png');
    expect((await browser(`/api/pages/${pg}`)).headers.get('x-frame-options')).toBe('DENY');
    expect((await browser(`/api/pages/${pg}/action`, { method: 'POST', json: { set: { saved: ['Moraine'] } } })).status).toBe(200);
    expect(await (await browser(`/api/pages/${pg}/load`)).json()).toEqual({ data: { n: 2 }, mine: { saved: ['Moraine'] } });
    // Alignment: the app asks how the tiffin should be kept; the person sees it waiting in tiffin, answers there and
    // from inside the page; the app reads both and writes down the upkeep agreed.
    const told = (name: string, a: Record<string, unknown>) => call(rpc('tools/call', { name, arguments: stated(name, a) })).then((r) => r.result.content![0]!.text);
    expect(await told('align', { tiffin: 'Banff trip', ask: 'One page that keeps up, or a new page each morning?' })).toContain('asked; they answer in tiffin.');
    const mine = (await (await browser('/api/tiffins')).json()) as { tiffins: { id: string; waiting: string | null; pages: number }[] };
    expect(mine.tiffins[0]).toMatchObject({ waiting: 'One page that keeps up, or a new page each morning?', pages: 2 });
    const tr = mine.tiffins[0]!.id;
    expect((await browser(`/api/tiffins/${tr}/align`, { method: 'POST', json: { text: 'One page that keeps up' } })).status).toBe(200);
    expect((await browser(`/api/pages/${pg}/feedback`, { method: 'POST', json: { note: 'More quiet lakes', state: { day: 2 } } })).status).toBe(200);
    expect(await told('align', { tiffin: tr, upkeep: { grows: 'one', watch: ['quiet lakes'], note: 'One page, its data kept up daily.' } }))
      .toMatch(/kept: grows one; watch quiet lakes; One page, its data kept up daily\. \(keeper: tiffin; last kept by app:Claude at .+Z; tiffin keeps it next at .+Z\)$/);
    const thread = await told('alignment', { tiffin: tr });
    expect(thread).toContain('Banff trip (' + tr + '), daily. Kept: grows one; watch quiet lakes; One page, its data kept up daily. (keeper: tiffin; last kept by app:Claude');
    expect(thread).toMatch(/curator: "One page that keeps up, or a new page each morning\?"\n.+person: "One page that keeps up"\n.+person on pg_[a-z0-9]+: "More quiet lakes" where the page stood \{"day":2\}$/);
    expect(await told('tiffin_pages', { tiffin: 'banff trip' })).toContain(`Banff, this week (${pg})`);
    expect(await told('my_tracks', {})).toContain(`Banff trip (${tr}): daily, asked for 1 time, 2 pages, kept: grows one`);
    expect((await call(rpc('tools/call', { name: 'alignment', arguments: { tiffin: 'Nowhere' } }))).result.isError).toBe(true);
    const said = async (name: string, args: Record<string, unknown> = {}) => (await call(rpc('tools/call', { name, arguments: stated(name, args) }))).result;
    expect((await said('keep_track', { subject: 'Lotte Giants', field: 'baseball' })).content![0]!.text).toBe('tiffin keeps Lotte Giants for this person, daily.');
    expect((await said('keep_track', { subject: 'lotte giants' })).content![0]!.text).toBe('tiffin keeps Lotte Giants for this person, daily. Asked for 2 times.');
    expect((await said('keep_track', { subject: '' })).isError).toBe(true);
    // A tiffin's name says what it is about, never who made it: the app is told before it names one, and told why when it is refused.
    const tools = (await call(rpc('tools/list'))).result.tools as unknown as { inputSchema: { properties: Record<string, { description?: string }> } }[];
    const named = tools.flatMap((t) => t.inputSchema.properties.subject?.description ?? []);
    expect(named.length).toBe(1);
    for (const d of named) expect(d).toContain('never who made it');
    // The typefaces the app hosts are named to the agent that publishes, so it never sends a font (src/play/fonts.ts); since 12-24 in what publish_page sends it to read first.
    expect(JSON.stringify(tools)).toMatch(/read find_capabilities with kind frame: files, data, fonts/);
    expect((await said('find_capabilities', { about: 'a page', kind: 'frame' })).content![0]!.text).toContain('Pretendard (Korean and Latin sans), Newsreader (serif) and IBM Plex Mono are already hosted');
    const refused = await said('keep_track', { subject: 'From tiffin' });
    expect(refused.isError).toBe(true);
    expect(refused.content![0]!.text).toContain('never who made it');
    expect((await said('my_tracks')).content![0]!.text).toMatch(/^Lotte Giants \(tr_[a-z0-9]+\), baseball: daily, asked for 2 times, 0 pages, kept: not agreed yet: ask them with align, then record the upkeep\.\n/);
    // Without a choice (or with one the store does not sell), the best product leads; the app is told which could lead.
    const made = `KNIT-A is ready in tiffin, 1 product page led by Silk Mohair: ${ORIGIN}/?p=t-knit-example\nProducts that could lead: Silk Mohair`;
    expect((await call(rpc('tools/call', { name: 'make_tiffin', arguments: { url: 'https://m.knit.example/' } }))).result.content![0]!.text).toBe(made);
    expect((await call(rpc('tools/call', { name: 'make_tiffin', arguments: { url: 'https://m.knit.example/', lead: 'Nothing', pages: 1 } }))).result.content![0]!.text).toBe(made);
    expect((await call(rpc('tools/call', { name: 'make_tiffin', arguments: { url: 'https://m.knit.example/', pages: 7 } }))).result.isError).toBe(true);
    expect((await call(rpc('tools/call', { name: 'my_tiffins', arguments: {} }))).result.content![0]!.text).toContain('KNIT-A');
    expect((await call(rpc('tools/call', { name: 'make_tiffin', arguments: { url: 'http://localhost/' } }))).result.isError).toBe(true);
    // A store someone else holds is refreshed, never published again by this app.
    w.raw.prepare("INSERT INTO people (id, email, created_at) VALUES ('g_brand', 'brand@knit.example', 0)").run();
    w.raw.prepare("UPDATE tiffins SET made_by = 'g_brand'").run();
    const published = w.raw.prepare('SELECT COUNT(*) AS n FROM published').get();
    expect((await call(rpc('tools/call', { name: 'make_tiffin', arguments: { url: 'https://m.knit.example/', pages: 1 } }))).result.content![0]!.text)
      .toBe(`KNIT-A is already in tiffin, made by someone else: ${ORIGIN}/?p=t-knit-example`);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM published').get()).toEqual(published);

    // The app shows the person which apps they connected, each with the model it last said it was: here with a page it sent.
    expect(await (await browser('/api/connectors')).json()).toEqual({ apps: [{ name: 'Claude', live: true, on: true, linked: true, may: ['pages:create', 'pages:edit', 'pages:trash', 'journal', 'comments'], at: expect.any(Number), did: { page: expect.any(String), title: expect.any(String), said: null, at: expect.any(Number) }, runs: { model: 'claude-opus-5-5', thinking: 'high', at: expect.any(Number) } }] });

    // A refresh token works once and is replaced.
    const again = { grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: reg.client_id };
    expect((await app('/oauth/token', { form: again })).status).toBe(200);
    expect((await app('/oauth/token', { form: again })).status).toBe(400);
  });

  it('hands the app back its state whole, however long its client made it', async () => {
    // Gemini's state is over 500 characters; cut short, Google cannot read its own state and the link fails.
    const { browser, app } = world();
    const reg = await (await app('/oauth/register', { json: { redirect_uris: [BACK], client_name: 'Gemini' } })).json() as { client_id: string };
    const state = 'g'.repeat(1500);
    const q = new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: BACK, code_challenge: await challengeOf(VERIFIER), code_challenge_method: 'S256', state });
    await browser('/api/me');
    await browser('/auth/test', { method: 'POST', json: {} });
    await browser('/api/age', { method: 'POST', json: { year: 1990 } });
    await browser('/api/join', { method: 'POST', json: {} });
    const consent = await (await browser('/oauth/authorize?' + q)).text();
    const csrf = consent.match(/name="csrf" value="([^"]+)"/)![1]!;
    const back = new URL((await browser('/oauth/authorize', { method: 'POST', form: [['csrf', csrf], ['decision', 'allow'], ...ticked(consent)] })).headers.get('location')!);
    expect(back.searchParams.get('state')).toBe(state);
  });

  it('tells an app the sources agreed for a tiffin, so it publishes only links the contract allows', async () => {
    const { browser, app } = world();
    const reg = await (await app('/oauth/register', { json: { redirect_uris: [BACK], client_name: 'ChatGPT' } })).json() as { client_id: string };
    const q = new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: BACK, code_challenge: await challengeOf(VERIFIER), code_challenge_method: 'S256' });
    await browser('/api/me');
    await browser('/auth/test', { method: 'POST', json: {} });
    await browser('/api/age', { method: 'POST', json: { year: 1990 } });
    await browser('/api/join', { method: 'POST', json: {} });
    const page = await (await browser('/oauth/authorize?' + q)).text(), csrf = page.match(/name="csrf" value="([^"]+)"/)![1]!;
    const code = new URL((await browser('/oauth/authorize', { method: 'POST', form: [['csrf', csrf], ['decision', 'allow'], ...ticked(page)] })).headers.get('location')!).searchParams.get('code')!;
    const t = await (await app('/oauth/token', { form: { grant_type: 'authorization_code', code, client_id: reg.client_id, redirect_uri: BACK, code_verifier: VERIFIER } })).json() as { access_token: string };
    const told = async (name: string, a: Record<string, unknown>) => ((await (await app('/mcp', { json: rpc('tools/call', { name, arguments: stated(name, a) }), token: t.access_token })).json()) as { result: { content: { text: string }[] } }).result.content[0]!.text;
    await told('keep_track', { subject: 'AI chips' });
    const agreed = await told('align', { tiffin: 'AI chips', upkeep: { grows: 'catalog', watch: ['supply chain'], note: 'A page per news.', sources: [{ kind: 'feed', url: 'https://news.example/chips.xml', gives: ['title', 'link'] }] } });
    expect(agreed).toContain('sources: feed https://news.example/chips.xml (title, link)');
    expect(await told('alignment', { tiffin: 'AI chips' })).toContain('sources: feed https://news.example/chips.xml (title, link)');
    expect(await told('my_tracks', {})).toContain('sources: feed https://news.example/chips.xml (title, link)');
  });

  it('refuses an app that is not signed in, a return address it did not register, and a wrong verifier', async () => {
    const { browser, app } = world();
    const r = await app('/mcp', { json: rpc('tools/list') });
    expect(r.status).toBe(401);
    expect(r.headers.get('www-authenticate')).toBe(`Bearer resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp"`);
    expect((await app('/oauth/register', { json: { redirect_uris: ['http://evil.example/cb'] } })).status).toBe(400);
    const reg = await (await app('/oauth/register', { json: { redirect_uris: [BACK] } })).json() as { client_id: string };
    const q = (to: string) => new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: to, code_challenge: 'c'.repeat(43), code_challenge_method: 'S256' });
    expect((await browser('/oauth/authorize?' + q('https://evil.example/cb'))).status).toBe(400);
    expect((await app('/oauth/token', { form: { grant_type: 'authorization_code', code: 'nope', client_id: reg.client_id, redirect_uri: BACK, code_verifier: VERIFIER } })).status).toBe(400);
  });
});

/* A model tiffin's own agent used is named to nobody: a connected app reading how a page was made sees "measured", never the model (owner spec 12-13). */
describe('how a page was made, as a connected app reads it', () => {
  it('names a model only as a connected app reported its own', async () => {
    const { metaLine } = await import('../src/page/meta.js');
    const base = { thinking: [], page: 'pg_x', run: null, turns: 3, tokens: null, costUsd: 0.01, listUsd: 0.01, ms: 4000, firstMs: null, enriched: null, at: 1, gate: null };
    expect(metaLine({ ...base, source: 'app', models: ['claude-opus-5-5'], reported: false })).not.toMatch(/claude|opus/i);
    expect(metaLine({ ...base, source: 'app', models: ['claude-opus-5-5'], reported: false })).toMatch(/^measured, 3 turns/);
    expect(metaLine({ ...base, source: 'chatgpt', models: ['gpt-5'], reported: true })).toMatch(/^chatgpt reported, gpt-5, 3 turns/);
  });
});
