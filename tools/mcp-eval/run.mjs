#!/usr/bin/env node
/*
 * The MCP eval: the same agent tasks run against tiffin's connector on a twin, each judged by what it answered, so the
 * connector's quality is measured commit by commit (doc 12-22: tool descriptions changed with no way to tell whether
 * agents did better). No model runs here and nothing is spent: each step is the call a careful agent makes
 * (scenarios.mjs). It makes pages in its own test person's Mine and puts them in the Trash when it ends.
 *
 *   node tools/mcp-eval/run.mjs --base https://staging.tiffin.club            signs in as a new test person (TIFFIN_TEST_KEY)
 *   node tools/mcp-eval/run.mjs --base <origin> --token <bearer>             as the person the token stands for (TIFFIN_MCP_TOKEN)
 *   [--only id,id] [--out results.json] [--record docs/evals/mcp/history.jsonl] [--keep]
 *
 * Exit: 0 every scenario passed, 1 one failed, 2 could not connect.
 * Each run writes { at, base, release, passed, total, scenarios: [{ id, pass, ms, metrics, note }] }; --record appends
 * one line of it (without notes) to the history, which is how a change is compared with the runs before it.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { SCENARIOS, answerOf, made } from './scenarios.mjs';

const arg = (k, d = null) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] ?? d : d; };
const flag = (k) => process.argv.includes('--' + k);
const BASE = (arg('base') ?? process.env.TIFFIN_BASE ?? 'https://staging.tiffin.club').replace(/\/$/, '');
const ONLY = arg('only')?.split(',') ?? null;
const TIMEOUT = 180_000;

/** A cookie jar for the test sign-in and the consent screen. */
function jar() {
  const kept = new Map();
  return {
    take(r) { for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(';'); const i = kv.indexOf('='); kept.set(kv.slice(0, i).trim(), kv.slice(i + 1)); } },
    get header() { return [...kept].map(([k, v]) => `${k}=${v}`).join('; '); },
  };
}

/**
 * A bearer for a new test person, as an app gets one: the twin's test sign-in (x-test-key), then the connector's own
 * OAuth, registered, consented and exchanged with PKCE. Production has no test sign-in, so this never reaches it.
 */
export const testBearer = async (base, key) => (await testSession(base, key)).access_token;
/** The whole answer an app gets, with its client_id. `at`: the twin that signs in, where `base` shares its people. */
export async function testSession(base, key, at = base) {
  // x-tiffin: a write to tiffin's own account routes must come from the app (app-shell/src/account/auth.ts).
  const c = jar(), go = async (path, init = {}, on = base) => {
    const r = await fetch(on + path, { redirect: 'manual', ...init, headers: { cookie: c.header, origin: on, 'x-tiffin': '1', ...(init.headers ?? {}) } });
    c.take(r); return r;
  };
  await go('/manifest.webmanifest', {}, at);
  const signed = await go('/auth/test', { method: 'POST', headers: { 'x-test-key': key } }, at);
  if (!signed.ok) throw new Error(`test sign-in: ${signed.status} ${(await signed.text()).slice(0, 120)}`);
  const joined = await go('/api/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }, at);
  if (!joined.ok) throw new Error(`join: ${joined.status} ${(await joined.text()).slice(0, 120)}`);
  const redirect = 'http://127.0.0.1:9/callback';
  const reg = await (await go('/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ client_name: 'tiffin MCP eval', redirect_uris: [redirect] }) })).json();
  const verifier = crypto.randomBytes(32).toString('base64url'), challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const q = new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: redirect, code_challenge: challenge, code_challenge_method: 'S256', state: 'eval' });
  const consent = await (await go('/oauth/authorize?' + q)).text();
  const csrf = consent.match(/name="csrf" value="([^"]+)"/)?.[1];
  if (!csrf) throw new Error('no consent screen: ' + consent.slice(0, 120));
  const form = new URLSearchParams({ csrf, decision: 'allow' });
  for (const s of consent.matchAll(/name="scope" value="([^"]+)"/g)) form.append('scope', s[1]);
  const back = await go('/oauth/authorize', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form });
  const code = new URL(back.headers.get('location') ?? redirect).searchParams.get('code');
  if (!code) throw new Error(`no code: ${back.status}`);
  const tok = await (await go('/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id: reg.client_id, redirect_uri: redirect }) })).json();
  if (!tok.access_token) throw new Error('no token: ' + JSON.stringify(tok).slice(0, 120));
  return { ...tok, client_id: reg.client_id };
}

/** tools/call on the connector, read as an agent reads it, with how long it took. */
export const caller = (base, token, log = []) => async (name, args) => {
  const t0 = Date.now();
  const r = await fetch(base + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: log.length + 1, method: 'tools/call', params: { name, arguments: args } }), signal: AbortSignal.timeout(TIMEOUT) });
  const body = await r.json().catch(() => ({ error: { message: `HTTP ${r.status}` } }));
  const a = answerOf(body);
  log.push({ name, ms: Date.now() - t0, error: a.error });
  return { ...a, ms: Date.now() - t0 };
};

