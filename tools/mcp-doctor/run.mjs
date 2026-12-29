#!/usr/bin/env node
/*
 * The MCP doctor, from outside: tiffin's connector asked, step by step, as an AI app asks it, by the official MCP client
 * (an app that is "connected with no tools" may have refused a list our own code reads happily). It names the first step
 * that fails and what mends it. It publishes nothing; it leaves one test person with one connection.
 * How far one person's own app has come is the page they open: {base}/mcp/doctor (app-shell/src/connector/doctor.ts).
 *
 *   node tools/mcp-doctor/run.mjs --base https://staging.tiffin.club                       (TIFFIN_TEST_KEY)
 *   node tools/mcp-doctor/run.mjs --base https://hermes.tiffin.club --sign-in https://staging.tiffin.club
 *
 * Exit: 0 every step passed, 1 one failed.
 */
import { createRequire } from 'node:module';
import { testSession } from '../mcp-eval/run.mjs';

const need = createRequire(new URL('../../app-shell/package.json', import.meta.url));
const { Client } = need('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = need('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { AjvJsonSchemaValidator } = need('@modelcontextprotocol/sdk/validation/ajv');

const must = (ok, why) => { if (!ok) throw new Error(why); };

/** Each step, in the order an app takes them: what it asks, and what to look at when it fails. Later steps need the ones before. */
export const STEPS = [
  ['documents', 'src/connector/oauth.ts metadata, and the route in routes.ts', async (c) => {
    const get = async (p) => { const r = await fetch(c.base + p); must(r.ok, `${p} answered ${r.status}`); return r.json(); };
    const res = await get('/.well-known/oauth-protected-resource/mcp'), srv = await get('/.well-known/oauth-authorization-server');
    must(res.resource === c.base + '/mcp', `the resource is ${res.resource}, not ${c.base}/mcp: APP_ORIGIN is not this host`);
    must(srv.code_challenge_methods_supported?.includes('S256') && srv.registration_endpoint, 'no S256, or nowhere to register');
  }],
  ['asks to sign in', 'the 401 of mcp.ts: an app starts its sign-in from this header', async (c) => {
    const r = await fetch(c.base + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"initialize"}' });
    must(r.status === 401, `answered ${r.status}, not 401`);
    must(/resource_metadata="https?:/.test(r.headers.get('www-authenticate') ?? ''), 'no resource_metadata in www-authenticate');
  }],
  ['connects', 'register, authorize and token in oauth.ts', async (c) => { c.token = await c.session(); return `may ${c.token.scope}`; }],
  ['renews', 'rotate in oauth.ts: an app whose access runs out is lost without it', async (c) => {
    const r = await fetch(c.base + '/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: c.token.refresh_token, client_id: c.token.client_id }) });
    const t = await r.json(); must(t.access_token, `refused: ${r.status} ${t.error}`); c.token = { ...c.token, ...t };
  }],
  ['says hello', 'initialize in mcp.ts', async (c) => {
    c.client = new Client({ name: 'tiffin-mcp-doctor', version: '1' });
    await c.client.connect(new StreamableHTTPClientTransport(new URL(c.base + '/mcp'), { requestInit: { headers: { authorization: 'Bearer ' + c.token.access_token } } }));
  }],
  ['lists its tools', 'the tool named here, in mcp.ts TOOLS', async (c) => {
    const { tools } = await c.client.listTools(), names = tools.map((t) => t.name), v = new AjvJsonSchemaValidator();
    must(tools.length, 'the list is empty');
    must(new Set(names).size === names.length, 'two tools share a name');
    for (const t of tools) { must(/^[a-zA-Z0-9_-]{1,64}$/.test(t.name), `${t.name}: not a name every app takes`); try { v.getValidator(t.inputSchema); } catch (e) { throw new Error(`${t.name}: its schema does not compile: ${e.message}`); } }
    for (const n of ['publish_page', 'start_page_upload', 'append_page_chunk', 'my_tiffins', 'page_status']) must(names.includes(n), `${n} is not in it`);
    return `${tools.length} tools, ${Math.round(JSON.stringify(tools).length / 1024)} KB`;
  }],
  ['uses one', 'my_tiffins in mcp.ts', async (c) => { const r = await c.client.callTool({ name: 'my_tiffins', arguments: {} }); must(!r.isError, r.content?.[0]?.text); await c.client.close(); }],
];

/** Runs them in order and stops at the first that fails: { ok, steps: [{ name, ok, note }] }. */
export async function examine(base, session) {
  const c = { base, session }, steps = [];
  for (const [name, look, run] of STEPS) {
    try { steps.push({ name, ok: true, note: (await run(c)) ?? '' }); } catch (e) { steps.push({ name, ok: false, note: `${e.message}. Look at: ${look}` }); break; }
  }
  return { ok: steps.every((s) => s.ok), steps };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const base = arg('base', 'https://staging.tiffin.club').replace(/\/$/, ''), at = arg('sign-in', base).replace(/\/$/, '');
  const out = await examine(base, () => testSession(base, process.env.TIFFIN_TEST_KEY ?? '', at));
  console.log(base); for (const s of out.steps) console.log(`${s.ok ? '✓' : '✗'} ${s.name}${s.note ? `: ${s.note}` : ''}`);
  process.exit(out.ok ? 0 : 1);
}
