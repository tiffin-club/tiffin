import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { challengeOf } from '../src/account/google.js';
import { connector } from '../src/connector/routes.js';
import { handle } from '../src/worker.js';
import { ASSETS } from './assets.js';
import { d1 } from './d1.js';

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
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const jar = new Map<string, string>();
  const ask = async (req: Request): Promise<Response> => (await account(req, env as never)) ?? (await connector(req, env, get))!;
  const browser = async (path: string, init: { method?: string; json?: unknown; form?: Record<string, string> } = {}): Promise<Response> => {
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
    expect(await (await browser('/oauth/authorize?' + q)).text()).toContain('Sign in to tiffin');
    await browser('/api/me');
    await browser('/auth/test', { method: 'POST', json: {} });
    await browser('/api/age', { method: 'POST', json: { year: 1990 } });
    const { then } = await (await browser('/api/join', { method: 'POST', json: {} })).json() as { then: string };
    expect(then).toMatch(/^\/oauth\/authorize\?ask=/);

    const consent = await (await browser(then)).text();
    expect(consent).toContain('Claude wants to make tiffins for you');
    expect(consent).toContain('Keep what you track');
    expect(consent).toContain('claude.ai');
    const csrf = consent.match(/name="csrf" value="([^"]+)"/)![1]!;
    const allowed = await browser('/oauth/authorize', { method: 'POST', form: { csrf, decision: 'allow' } });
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
    // What a person tracks comes first; a store's tiffin is an add-on.
    expect((await call(rpc('tools/list'))).result.tools!.map((x) => x.name)).toEqual(['keep_track', 'my_tracks', 'make_tiffin', 'my_tiffins']);
    const said = async (name: string, args: Record<string, unknown> = {}) => (await call(rpc('tools/call', { name, arguments: args }))).result;
    expect((await said('keep_track', { subject: 'Lotte Giants', field: 'baseball' })).content![0]!.text).toBe('tiffin keeps Lotte Giants for this person, daily.');
    expect((await said('keep_track', { subject: 'lotte giants' })).content![0]!.text).toBe('tiffin keeps Lotte Giants for this person, daily. Asked for 2 times.');
    expect((await said('keep_track', { subject: '' })).isError).toBe(true);
    expect((await said('my_tracks')).content![0]!.text).toBe('Lotte Giants (baseball): daily, asked for 2 times');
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

    // The app shows the person which apps they connected.
    expect(await (await browser('/api/connectors')).json()).toEqual({ apps: [{ name: 'Claude', live: true }] });

    // A refresh token works once and is replaced.
    const again = { grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: reg.client_id };
    expect((await app('/oauth/token', { form: again })).status).toBe(200);
    expect((await app('/oauth/token', { form: again })).status).toBe(400);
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