/** A put_url, sent a file whole as curl -T would. */
export const putter = async (url, bytes) => {
  const r = await fetch(url, { method: 'PUT', body: bytes, signal: AbortSignal.timeout(TIMEOUT) });
  return { ok: r.ok, status: r.status, bytes: bytes.length };
};

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** A zip of [path, text] entries, stored (no compression), as a built folder is zipped. */
export function zip(entries) {
  const parts = [], central = [];
  let off = 0;
  for (const [name, text] of entries) {
    const data = Buffer.from(text), n = Buffer.from(name), crc = crc32(data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, n, data); central.push(c, n); off += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]);
}

/** Runs the scenarios in order with one call and one put; what each found, and the pages they made. */
export async function runAll({ call, put = putter, only = null, run = new Date().toISOString().slice(0, 16) }) {
  const ctx = {}, out = [];
  for (const s of SCENARIOS) {
    if (only && !only.includes(s.id)) continue;
    const t0 = Date.now();
    let r;
    try { r = await s.run({ call, put, zip, ctx, run }); } catch (e) { r = { pass: false, metrics: {}, note: 'threw: ' + (e instanceof Error ? e.message : String(e)).slice(0, 200) }; }
    out.push({ id: s.id, what: s.what, pass: Boolean(r.pass), ms: Date.now() - t0, metrics: r.metrics ?? {}, note: r.note ?? '' });
  }
  return { scenarios: out, made: made(ctx) };
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };

if (import.meta.url === `file://${process.argv[1]}`) {
  let token = arg('token') ?? process.env.TIFFIN_MCP_TOKEN;
  try {
    if (!token) {
      const key = process.env.TIFFIN_TEST_KEY;
      if (!key) { console.log('mcp-eval: no TIFFIN_MCP_TOKEN or TIFFIN_TEST_KEY, so nothing was run.'); process.exit(2); }
      token = await testBearer(BASE, key);
    }
  } catch (e) { console.error('mcp-eval: could not connect: ' + e.message); process.exit(2); }
  const call = caller(BASE, token);
  const release = await fetch(BASE + '/api/health').then((r) => (r.ok ? r.json() : null)).then((j) => j?.release ?? null).catch(() => null);
  const { scenarios, made: pages } = await runAll({ call, only: ONLY });
  if (!flag('keep')) for (const id of pages) await call('delete_page', { id }).catch(() => undefined);
  const passed = scenarios.filter((s) => s.pass).length;
  const result = { at: new Date().toISOString(), base: BASE, release, passed, total: scenarios.length, median_ms: median(scenarios.map((s) => s.ms)), scenarios };
  for (const s of scenarios) console.log(`${s.pass ? 'PASS' : 'FAIL'} ${s.id.padEnd(18)} ${String(s.ms).padStart(6)} ms  ${JSON.stringify(s.metrics)}${s.note ? `  ${s.note}` : ''}`);
  console.log(`mcp-eval: ${passed}/${scenarios.length} passed on ${BASE}${release ? ` (${release.slice(0, 7)})` : ''}, median ${result.median_ms} ms`);
  if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(result, null, 2) + '\n');
  if (arg('record')) fs.appendFileSync(arg('record'), JSON.stringify({ ...result, scenarios: scenarios.map(({ note: _n, what: _w, ...s }) => s) }) + '\n');
  process.exit(passed === scenarios.length ? 0 : 1);
}
