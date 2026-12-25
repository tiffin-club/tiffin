import { readdirSync, readFileSync, statSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { consume, handle } from '../src/worker.js';
import { briefOf } from '../src/model/craft.js';
import { PATCH, PATCH_PLAIN, PLAYBOOK, SIGHT, SPEC, WRITE } from '../src/page/make.js';
import { breaks } from '../src/make/inspect.js';
import { patched, patchOf } from '../src/make/mend.js';
import { refusing, specOf, withPictures } from '../src/make/order.js';
import { pageFaults, pageIn } from '../src/make/whole.js';
import { REFERENCES } from '../src/make/refs.js';
import { PHONE } from '../src/make/critic.js';
import { LENS, STACKS } from '../src/make/lens.js';
import { STACK_GUIDE } from '../src/make/stacks.js';
import { METEO } from './assets.js';
import { VISUAL_WAYS } from '../src/model/visual.js';
import { playHeaders, SCRIPT_HOSTS } from '../src/play/serve.js';
import { kitIn } from '../src/page/kit.js';
import { rulesOf, STALE_MS } from '../src/run/runs.js';
import { d1 } from './d1.js';
import { sentTo } from './box.js';

/*
 * A page made from the talk. staging is not a demo: nothing of a page is written in this repository.
 * The talk names the page (its brief) and the tiffin it goes in; the model makes it from that tiffin's brand kit and
 * the playbook, looking the subject up first. It is a run: asked for in one request, made by the queue's consumer,
 * read from its row, so closing the app loses nothing. The person sees each step and, at the end, the link. The page
 * is published into a tiffin of theirs, never into a pile of everything they made.
 */
const ORIGIN = 'https://staging.tiffin.club';
type Env = Record<string, unknown> & { DB: D1Database };

/** An R2 bucket in memory. */
function bucket() {
  const kept = new Map<string, string>();
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, arrayBuffer: async () => new TextEncoder().encode(kept.get(k)!).buffer } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  };
  return { r2: r2 as unknown as R2Bucket, kept };
}

async function signedIn(extra: Record<string, unknown> = {}) {
  const { db, raw } = d1(), { r2, kept } = bucket(), queued: { run: string }[] = [];
  const env: Env = { DB: db, R2: r2, RUNS: { send: async (m: { run: string }) => { queued.push(m); } }, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', ASSETS: { fetch: async () => new Response('app') }, ...extra };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: unknown; header?: boolean; dest?: string } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method === 'POST' && init.header !== false) headers.set('x-tiffin', '1');
    if (init.dest) headers.set('sec-fetch-dest', init.dest);
    const r = await handle(new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body ? { body: JSON.stringify(init.body) } : {}) }), env as never);
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me');
  await go('/auth/test', { method: 'POST' });
  await go('/api/age', { method: 'POST', body: { year: 1990 } });
  await go('/api/join', { method: 'POST', body: {} });
  await go('/api/about', { method: 'POST', body: { topics: ['craft'] } });
  const person = (raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  /** The queue's consumer, as the worker runs it: every run handed on so far. */
  const drain = async (): Promise<void> => { for (const m of queued.splice(0)) await consume(env as never, m); };
  return { env, go, raw, person, kept, queued, drain };
}

/** The model's answer as it streams: each block opened, filled and closed, then how the turn ended. */
type Block = { type: 'text'; text: string } | { type: 'server_tool_use'; id: string; name: string; input: unknown } | { type: 'web_search_tool_result'; tool_use_id: string; content: unknown[] };
function streamed(blocks: Block[], stop = 'end_turn'): Response {
  const ev: unknown[] = [{ type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } }];
  blocks.forEach((b, index) => {
    if (b.type === 'text') {
      ev.push({ type: 'content_block_start', index, content_block: { type: 'text', text: '' } });
      for (let i = 0; i < b.text.length; i += 400) ev.push({ type: 'content_block_delta', index, delta: { type: 'text_delta', text: b.text.slice(i, i + 400) } });
    } else if (b.type === 'server_tool_use') {
      ev.push({ type: 'content_block_start', index, content_block: { ...b, input: {} } });
      ev.push({ type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } });
    } else ev.push({ type: 'content_block_start', index, content_block: b });
    ev.push({ type: 'content_block_stop', index });
  });
  ev.push({ type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null, container: { id: 'cont_1', expires_at: '2026-12-09T01:00:00Z' } }, usage: { output_tokens: 5 } }, { type: 'message_stop' });
  return new Response(ev.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
}
const once = (text: string) => Response.json({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } });
const text = (t: string): Block => ({ type: 'text', text: t });
const search = (query: string): Block => ({ type: 'server_tool_use', id: 'srv_1', name: 'web_search', input: { query } });
const found = (...urls: string[]): Block => ({ type: 'web_search_tool_result', tool_use_id: 'srv_1', content: urls.map((url) => ({ type: 'web_search_result', url, title: 'Popular on ' + new URL(url).hostname, encrypted_content: 'x', page_age: null })) });

const LENSED = JSON.stringify({ expert: 'a knitting-trade analyst', check: [{ fact: 'what Nordic yarn shops stock this winter', found: 'Lopi sold out at two shops' }, { fact: 'a pattern release date', found: null }], tools: [{ tool: 'weather', q: 'Reykjavik' }], judge: 'Start with the Lopi sweater: it is the one thing that sells out.', drop: 'general history of knitting' });
/** The model's calls: `calls` are the page's and the scout's; the lens's own calls, answered with a lens, are kept apart in `calls.lens`, and what tiffin's own code fetched in `calls.world`. */
function net(answer: (n: number, body: Record<string, unknown>) => Response, lens: () => Response = () => streamed([text(LENSED)])) {
  const calls: { url: string; body: Record<string, unknown> }[] = [], lenses: { url: string; body: Record<string, unknown> }[] = [], world: string[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : {};
    const seen = { url: input instanceof Request ? input.url : String(input), body };
    // What tiffin's own code reads for the lens: the geocoder and the forecast, nothing else.
    if (!seen.url.includes('/v1/messages')) {
      world.push(seen.url);
      return seen.url.startsWith('https://nominatim.openstreetmap.org/search?') ? Response.json([{ name: 'Reykjavik', lat: '64.14', lon: '-21.9', address: { country_code: 'is' } }]) : Response.json(METEO);
    }
    if (typeof body.system === 'string' && body.system.startsWith(LENS)) { lenses.push(seen); return lens(); }
    calls.push(seen);
    return answer(calls.length, body);
  });
  return Object.assign(calls, { lens: lenses, world });
}

const KIT = { palette: ['#2B3A55', '#F4EFE6', '#C8553D'], type: { display: 'Fraunces', text: 'Inter' }, motif: 'yarn drawn as a single running line' };
/** A page as a model writes one: its kit, two faces, its own time, a link it looked up and one it did not. */
const page = (title: string, kit: unknown = KIT) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="theme-color" content="#2B3A55">
${kit ? `<script type="application/json" id="tiffin-kit">${JSON.stringify(kit)}</script>` : ''}<style>@keyframes up{from{opacity:0;transform:translateY(8px)}}h1{animation:up .6s cubic-bezier(.22,1,.36,1) .06s both}a{animation:up .6s cubic-bezier(.22,1,.36,1) .12s both}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style></head>
<body><section class="face front"><h1>${title}</h1></section>
<section class="face back"><a href="https://www.ravelry.com/patterns/popular">Popular now</a> <a href="https://evil.example/steal">more</a></section>
<script>var d = 12, t = 0; addEventListener('tiffinseek', function (e) { t = e.detail.t; window.tiffinTime && window.tiffinTime(t, d); });</script></body></html>`;
/** The work order a designer writes for `page(title)`: what that page keeps of it. */
const ORDER = (title: string, pictures: string[] = []) => ({ title, theme: '#2B3A55', palette: ['#2B3A55', '#F4EFE6', '#C8553D'], kit: KIT, front: '0s the yarn draws itself; 8s it knots', touch: 'drag the yarn to pull the knot tight', back: [{ role: 'where to go next', text: 'Popular now', link: 'https://www.ravelry.com/patterns/popular' }], pictures, copy: [title] });
/** The call that gives the work order, as against the one that builds the page. */
const isOrder = (body: Record<string, unknown>): boolean => String(body.system).includes('you do not write the page');
const isPatch = (body: Record<string, unknown>): boolean => String(body.system).startsWith(PATCH);
const SAID = [{ who: 'agent', text: 'I see knitting.' }, { who: 'me', text: 'What people abroad do', tap: true }];
// As the app sends it: the talk with the agent's reply that named the page at its end.
const ASKED = { brief: 'What knitters abroad are making this winter', into: 'Knitting abroad', said: [...SAID, { who: 'agent', text: 'Abroad it is.' }] };

type View = { id: string; state: string; code: string; steps: Record<string, unknown>[]; tiffin: { name: string; fresh: boolean } | null; page: { id: string; title: string; tiffin: string } | null; link: string | null };
/** Asks for a page: the run, as the answer gives it. */
const asked = async (s: { go: (p: string, i?: object) => Promise<Response> }, body: unknown = ASKED): Promise<[number, View]> => { const r = await s.go('/api/runs', { method: 'POST', body }); return [r.status, await r.json() as View]; };
/** A run made to its end by the queue's consumer, as the app then reads it. */
async function made(s: Awaited<ReturnType<typeof signedIn>>, body: unknown = ASKED): Promise<View> {
  const [, v] = await asked(s, body);
  await s.drain();
  return await (await s.go('/api/runs/' + v.id)).json() as View;
}

afterEach(() => vi.unstubAllGlobals());

/** What the first screen's steps answer in a fake C-Side, by step name (src/make/critic.ts PHONE): the rest are null. */
const looked = (o: Record<string, unknown> = {}, errors: string[] = []) => ({ ok: true, errors, outputs: PHONE.names.map((n) => ({ p1: 'S', p2: 'S1', drag: true, p3: 'S2', p4: 'S3', frames: 2, voids: [], ...o })[n] ?? null) });
/** A call that carries a picture: no look is to cost one (the zero-token floor). */
const hasPicture = (c: { body: unknown }): boolean => JSON.stringify(c.body).includes('"type":"image"');

describe('the talk names a page and its tiffin', () => {
  it('a reply that ends on a brief gives the tiffin and the brief apart, and says the rest', () => {
    expect(briefOf('Abroad it is.\n▸ Knitting abroad — What Nordic knitters make this winter')).toEqual({ text: 'Abroad it is.', into: 'Knitting abroad', brief: 'What Nordic knitters make this winter' });
    expect(briefOf('Abroad it is.\n▸ What Nordic knitters make this winter')).toEqual({ text: 'Abroad it is.', brief: 'What Nordic knitters make this winter' });
    expect(briefOf('Just talk.')).toEqual({ text: 'Just talk.' });
    expect(briefOf('Sure.\n▸ ')).toEqual({ text: 'Sure.' });
    expect(briefOf('Sure.\n▸ ' + 'x'.repeat(400)).brief).toHaveLength(300);
  });

  it('the talk knows the person’s tiffins, and answers with what to make and where', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    s.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_aaaaaaaaaaaa', ?, 'ramen nights', 'Ramen nights', 1, 1)").run(s.person);
    const calls = net(() => once('Abroad it is.\n▸ Knitting abroad — What knitters abroad are making this winter'));
    const r = await s.go('/api/talk', { method: 'POST', body: { said: SAID } });
    expect(await r.json()).toEqual({ text: 'Abroad it is.', make: { into: 'Knitting abroad', brief: 'What knitters abroad are making this winter' }, rail: 'house' });
    expect((calls[0]!.body as { messages: { content: string }[] }).messages[0]!.content).toContain('Ramen nights');
  });
});

describe('a brand kit, as a page carries it', () => {
  it('is a palette of colors, two typefaces and a motif; anything else is no kit', () => {
    expect(kitIn(page('A'))).toEqual(KIT);
    expect(kitIn(page('A', null))).toBeNull();
    expect(kitIn(page('A', { ...KIT, palette: ['red', 'url(x)'] }))).toBeNull();
    expect(kitIn(page('A', { ...KIT, type: { display: 'Fraunces</script><script>', text: 'Inter' } }))).toBeNull();
    expect(kitIn(page('A', { ...KIT, motif: 'm'.repeat(400) }))!.motif).toHaveLength(200);
  });
});

describe('making a page is a run', () => {
  // Lounge Fork step 2 (spec 12-11): the twist is a page made into the fork's tiffin on the original as the server
  // reads it from the person's own copy: what the app claims of it never reaches the model, and another's copy is no one's to twist.
  it('a twist is made on the original the server reads from the person’s own fork, and on no one else’s', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const store = { origin: 'https://m.knit.example', host: 'm.knit.example', name: 'KNIT-A', mark: 'KNIT-A', kit: { color: '#b5462f' }, videos: [],
      items: [{ name: 'Silk Mohair 20g', url: 'https://knit.example/p/101', price: 16000, currency: 'KRW', available: true, images: [], scenes: [], colours: [], about: 'Fine, light mohair.' }] };
    s.raw.prepare('INSERT INTO forks (id, person_id, tiffin_id, name, data, made_at, kept_at) VALUES (?, ?, ?, ?, ?, 0, 0)').run('abcdefghijkl', s.person, 'knit-example', 'KNIT-A', JSON.stringify({ ...store, pieces: ['Silk Mohair 20g'] }));
    const calls = net((_n, body) => (isOrder(body) ? streamed([text(JSON.stringify(ORDER('Mohair, for you')))]) : streamed([text(page('Mohair, for you'))])));
    const twist = { brief: 'Silk Mohair 20g, fitted to me', into: 'KNIT-A', from: 'f-abcdefghijkl.1', original: 'made up by the app', said: [] };
    const [status] = await asked(s, twist);
    expect(status).toBe(202);
    const kept = JSON.parse((s.raw.prepare('SELECT asked FROM runs').get() as { asked: string }).asked) as { original: string };
    expect(kept.original).toContain('Silk Mohair 20g');
    expect(kept.original).toContain('16000 KRW');
    expect(kept.original).not.toContain('made up by the app');
    await s.drain();
    expect(JSON.stringify(calls.find((c) => isOrder(c.body))!.body)).toContain('Fine, light mohair.');
    // Not theirs, or no fork at all: nothing is made.
    const other = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    expect(await asked(other, twist)).toEqual([404, { error: 'NOT_FOUND' }]);
    expect(await asked(s, { ...twist, from: 't-knit-example' })).toEqual([404, { error: 'NOT_FOUND' }]);
  });

  it('is only for someone signed in, from the app, with a brief, within the day’s makes, with a model to make it', async () => {
    const { db } = d1();
    const anon = await handle(new Request(ORIGIN + '/api/runs', { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(ASKED) }), { DB: db, APP_ORIGIN: ORIGIN } as never);
    expect(anon.status).toBe(401);
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([text(page('A'))]));
    expect((await s.go('/api/runs', { method: 'POST', body: ASKED, header: false })).status).toBe(403);
    expect((await asked(s, { ...ASKED, brief: '  ' }))[0]).toBe(400);
    s.raw.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 12)').run('make:' + s.person, new Date().toISOString().slice(0, 10));
    expect(await asked(s)).toEqual([429, { error: 'MAKE_LIMIT' }]);
    expect(s.queued).toHaveLength(0);
    expect(calls).toHaveLength(0);
    const none = await signedIn();
    expect(await asked(none)).toEqual([503, { error: 'MODEL_OFF' }]);
  });

  it('answers at once with the run; the queue makes it, each step told on the run, then the link', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net((_n, body) => (isOrder(body) ? streamed([search('nordic knitting winter 2026'), found('https://www.ravelry.com/patterns/popular'), text(JSON.stringify(ORDER('Knitting, this winter')))]) : streamed([text(page('Knitting, this winter'))])));
    const [status, run] = await asked(s);
    expect([status, run.state]).toEqual([202, 'making']);
    expect(run.id).toMatch(/^run_[a-z0-9]{24}$/);
    expect(calls).toHaveLength(0);
    expect(s.queued).toEqual([{ run: run.id, kind: 'make' }]);

    await s.drain();
    const v = await (await s.go('/api/runs/' + run.id)).json() as View;
    expect(v.state).toBe('made');
    expect(v.tiffin).toEqual({ name: 'Knitting abroad', fresh: true });
    expect(v.steps).toContainEqual({ ...{ step: 'search', query: 'nordic knitting winter 2026' }, at: expect.any(Number) });
    expect(v.steps).toContainEqual({ ...{ step: 'read', title: 'Popular on www.ravelry.com', url: 'https://www.ravelry.com/patterns/popular' }, at: expect.any(Number) });
    expect(v.steps.at(-1)).toEqual({ step: 'check', at: expect.any(Number) });
    expect(v.page).toMatchObject({ title: 'Knitting, this winter', tiffin: 'Knitting abroad' });
    expect(v.link).toBe(`${ORIGIN}/?p=${v.page!.id}`);
    // The page is a bundle in its tiffin, which took the first page's kit.
    expect(s.kept.get(`pages/${v.page!.id}/index.html`)).toContain('<h1>Knitting, this winter</h1>');
    expect(JSON.parse((s.raw.prepare('SELECT kit FROM tracks').get() as { kit: string }).kit)).toEqual(KIT);
    // What it was made under, and what it cost tiffin.
    expect((s.raw.prepare('SELECT rules FROM runs').get() as { rules: string }).rules).toBe(await rulesOf(PLAYBOOK));
    // Three calls, each metered: the lens, the work order with the search, then the page built to it.
    expect(s.raw.prepare('SELECT rail, model, tokens_in, tokens_out, searches, cost_micros FROM run_cost').all()).toEqual([
      { rail: 'house', model: 'claude-opus-5-5', tokens_in: 10, tokens_out: 5, searches: 0, cost_micros: 10 * 4 + 5 * 20 },
      { rail: 'house', model: 'claude-opus-5-5', tokens_in: 10, tokens_out: 5, searches: 1, cost_micros: 10 * 4 + 5 * 20 + 10_000 },
      { rail: 'house', model: 'claude-opus-5-5', tokens_in: 10, tokens_out: 5, searches: 0, cost_micros: 10 * 4 + 5 * 20 },
    ]);

    // What the page cost and how fast, summed from that ledger: one row a page, measured by tiffin, read back by its maker alone (src/page/meta.ts).
    const meta = await (await s.go(`/api/pages/${v.page!.id}/meta`)).json() as { firstMs: number; ms: number; costUsd: number; listUsd: number };
    expect(meta).toMatchObject({ source: 'app', run: run.id, models: [], turns: 3, tokens: { in: 30, out: 15, cacheRead: 0, cacheWrite: 0 }, enriched: false, reported: false });
    expect(meta.costUsd).toBeCloseTo((3 * (10 * 4 + 5 * 20) + 10_000) / 1e6, 6);
    expect(meta.listUsd).toBe(meta.costUsd);
    expect(meta.firstMs).toBeGreaterThanOrEqual(0);
    expect(meta.ms).toBeGreaterThanOrEqual(meta.firstMs);
    // The model got the playbook as its instructions; the brief, the talk and the tiffin as fenced material.
    const sent = calls[0]!.body as { system: string; stream: boolean; messages: { content: string }[]; tools: { type: string }[]; cache_control: unknown };
    expect(sent.system.startsWith(PLAYBOOK)).toBe(true);
    // The search loop reads its turn again at each step: what it read already comes from the prompt cache.
    expect(sent.cache_control).toEqual({ type: 'ephemeral' });
    expect(sent.stream).toBe(true);
    expect(sent.tools.map((t) => t.type)).toEqual(['web_search_20260318']);
    expect(sent.messages[0]!.content).toContain('What knitters abroad are making this winter');
    expect(sent.messages[0]!.content).toContain('Them: What people abroad do');
    expect(sent.messages[0]!.content).toContain('You: Abroad it is.');
    expect(sent.messages[0]!.content).toContain('Knitting abroad');
  });

  it('one run at a time: the same tap again is the same run; another ask waits; the app finds its runs again', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([text(page('Knitting, this winter'))]));
    const [, first] = await asked(s);
    const [again, same] = await asked(s);
    expect([again, same.id]).toEqual([202, first.id]);
    expect(await asked(s, { ...ASKED, brief: 'Something else' })).toEqual([409, { error: 'MAKING', run: first.id }]);
    expect(s.queued).toHaveLength(1);
    expect((s.raw.prepare("SELECT n FROM spend WHERE key LIKE 'make:%'").get() as { n: number }).n).toBe(1);
    const runs = await (await s.go('/api/runs')).json() as { runs: View[] };
    expect(runs.runs.map((r) => [r.id, r.state])).toEqual([[first.id, 'making']]);
    // Someone else's run is not theirs to read.
    const other = await signedIn();
    expect((await other.go('/api/runs/' + first.id)).status).toBe(404);
  });

  it('a run whose worker never came back is closed as STALE, and blocks nothing', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([text(page('Knitting, this winter'))]));
    const [, first] = await asked(s);
    s.queued.splice(0);
    s.raw.prepare('UPDATE runs SET started_at = ? WHERE id = ?').run(Date.now() - STALE_MS - 1000, first.id);
    expect(await (await s.go('/api/runs/' + first.id)).json()).toMatchObject({ state: 'failed', code: 'STALE' });
    const [status, next] = await asked(s, { ...ASKED, brief: 'Something else' });
    expect([status, next.id === first.id]).toEqual([202, false]);
  });

  it('stops when the person asks: the model call ends, nothing is kept', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    vi.stubGlobal('fetch', (_: unknown, init: RequestInit = {}) => new Promise((_ok, no) => init.signal?.addEventListener('abort', () => no(new DOMException('aborted', 'AbortError')))));
    const [, run] = await asked(s);
    expect((await s.go(`/api/runs/${run.id}/stop`, { method: 'POST' })).status).toBe(200);
    await s.drain();
    expect(await (await s.go('/api/runs/' + run.id)).json()).toMatchObject({ state: 'stopped', code: 'STOPPED', page: null });
    expect((s.raw.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n).toBe(0);
    expect((s.raw.prepare('SELECT COUNT(*) AS n FROM tracks').get() as { n: number }).n).toBe(0);
  });

  it('a page for a tiffin of theirs joins it, made to its kit; the kit stays the first page’s', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([text(page('Knitting, this winter'))]));
    const first = await made(s);
    const calls = net(() => streamed([text(page('Lopapeysa, row by row', { ...KIT, palette: ['#000000', '#FFFFFF'] }))]));
    const second = await made(s, { ...ASKED, into: 'knitting ABROAD', brief: 'The Icelandic yoke sweater' });
    expect([second.state, second.tiffin, second.page!.tiffin]).toEqual(['made', { name: 'Knitting abroad', fresh: false }, 'Knitting abroad']);
    expect(second.page!.id).not.toBe(first.page!.id);
    const material = (calls[0]!.body as { messages: { content: string }[] }).messages[0]!.content;
    expect(material).toContain('#C8553D');
    expect(material).toContain('Knitting, this winter');
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM tracks').get()).toEqual({ n: 1 });
    expect(JSON.parse((s.raw.prepare('SELECT kit FROM tracks').get() as { kit: string }).kit)).toEqual(KIT);
  });

  // Owner 12-13: feedback on a page changes that page and stays for the next day's keep; it is not a bubble in the talk.
  it('a page asked again (↻) over a page of theirs is made on it, keeps their words in the tiffin\'s alignment, and takes its place', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([text(page('Knitting, this winter'))]));
    const first = await made(s);
    const calls = net(() => streamed([text(page('Knitting, one moving scene'))]));
    const said = [...SAID, { who: 'me', text: '한 화면에 움직이는 장면으로 바꿔줘' }];
    const again = await made(s, { brief: 'one screen, the yarn moving as a scene', into: 'somewhere else', redo: true, open: first.page!.id, said });
    expect(again.state).toBe('made');
    // Into the tiffin of the page it changes, whatever the brief named.
    expect(again.page!.tiffin).toBe('Knitting abroad');
    // Made on the page it changes: its html is the original.
    const material = (calls.find((c) => !isOrder(c.body))!.body as { messages: { content: string }[] }).messages[0]!.content;
    expect(material).toContain('<title>Knitting, this winter</title>');
    // Their words are the tiffin's alignment, on that page, for the keep to read tomorrow.
    expect(s.raw.prepare("SELECT who, text, page_id FROM alignment").all()).toEqual([{ who: 'person', text: '한 화면에 움직이는 장면으로 바꿔줘', page_id: first.page!.id }]);
    // The old page steps aside once the new one is in; the new one stays.
    expect(s.raw.prepare('SELECT id, hidden_at IS NOT NULL AS hidden FROM pages ORDER BY made_at').all()).toEqual([{ id: first.page!.id, hidden: 1 }, { id: again.page!.id, hidden: 0 }]);
  });
  it('a page asked again over a page not theirs, or with nothing open, is an ordinary new page', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([text(page('Knitting, this winter'))]));
    const v = await made(s, { ...ASKED, redo: true, open: 'pg_notmineaaaaaaaaaa' });
    expect(v.state).toBe('made');
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM alignment').get()).toEqual({ n: 0 });
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM pages WHERE hidden_at IS NOT NULL').get()).toEqual({ n: 0 });
  });

  it('plays the page as written, with links only where its search looked', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([found('https://www.ravelry.com/patterns/popular'), text('Here it is:\n```html\n' + page('Knitting, this winter') + '\n```')]));
    const v = await made(s);
    const played = await s.go('/play/' + v.page!.id, { dest: 'iframe' });
    const html = await played.text();
    expect(html).toContain('<h1>Knitting, this winter</h1>');
    expect(html).not.toContain('```');
    expect(html).toContain('https://www.ravelry.com/patterns/popular');
    expect(html).not.toContain('evil.example');
    expect(played.headers.get('content-security-policy')).toContain('sandbox allow-scripts');
    expect((await s.go('/play/' + v.page!.id, { dest: 'document' })).status).toBe(302);
  });

  it('goes on with a turn the search paused, and sends back what it had', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net((n, body) => (n === 1 ? streamed([search('nordic knitting'), found('https://www.ravelry.com/patterns/popular')], 'pause_turn') : isOrder(body) ? streamed([text(JSON.stringify(ORDER('Knitting, this winter')))]) : streamed([text(page('Knitting, this winter'))])));
    expect(await made(s)).toMatchObject({ state: 'made', page: { title: 'Knitting, this winter' } });
    expect(calls).toHaveLength(3);
    const again = calls[1]!.body as { messages: { role: string }[]; container: string };
    expect(again.messages.map((m) => m.role)).toEqual(['user', 'assistant']);
    expect(again.container).toBe('cont_1');
    expect((s.raw.prepare('SELECT COUNT(*) AS n FROM run_cost').get() as { n: number }).n).toBe(3);
  });

  it('is made in two on tiffin\'s key: the largest model gives the work order with the search, the middle one builds the page to it, with no web', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net((_n, body) => streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))]));
    expect(await made(s)).toMatchObject({ state: 'made' });
    const [order, write] = calls.map((c) => c.body as { model: string; system: string; tools?: unknown; output_config: { effort: string }; max_tokens: number; messages: { content: string }[] });
    expect(order).toMatchObject({ model: 'claude-opus-5-5', output_config: { effort: 'medium' } });
    expect(order!.system.startsWith(SPEC)).toBe(true);
    expect(order!.tools).toBeDefined();
    // The builder writes the order out and thinks little (staging 2026-12-11: 150 s of a 198 s build was silent thought).
    expect(write).toMatchObject({ model: 'claude-sonnet-5-5', output_config: { effort: 'low' } });
    expect(write!.system.startsWith(WRITE)).toBe(true);
    expect(write!.tools).toBeUndefined();
    // The order goes to the builder as fenced material, whole; the builder is told to build to it and look nothing up.
    expect(write!.messages[0]!.content).toContain('"palette":["#2B3A55","#F4EFE6","#C8553D"]');
    expect(WRITE).toMatch(/Build the page exactly to it/);
    expect(WRITE).toMatch(/Look nothing up/);
  });

  it('gives the order room to think and still write the whole order, and tells the stages as they start', async () => {
    // Staging 2026-12-10: three orders ran out at 8,000 tokens (thinking counts), came back cut, and each page fell to
    // one long Opus call that was silent for minutes.
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net((_n, body) => streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))]));
    const v = await made(s);
    expect(v).toMatchObject({ state: 'made' });
    expect((calls[0]!.body as { max_tokens: number }).max_tokens).toBeGreaterThanOrEqual(16_000);
    const steps = JSON.parse((s.raw.prepare("SELECT steps FROM runs WHERE kind = 'make'").get() as { steps: string }).steps) as { step: string; stage?: string }[];
    expect(steps.filter((x) => x.step === 'stage').map((x) => x.stage)).toEqual(['design', 'build']);
  });

  it('holds the built page to its order by machine: what it missed goes back to the builder once, and a page that still misses is never kept', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const off = page('Knitting, this winter').replace('#C8553D', '#123456');
    const calls = net((_n, body) => streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : isPatch(body) ? '{"edits":[{"find":"#123456","replace":"#C8553D"}]}' : off)]));
    expect(await made(s)).toMatchObject({ state: 'made', page: { title: 'Knitting, this winter' } });
    // What it missed is fixed by edits to the page it built, not by a page written again.
    expect(calls.map((c) => c.body.model)).toEqual(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-sonnet-5-5']);
    expect(isPatch(calls[2]!.body)).toBe(true);
    expect((calls[2]!.body as { messages: { content: string }[] }).messages[0]!.content).toContain('the palette color #c8553d is used');
    const bad = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const more = net((_n, body) => streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : isPatch(body) ? '{"edits":[{"find":"not on the page","replace":"x"}]}' : off)]));
    expect(await made(bad)).toMatchObject({ state: 'failed', code: 'PAGE_FAILED', page: null });
    // Edits that do not fit send it to a whole build, told its faults; a page still off its order is never kept.
    expect(more.map((c) => isPatch(c.body) ? 'patch' : c.body.model)).toEqual(['claude-opus-5-5', 'claude-sonnet-5-5', 'patch', 'claude-sonnet-5-5']);
    expect((bad.raw.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n).toBe(0);
  });

  it('keeps on the run where its page was refused and what for: the last build\'s faults, not the build before it', async () => {
    // Staging 2026-12-17: seven PAGE_FAILED in a row said nothing of where, and the fault a run ended on was the first
    // build's ("not whole") while the whole build after it had been refused for something else.
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const off = page('Knitting, this winter').replace('#C8553D', '#123456');
    let builds = 0;
    net((_n, body) => streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : builds++ ? off : off.replace(/tiffinTime/g, 'clock'))]));
    expect(await made(s)).toMatchObject({ state: 'failed', code: 'PAGE_FAILED', page: null });
    const steps = JSON.parse((s.raw.prepare("SELECT steps FROM runs WHERE kind = 'make'").get() as { steps: string }).steps) as { step: string; where?: string; faults?: string[] }[];
    const refused = steps.findLast((x) => x.step === 'refused')!;
    expect(refused).toMatchObject({ where: 'order' });
    expect(refused.faults!.join(' ')).toMatch(/the palette color #c8553d is used/);
    expect(refused.faults!.join(' ')).not.toMatch(/tiffinTime/);
  });

  it('is made in one call, as before, where the work order does not come back whole', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net((_n, body) => streamed([text(isOrder(body) ? 'I could not decide.' : page('Knitting, this winter'))]));
    expect(await made(s)).toMatchObject({ state: 'made' });
    expect(calls.map((c) => c.body.model)).toEqual(['claude-opus-5-5', 'claude-opus-5-5']);
    expect((calls[1]!.body as { tools?: unknown }).tools).toBeDefined();
  });

  // The front stage's floor (src/make/stage.ts) holds the one-call page too: told what it broke, it is written again once.
  it('a page made in one call is played in C-Side too: what the look measured is mended by edits to it, and the page is kept as edited', async () => {
    let n = 0;
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => ((await sentTo(init)).page
      ? Response.json({ outs: [looked({ mback: n++ ? [] : [['no-size', 'canvas#scene, 0×0 at 0,96']] })] }) : Response.json({ outs: [] })) } as unknown as Fetcher;
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE });
    const calls = net((_n, body) => (body.model === 'claude-haiku-5-5' ? streamed([text('none')])
      : String(body.system).startsWith(PATCH_PLAIN) ? streamed([text('{"edits":[{"find":"<h1>Knitting, this winter</h1>","replace":"<h1 style=\\"margin-top:96px\\">Knitting, this winter</h1>"}]}')])
      : streamed([text(isOrder(body) ? 'I could not decide.' : page('Knitting, this winter'))])));
    const v = await made(s);
    expect(v).toMatchObject({ state: 'made' });
    const fix = calls.find((c) => String(c.body.system).startsWith(PATCH_PLAIN))!.body as { messages: { content: string }[] };
    expect(fix.messages[0]!.content).toContain('an element with no size: canvas#scene, 0×0 at 0,96');
    expect(fix.messages[0]!.content).not.toContain('"spec"');
    expect(calls.filter(hasPicture)).toEqual([]);
    expect(s.kept.get(`pages/${v.page!.id}/index.html`)).toContain('margin-top:96px');
    const steps = JSON.parse((s.raw.prepare('SELECT steps FROM runs WHERE id = ?').get(v.id) as { steps: string }).steps) as { stage?: string }[];
    expect(steps.map((x) => x.stage)).toContain('look');
  });

  it('a page made in one call that the look finds throwing is not kept', async () => {
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => ((await sentTo(init)).page
      ? Response.json({ outs: [looked({}, ['ReferenceError: THREE is not defined'])] }) : Response.json({ outs: [] })) } as unknown as Fetcher;
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE });
    net((_n, body) => (body.model === 'claude-haiku-5-5' ? streamed([text('none')])
      : String(body.system).startsWith(PATCH_PLAIN) ? streamed([text('{"edits":[]}')])
      : streamed([text(isOrder(body) ? 'I could not decide.' : page('Knitting, this winter'))])));
    expect(await made(s)).toMatchObject({ state: 'failed', code: 'PAGE_FAILED' });
  });

  it('a page made in one call that breaks the stage floor is written again once, told what it broke; one that still breaks is not kept', async () => {
    const linear = (title: string) => page(title).replace('</head>', '<style>@keyframes up{from{opacity:0;transform:translateY(8px)}}h1{animation:up 1s linear both .06s}h2{animation-delay:.12s}@media (prefers-reduced-motion:reduce){h1{animation:none}}</style></head>');
    const eased = (title: string) => linear(title).replace('1s linear both', '1s cubic-bezier(.22,1,.36,1) both');
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net((_n, body) => streamed([text(isOrder(body) ? 'I could not decide.' : String((body as { messages: { content: string }[] }).messages[0]!.content).includes('no linear timing') ? eased('Knitting, this winter') : linear('Knitting, this winter'))]));
    expect(await made(s)).toMatchObject({ state: 'made' });
    expect(calls).toHaveLength(3);
    expect(String((calls[2]!.body as { system: string }).system).startsWith(PLAYBOOK)).toBe(true);
    expect((calls[2]!.body as { tools?: unknown }).tools).toBeUndefined();
    const still = signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net((_n, body) => streamed([text(isOrder(body) ? 'I could not decide.' : linear('Knitting, this winter'))]));
    expect(await made(await still)).toMatchObject({ state: 'failed', code: 'PAGE_FAILED' });
  });

  it('a fixer\'s edits are applied in order, each found once in the page as the edits before it leave it, and the page must stay whole', () => {
    // Staging 2026-12-11: a fix written as a whole page again took 235 s of the 540 s; a fix is now edits to the page.
    const h = page('Knitting');
    const edit = (...edits: [string, string][]) => JSON.stringify({ edits: edits.map(([find, replace]) => ({ find, replace })) });
    expect(patched(h, edit(['<h1>Knitting</h1>', '<h1>Knitting, again</h1>'], ['again</h1>', 'again!</h1>']))).toContain('<h1>Knitting, again!</h1>');
    expect(patched(h, 'Here are the edits:\n' + edit(['<h1>Knitting</h1>', '<h1>K</h1>']))).toContain('<h1>K</h1>');
    expect(patched(h, edit(['not on the page', 'x']))).toBeNull();
    expect(patched(h, edit(['section', 'div']))).toBeNull();
    expect(patched(h, edit(['</html>', '']))).toBeNull();
    expect(patched(h, '{"edits":[]}')).toBeNull();
    expect(patched(h, page('Knitting'))).toBeNull();
    expect(PATCH).toMatch(/Change only what the faults name/);
  });

  it('says why a fixer\'s edits do not fit: the answer, the edit and its find, or what the edited page lacks', () => {
    // Staging 2026-12-11: a critic's fix was edits that did not fit, and the log said nothing of why.
    const h = page('Knitting');
    const edit = (find: string, replace = 'x') => JSON.stringify({ edits: [{ find: '<h1>', replace: '<h1>' }, { find, replace }] });
    expect(patchOf(h, 'I fixed the title.')).toEqual({ why: 'the answer is not JSON: "I fixed the title."' });
    expect(patchOf(h, '{"edits":[]}')).toEqual({ why: 'the answer has no edits' });
    expect(patchOf(h, edit('not on the page'))).toEqual({ why: 'edit 2\'s find is on the page 0 times, not once: "not on the page"' });
    expect(patchOf(h, edit('section'))).toEqual({ why: 'edit 2\'s find is on the page 4 times, not once: "section"' });
    expect(patchOf(h, edit('</html>', ''))).toEqual({ why: expect.stringMatching(/^the edited page is not whole: .*<\/html>/) });
  });

  it('logs each fix: where it was, why the edits did not hold, and how the whole build after went', async () => {
    const logs: string[] = [];
    const warn = vi.spyOn(console, 'error').mockImplementation((l: unknown) => { logs.push(String(l)); });
    try {
      const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
      const off = page('Knitting, this winter').replace('#C8553D', '#123456');
      net((_n, body) => streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : isPatch(body) ? '{"edits":[{"find":"not on the page","replace":"x"}]}' : off)]));
      await made(s);
    } finally { warn.mockRestore(); }
    const patch = logs.map((l) => { try { return JSON.parse(l) as Record<string, unknown>; } catch { return null; } }).find((l) => l?.event === 'page.patch');
    expect(patch).toMatchObject({ level: 'warn', ok: false, at: 'order', model: expect.any(String), why: 'edit 1\'s find is on the page 0 times, not once: "not on the page"', rebuilt: expect.stringMatching(/^off its order: the palette color #c8553d is used/) });
  });

  it('a fact line is on the page when its words are, in its text or drawn by its script', () => {
    // Staging 2026-12-10, a 3D page of the planets: every speed was on the page, drawn by script or split by markup, and
    // the page was failed twice for "수성 47.4 km/s" not being on it word for word.
    const spec = { ...specOf(JSON.stringify({ ...ORDER('Planets'), copy: ['수성 47.4 km/s', '지구 29.8 km/s'] }))!, palette: [], back: [], pictures: [] };
    const shell = (body: string): string => `<!doctype html><html><head><title>Planets</title><meta name="theme-color" content="#2B3A55"></head><body>${body}</body></html>`;
    expect(breaks(spec, shell('<p><b>수성</b>47.4 km/s</p><p>지구 <span>29.8</span>&nbsp;km/s</p>'))).toEqual([]);
    expect(breaks(spec, shell("<canvas></canvas><script>const P=[{n:'수성',v:47.4},{n:'지구',v:29.8}];label.textContent=p.n+' '+p.v+' km/s';</script>"))).toEqual([]);
    expect(breaks(spec, shell('<p>수성 47.9 km/s</p><p>지구 29.8 km/s</p>'))).toEqual(['the line "수성 47.4 km/s" is on the page word for word']);
  });

  it('a line of figures is on the page when its figures are, at the line\'s precision, and its words', () => {
    // Staging 2026-12-11: "수성 47.4 km/s · 88.0일 · 이심률 0.206 · 57.9 (10^6 km)" was drawn by script from its data
    // (toFixed, 10⁶), and the page was failed for not holding the line word for word.
    const line = '수성 47.4 km/s · 88.0일 · 이심률 0.206 · 57.9 (10^6 km)';
    const spec = { ...specOf(JSON.stringify({ ...ORDER('Planets'), copy: [line] }))!, palette: [], back: [], pictures: [] };
    const shell = (body: string): string => `<!doctype html><html><head><title>Planets</title><meta name="theme-color" content="#2B3A55"></head><body>${body}</body></html>`;
    const drawn = (v: string, d: string, e: string, a: string): string => shell(`<script>const P=[{n:'수성',v:${v},d:${d},e:${e},a:${a}}];el.textContent=p.n+' '+p.v+' km/s · '+p.d.toFixed(1)+'일 · 이심률 '+p.e+' · '+p.a+' (10⁶ km)';</script>`);
    expect(breaks(spec, drawn('47.4', '87.97', '0.2056', '57.9'))).toEqual([]);
    expect(breaks(spec, shell('<p>수성 47.4 km/s · 88.0일 · 이심률 0.206 · 57.9 (10^6 km)</p>'))).toEqual([]);
    // A figure that is not there, or not at the line's precision, still fails it; so does a word that is not there.
    expect(breaks(spec, drawn('47.9', '87.97', '0.2056', '57.9'))).toHaveLength(1);
    expect(breaks(spec, drawn('47.4', '87.97', '0.31', '57.9'))).toHaveLength(1);
    expect(breaks(spec, drawn('47.4', '87.97', '0.2056', '57.9').replace('이심률', 'ecc'))).toHaveLength(1);
  });

  it('reads a picture of the order as its file, whatever the order wrote after it', () => {
    // Staging 2026-12-11: the order wrote "assets/web-1.jpg: 앞면 15~18초, 가운데에 크게…" and the page that showed
    // assets/web-1.jpg was failed for not holding that whole sentence.
    const spec = specOf(JSON.stringify({ ...ORDER('Planets'), pictures: ["assets/web-1.jpg: 앞면 15~18초, 가운데에 크게(좌우 24px 여백), 캡션 '행성들의 모습'", 'assets/web-2.jpg', 'a photo of Mars'] }))!;
    expect(spec.pictures).toEqual(['assets/web-1.jpg', 'assets/web-2.jpg']);
  });

  it('says which part of a whole page an answer is missing, and takes the faces in either order of their classes', () => {
    // Staging 2026-12-11: a 3D page was failed twice as "not one whole html document", which told the builder nothing.
    const doc = (body: string): string => `<!doctype html><html><head><title>x</title></head><body>${body}<script>window.tiffinTime&&tiffinTime(0,12)</script></body></html>`;
    expect(pageIn(doc('<section class="front face"></section><section class="back face"></section>'))).not.toBeNull();
    // Owner 12-15: one face is a whole page; a scene needs no face class at all.
    expect(pageFaults(doc('<section class="face front"></section>'))).toEqual([]);
    expect(pageFaults(doc('<main class="scene"><canvas></canvas></main>'))).toEqual([]);
    expect(pageFaults(doc('<section class="face front"></section><section class="face back"></section>').replace(/tiffinTime/g, 'x'))).toEqual(['the page calls window.tiffinTime(t, d) every frame, itself or through the kit\'s tk.scrub']);
    expect(pageFaults('<!doctype html><html><body><section class="face front">')).toEqual(['the answer is one whole html document, from <!doctype html> to </html>']);
  });

  it('takes a page whose clock is the kit\'s tk.scrub as keeping its own time, and not one that only links the kit', () => {
    // Staging 2026-12-17: seven makes in a row failed as "not whole" before any look: the builder ran its clock on tk.scrub,
    // as the kit note tells it, and the page never spelled tiffinTime itself.
    const kit = (script: string): string => `<!doctype html><html><head><title>x</title><script src="/assets/tiffin-kit.js"></script></head><body><section class="face front"></section><script>${script}</script></body></html>`;
    expect(pageFaults(kit('tk.scrub(12, (t) => draw(t));'))).toEqual([]);
    expect(pageIn(kit('const c = tk.scrub (8, draw, { rate: 1 });'))).not.toBeNull();
    expect(pageFaults(kit('tk.spring.at(0, { from: 0, to: 1 });'))).toHaveLength(1);
    // tk.scrub with no kit linked runs nothing.
    expect(pageFaults(kit('tk.scrub(12, draw);').replace('<script src="/assets/tiffin-kit.js"></script>', ''))).toHaveLength(1);
  });

  it('reads a work order only when it is whole, and says what a page keeps of it', () => {
    const o = JSON.stringify(ORDER('Knitting, this winter', ['assets/web-1.jpg']));
    expect(specOf('Here: ' + o)).toMatchObject({ title: 'Knitting, this winter', theme: '#2B3A55', palette: ['#2b3a55', '#f4efe6', '#c8553d'] });
    for (const bad of ['', 'no json', '{}', JSON.stringify({ ...ORDER('x'), palette: ['#fff'] }), JSON.stringify({ ...ORDER('x'), theme: 'blue' }), JSON.stringify({ ...ORDER('x'), back: [] })]) expect(specOf(bad)).toBeNull();
    // A link that is not https is not kept in the order.
    expect(specOf(JSON.stringify({ ...ORDER('x'), back: [{ role: 'r', text: 't', link: 'http://a.example' }] }))!.back[0]!.link).toBeNull();
    const spec = specOf(o)!;
    const html = page('Knitting, this winter').replace('<h1>', '<img src="assets/web-1.jpg"><h1>');
    expect(breaks(spec, html)).toEqual([]);
    // Motion without a way to calm it is sent back to the builder: someone who asked their phone for less motion is shown the end at once.
    const moving = html.replace(/@media \(prefers-reduced-motion:reduce\)\{\*\{animation:none!important\}\}/, '').replace('</body>', '<script>requestAnimationFrame(function f(){requestAnimationFrame(f)})</script></body>');
    expect(breaks(spec, moving)).toEqual(['the page moves, so it has a prefers-reduced-motion rule that shows the final state at once']);
    expect(breaks(spec, moving.replace('</head>', '<style>@media (prefers-reduced-motion: reduce){*{animation:none}}</style></head>'))).toEqual([]);
    expect(PLAYBOOK).toMatch(/prefers-reduced-motion/);
    expect(breaks(spec, html.replace('assets/web-1.jpg', 'x.jpg'))).toContain('the picture assets/web-1.jpg is shown');
    expect(breaks(spec, html.replace('ravelry.com/patterns/popular', 'ravelry.com/other'))).toContain('the link https://www.ravelry.com/patterns/popular is on the page');
    expect(breaks(spec, html.replace('<meta name="theme-color" content="#2B3A55">', ''))).toContain('theme-color is #2B3A55');
    expect(breaks(spec, html.replace('<title>Knitting, this winter</title>', '<title>Other</title>'))).toContain('the <title> is "Knitting, this winter"');
    expect(breaks({ ...spec, copy: ['Cast on at the weekend'] }, html)).toEqual(['the line "Cast on at the weekend" is on the page word for word']);
    expect(breaks({ ...spec, copy: ['Knitting,   THIS winter'] }, html)).toEqual([]);
  });

  it('never stands in for a page: no page, nothing kept, no empty tiffin', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    for (const said of ['I could not find enough on that.', '<!doctype html><html><body><h1>One face</h1></body></html>']) {
      net(() => streamed([text(said)]));
      expect(await made(s)).toMatchObject({ state: 'failed', code: 'PAGE_FAILED', page: null });
    }
    expect((s.raw.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n).toBe(0);
    expect((s.raw.prepare('SELECT COUNT(*) AS n FROM tracks').get() as { n: number }).n).toBe(0);
  });
});

/*
 * The in-app E2E the owner asked for (12-09): a person says, in the app's talk, that they want something followed
 * every day; the agent agrees (⊕), and tiffin makes that tiffin as a run: its sources found and proven, the upkeep
 * agreed, the first page; from then on the keeper keeps it every day, with no other app in between.
 */
describe('a tiffin kept from the talk, every day, in the app alone', () => {
  const TODAY = new Date().toISOString().slice(0, 10);
  let RSS = '<rss><channel><item><title>UCP adds agent checkout for EU merchants</title><link>https://news.google.com/a/ucp</link><pubDate>Tue, 08 Dec 2026 09:00:00 GMT</pubDate></item></channel></rss>';
  const KIT = { ground: '#101418', surface: '#EEF2F5', ink: '#EEF2F5', accent: '#3FA7FF', accentSoft: '#16283A', fontDisplay: 'Inter', badgeLabel: 'SEMI', crestUrl: null };
  const TODAYS = { kit: KIT, lede: 'Arizona fab 2 starts volume production', context: 'TSMC says the second Arizona fab is shipping N3 wafers.', since: 'first', parts: ['design', 'foundry', 'packaging', 'equipment'] };
  const item = (title: string) => ({ title, why: 'It decides how your agent pays abroad.', source: 'https://news.google.com/a/ucp', at: TODAY, area: 'foundry' });
  const FIRST = { title: 'Agent shopping protocols', subtitle: 'What moved today', html: '<!doctype html><html><head></head><body><div class="face back"><button onclick="more()">More</button></div><script>function more(){}</script></body></html>', data: { ...TODAYS, asOf: TODAY, items: [item('UCP adds agent checkout for EU merchants'), item('ACP opens to Etsy sellers'), item('AP2 mandates reach Visa')] } };

  /** The web and the model, as the talk, the maker and the keeper each ask them. */
  function world() {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.startsWith('https://news.google.com/rss/search')) { asked.push('news'); return new Response(RSS, { headers: { 'content-type': 'application/rss+xml' } }); }
      if (!url.includes('/v1/messages')) return new Response('', { status: 404 });
      const body = JSON.stringify(typeof init.body === 'string' ? JSON.parse(init.body) : {});
      if (body.includes('You are the tiffin agent')) { asked.push('talk'); return once('I’ll follow the agent shopping protocols for you, every morning.\n⊕ tracking: agent shopping protocols'); }
      if (body.includes('You find sources for a tiffin')) { asked.push('find'); return once('{"sources":[]}'); }
      if (body.includes('desk writer')) { asked.push('make'); return streamed([text(JSON.stringify(FIRST))]); }
      if (body.includes('desk editor')) { asked.push('pick'); return once('{"events":[]}'); }
      if (body.includes('tiffin\'s keeper')) { asked.push('keep'); return streamed([text('{"pages":[],"add":null,"ask":null}')]); }
      return new Response('', { status: 500 });
    });
    return asked;
  }

  it('talk → run → a tiffin with proven sources and a daily upkeep → kept the next day by the keeper', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const heard = world();
    const said = [{ who: 'me', text: 'Every day, bring me what moves in the agent shopping protocols worldwide' }];
    const talked = await (await s.go('/api/talk', { method: 'POST', body: { said } })).json() as { make: unknown };
    expect(talked.make).toEqual({ keep: { character: 'tracking', subject: 'agent shopping protocols' } });

    // The app hands what the talk asked straight to a run, as it does a page.
    const [status, run] = await asked(s, { ...talked.make as object, said });
    expect(status).toBe(202);
    await s.drain();
    const v = await (await s.go('/api/runs/' + run.id)).json() as View;
    expect(v).toMatchObject({ state: 'made', tiffin: { name: 'agent shopping protocols', fresh: true }, page: { title: 'Agent shopping protocols' } });
    expect(v.steps.map((x) => x.step)).toEqual(expect.arrayContaining(['read', 'write', 'check']));
    const t = s.raw.prepare('SELECT id, cadence, upkeep, kept_by, kept_at FROM tracks').get() as { id: string; cadence: string; upkeep: string; kept_by: string; kept_at: number };
    expect(t).toMatchObject({ cadence: 'daily', kept_by: 'tiffin' });
    expect(JSON.parse(t.upkeep)).toMatchObject({ character: 'tracking', sources: [{ kind: 'feed', url: expect.stringContaining('news.google.com/rss/search?q=agent%20shopping%20protocols') }] });

    // Not again today; the next day the cron hands it to the keeper, which reads its sources and keeps it.
    const { queueDue } = await import('../src/keep/keeper.js');
    expect(await queueDue(s.env as never, t.kept_at + 3600_000)).toEqual([]);
    // Overnight the feed moved: one new item.
    RSS = RSS.replace('<channel>', '<channel><item><title>AP2 v1.1 lands</title><link>https://news.google.com/a/ap2</link><pubDate>Wed, 09 Dec 2026 07:00:00 GMT</pubDate></item>');
    const sent = await queueDue(s.env as never, t.kept_at + 24 * 3600_000 + 1);
    expect(sent).toHaveLength(1);
    await s.drain();
    expect(s.raw.prepare('SELECT kind, state, track_id FROM runs WHERE id = ?').get(sent[0]!)).toEqual({ kind: 'keep', state: 'made', track_id: t.id });
    expect(heard.slice(0, 1)).toEqual(['talk']);
    expect(heard).toContain('make');
    expect(heard.at(-1)).toBe('keep');
  });

  it('a tiffin kept from a Korean talk has its page in Korean, whatever language the browser asks for', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    world();
    const said = [{ who: 'me', text: '매일 에이전트 쇼핑 프로토콜 소식을 가져다줘' }];
    const [status, run] = await asked(s, { keep: { character: 'tracking', subject: 'agent shopping protocols' }, said });
    expect(status).toBe(202);
    await s.drain();
    const v = await (await s.go('/api/runs/' + run.id)).json() as View;
    expect(s.kept.get(`pages/${v.page!.id}/index.html`)).toContain('<html lang="ko">');
  });

  it('asks only for the two sorts it can keep, about something', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    expect((await asked(s, { keep: { character: 'shopping', subject: 'shoes' } }))[0]).toBe(400);
    expect((await asked(s, { keep: { character: 'tracking', subject: ' ' } }))[0]).toBe(400);
  });
});

describe('a page from what the person gives (an album page made elsewhere had no way in from the app)', () => {
  const b64 = (s: string) => Buffer.from(s).toString('base64');
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64');
  const ALBUM = `<!doctype html><html><head><title>Day01 · Soft Stone Morning</title><meta name="theme-color" content="#1b1a17"></head><body><img src="data:image/jpeg;base64,${JPEG}"><a href="https://suno.com/playlist/x">Playlist</a><p>secret liner notes</p></body></html>`;
  const own = { brief: 'Day01 · Soft Stone Morning, their own page', into: 'Music editions', said: [{ who: 'me', text: 'Put this in tiffin', att: 1 }], files: [{ type: 'text/html', name: 'day01.html', data: b64(ALBUM) }] };

  it('the talk names their page by its title and never sends it to the model', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => once('Your album goes in as it is.\n▸ Music editions — Day01 · Soft Stone Morning, their own page'));
    const r = await s.go('/api/talk', { method: 'POST', body: { said: own.said, files: own.files } });
    expect(await r.json()).toMatchObject({ make: { into: 'Music editions', brief: 'Day01 · Soft Stone Morning, their own page' } });
    const sent = JSON.stringify(calls[0]!.body);
    expect(sent).toContain('day01.html: Day01 · Soft Stone Morning');
    expect(sent).not.toContain('secret liner notes');
    expect(sent).not.toContain(b64(ALBUM).slice(0, 40));
  });

  it('their own page goes in as it is: no model, inline pictures become its files, what was held is let go', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([text(page('never'))]));
    const v = await made(s, own);
    expect(v).toMatchObject({ state: 'made', page: { title: 'Day01 · Soft Stone Morning', tiffin: 'Music editions' } });
    expect(calls).toHaveLength(0);
    const html = s.kept.get(`pages/${v.page!.id}/index.html`)!;
    expect(html).toContain('<img src="assets/inline-1.jpg">');
    expect(html).toContain('secret liner notes');
    expect([...s.kept.keys()].filter((k) => k.startsWith('runs/'))).toEqual([]);
  });

  it('their page is refused where a tap would do nothing, and nothing is kept', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([text(page('never'))]));
    const v = await made(s, { ...own, files: [{ type: 'text/html', name: 'x.html', data: b64('<!doctype html><button onclick="play()">Play</button>') }] });
    expect(v).toMatchObject({ state: 'failed', code: 'CHECK_FAILED', page: null });
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
  });

  // Owner 12-16: their own page goes through the five gates (src/make/verdict.ts) as every other page does; one that
  // throws as it plays is not kept, and the run says the screen check failed with what the gate said.
  it('their page that throws as it plays fails G2, is not kept, and the run says why', async () => {
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => sentTo(init).then(({ page }) => (page
      ? Response.json({ outs: [looked({}, page.includes('boom') ? ["TypeError: Cannot read properties of null (reading 'boom')"] : [])] }) : Response.json({ outs: [] }))) } as unknown as Fetcher;
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE });
    net(() => streamed([text(page('never'))]));
    const v = await made(s, { ...own, files: [{ type: 'text/html', name: 'x.html', data: b64(ALBUM.replace('</body>', '<script>null.boom()</script></body>')) }] });
    expect(v).toMatchObject({ state: 'failed', code: 'PAGE_FAILED', page: null });
    const said = JSON.parse((s.raw.prepare("SELECT steps FROM runs WHERE kind = 'make' ORDER BY started_at DESC LIMIT 1").get() as { steps: string }).steps) as { step: string; where?: string; faults?: string[] }[];
    expect(said.findLast((x) => x.step === 'refused')).toMatchObject({ where: 'publish', faults: [expect.stringMatching(/boom/)] });
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
    const ok = await made(s, own);
    expect(ok).toMatchObject({ state: 'made' });
  });

  // #558: a 6.58 MB page was taken into the talk, then refused at publishing as "did not pass its screen check".
  it('a page of 6.6 MB goes in whole; one over 10 MB is refused at the door', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([text(page('never'))]));
    const big = ALBUM.replace('</body>', `<!-- ${'x'.repeat(6_600_000)} --></body>`);
    expect(await made(s, { ...own, files: [{ type: 'text/html', name: 'big.html', data: b64(big) }] })).toMatchObject({ state: 'made' });
    const over = ALBUM.replace('</body>', `<!-- ${'x'.repeat(10_000_001)} --></body>`);
    expect(await asked(s, { ...own, files: [{ type: 'text/html', name: 'over.html', data: b64(over) }] })).toEqual([400, { error: 'FILE_REFUSED' }]);
  });

  // Spec 12-16 (HTML upload hardening): the page could never load such a script when it plays (CSP), so it is refused
  // at the door with the reason, not kept to play broken.
  it('their page is refused, saying why, when it loads a script from a site the page may not reach', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([text(page('never'))]));
    const v = await made(s, { ...own, files: [{ type: 'text/html', name: 'x.html', data: b64(ALBUM.replace('</head>', '<script src="https://cdn.tracker.example/t.js"></script></head>')) }] });
    expect(v).toMatchObject({ state: 'failed', code: 'SCRIPT_HOST', page: null });
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
    const ok = await made(s, { ...own, files: [{ type: 'text/html', name: 'y.html', data: b64(ALBUM.replace('</head>', '<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script><script src="/assets/tiffin-kit.js"></script></head>')) }] });
    expect(ok).toMatchObject({ state: 'made' });
    // and it plays showing no picture or sound from the web: only its own files (no tracking pixel, no hotlink)
    const csp = (await s.go(`/play/${ok.page!.id}`, { dest: 'iframe' })).headers.get('content-security-policy')!;
    for (const d of ['img-src', 'media-src']) expect(csp.split('; ').find((x) => x.startsWith(d))).toMatch(new RegExp(`^${d} data: blob: https://[^ ]+/play/${ok.page!.id}/$`));
  });

  it('from their photos, the model sees them and the page shows them as its own files', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([text(page('Morning walk').replace('<h1>', '<img src="assets/photo-1.jpg"><h1>'))]));
    const v = await made(s, { brief: 'A page of their morning walk', into: 'Walks', said: SAID, files: [{ type: 'image/jpeg', name: 'a.jpg', data: JPEG }] });
    expect(v).toMatchObject({ state: 'made', page: { title: 'Morning walk' } });
    const content = (calls[0]!.body as { messages: { content: { type: string; text?: string }[] }[] }).messages[0]!.content;
    expect(content[0]!.type).toBe('image');
    expect(content.at(-1)!.text).toContain('assets/photo-1.jpg');
    expect(s.kept.has(`pages/${v.page!.id}/assets/photo-1.jpg`)).toBe(true);
  });

  it('on staging the scout finds pages on the cheap family, C-Side captures their photographs, and the page shows them as its own files', async () => {
    const asked_: { url: string; body: Record<string, any> }[] = [];
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => { asked_.push({ url: 'cside', body: JSON.parse(String(init.body)) }); return Response.json({ outs: [{ ok: true, outputs: [[{ src: 'https://f1.example/a.jpg', alt: 'Kimi Antonelli, Mercedes', w: 1600, h: 900, type: 'image/jpeg', b64: btoa('JPEGDATA') }, { src: 'https://f1.example/unused.jpg', alt: 'Unused', w: 800, h: 600, type: 'image/jpeg', b64: btoa('OTHER') }]] }] }); } } as unknown as Fetcher;
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE });
    const calls = net((n, body) => (body.model === 'claude-haiku-5-5'
      ? streamed([search('f1 miami 2026 results'), found('https://f1.example/miami'), text('The F1 site and a press gallery.')])
      : isOrder(body) ? streamed([text(JSON.stringify(ORDER('Miami, lap by lap', ['assets/web-1.jpg'])))])
      : streamed([text(page('Miami, lap by lap').replace('<h1>', '<img src="assets/web-1.jpg"><h1>'))])));
    const v = await made(s, { brief: 'F1 Miami fastest laps', into: 'F1', said: SAID });
    expect(v).toMatchObject({ state: 'made', page: { title: 'Miami, lap by lap' } });
    // The scout ran first, on Haiku; then the largest model gave the work order, and the middle one built the page.
    expect(calls.map((c) => c.body.model)).toEqual(['claude-haiku-5-5', 'claude-opus-5-5', 'claude-sonnet-5-5']);
    expect(asked_.flatMap((a) => a.body.loads).find((l: { url: string }) => l.url === 'https://f1.example/miami')).toMatchObject({ net: 'open' });
    // The maker is told what it may show, by file, with what each shows and where from.
    const material = (calls[1]!.body as { messages: { content: string }[] }).messages[0]!.content;
    expect(material).toContain('assets/web-1.jpg: Kimi Antonelli, Mercedes (1600x900, from f1.example)');
    // Only the picture the page names is kept, and it is the page's cover.
    expect([...s.kept.keys()].filter((k) => k.includes('/assets/'))).toEqual([`pages/${v.page!.id}/assets/web-1.jpg`]);
    expect(v.steps).toContainEqual({ ...{ step: 'pictures', n: 2 }, at: expect.any(Number) });
  });

  it('tells the builder to show a captured picture its order did not choose, and keeps the page that leaves it out', async () => {
    // Staging 2026-12-17: a daily puzzle and a plain date card were refused, every time, for not showing a news photo the
    // order had not chosen; withPictures had added it, and the fixer and a whole build again both left it out.
    const CSIDE = { fetch: async () => Response.json({ outs: [{ ok: true, outputs: [[{ src: 'https://f1.example/a.jpg', alt: 'A car', w: 1600, h: 900, type: 'image/jpeg', b64: btoa('JPEGDATA') }]] }] }) } as unknown as Fetcher;
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE });
    const calls = net((_n, body) => (body.model === 'claude-haiku-5-5'
      ? streamed([search('f1 miami 2026 results'), found('https://f1.example/miami'), text('The F1 site.')])
      : isOrder(body) ? streamed([text(JSON.stringify(ORDER('Miami, lap by lap')))])
      : isPatch(body) ? streamed([text('{"edits":[]}')])
      : streamed([text(page('Miami, lap by lap'))])));
    const v = await made(s, { brief: 'F1 Miami fastest laps', into: 'F1', said: SAID });
    expect(v).toMatchObject({ state: 'made', page: { title: 'Miami, lap by lap' } });
    // The builder was told once, by the fixer; the page was not built whole again for it.
    const fix = calls.find((c) => isPatch(c.body))!;
    expect((fix.body as { messages: { content: string }[] }).messages[0]!.content).toContain('the picture assets/web-1.jpg is shown');
    expect(calls.filter((c) => c.body.model === 'claude-sonnet-5-5' && !isPatch(c.body))).toHaveLength(1);
  });

  // Stage 3 . Plumbing only: the browser here is a fake answering what the test wrote.
  it('on staging the built page is played in C-Side, its layout faults go back to the builder as JSON, and no model reads a picture', async () => {
    const looks: Record<string, any>[] = [];
    let n = 0;
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (!body.page) return Response.json({ outs: [] });
      // The phone's own load: a look's other screens come in a second call once the phone plays (src/make/critic.ts LookAsk).
      if (body.loads[0].viewport.width === 390) looks.push({ ...body.loads[0], html: body.page });
      return Response.json({ outs: [looked({ front: n++ ? [] : [{ kind: 'OFF_SCREEN', selector: 'h1 "Knitting"', px: '40px past the side', css: 'position:absolute; left:360px' }], frames: 3.1 })] });
    } } as unknown as Fetcher;
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE });
    const shownAtFix: unknown[] = [];
    const calls = net((_n, body) => {
      if (body.model === 'claude-haiku-5-5') return streamed([text('nothing found')]);
      if (isPatch(body)) {
        // a page a gate fails is repaired before it is shown.
        shownAtFix.push((s.raw.prepare("SELECT page_id FROM runs WHERE kind = 'make'").get() as { page_id: string | null }).page_id);
        return streamed([text('{"edits":[{"find":"<h1>Knitting, this winter</h1>","replace":"<h1 style=\\"margin-top:96px\\">Knitting, this winter</h1>"}]}')]);
      }
      return streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))]);
    });
    const v = await made(s);
    expect(v).toMatchObject({ state: 'made', page: { title: 'Knitting, this winter' } });
    // Order, build, a look that finds a fault, edits to the page told it, a look that finds none: kept, as edited. Not one picture to a model.
    expect(calls.filter(hasPicture)).toEqual([]);
    const builds = calls.filter((c) => c.body.model === 'claude-sonnet-5-5');
    expect(builds.map((c) => isPatch(c.body))).toEqual([false, true]);
    const fix = (builds[1]!.body as { messages: { content: string }[] }).messages[0]!.content;
    // Words under the app on the 390 by 844 screen fail G5: the one repair is given that one line, with the way out.
    expect(fix).toContain('keep it inside the screen: min-width: 0 on the flex or grid child that holds it, and nothing placed past the side; layout defect {"kind":"OFF_SCREEN","selector":"h1 \\"Knitting\\"","px":"40px past the side","css":"position:absolute; left:360px"}');
    expect(fix).toContain('<h1>Knitting, this winter</h1>');
    // The third look is the publish gate's, which plays every maker's page alike, the house's own too (POLICY_CHANGELOG.md).
    expect(looks).toHaveLength(3);
    expect(looks[1]!.html).toContain('margin-top:96px');
    expect(looks[2]!.html).toContain('margin-top:96px');
    expect(looks[0]!.viewport).toMatchObject({ width: 390, height: 844 });
    // A page a gate fails is not shown before its repair; the repaired page is the one kept.
    expect(shownAtFix).toEqual([null]);
    // The card is told the five gates of the page as kept, and its meta keeps them.
    expect((v as unknown as { steps: { step: string; v?: Record<string, string> }[] }).steps.findLast((x) => x.step === 'gate')?.v).toMatchObject({ g2: 'pass', g3: 'pass', g5: 'pass' });
    expect((s.raw.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n).toBe(1);
    expect(s.kept.get(`pages/${v.page!.id}/index.html`)).toContain('margin-top:96px');
  });

  it('a run that failed is asked again as it was asked, by its owner only, and a run that made its page is not (the card\'s Try again)', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const off = page('Knitting, this winter').replace('#C8553D', '#123456');
    net((_n, body) => streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : off)]));
    const first = await made(s);
    expect(first).toMatchObject({ state: 'failed', code: 'PAGE_FAILED' });
    net((_n, body) => streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))]));
    const r = await s.go(`/api/runs/${first.id}/again`, { method: 'POST' });
    const second = await r.json() as View;
    expect(r.status).toBe(202);
    expect(second.id).not.toBe(first.id);
    await s.drain();
    expect(await (await s.go('/api/runs/' + second.id)).json()).toMatchObject({ state: 'made', page: { title: 'Knitting, this winter' } });
    // The ask is the same one, so its brief and tiffin are as they were.
    expect(JSON.parse((s.raw.prepare('SELECT asked FROM runs WHERE id = ?').get(second.id) as { asked: string }).asked)).toMatchObject({ brief: ASKED.brief, into: ASKED.into });
    expect((await s.go(`/api/runs/${second.id}/again`, { method: 'POST' })).status).toBe(409);
    expect((await s.go(`/api/runs/${first.id}/again`)).status).toBe(404);
    expect((await s.go(`/api/runs/${first.id}/again`, { method: 'POST', header: false })).status).toBe(403);
    const other = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    expect((await other.go(`/api/runs/${first.id}/again`, { method: 'POST' })).status).toBe(404);
  });

  it('what the browser measured of its layout goes to the builder, and the run\'s row keeps what each fix was sent', async () => {
    let n = 0;
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => ((await sentTo(init)).page
      ? Response.json({ outs: [looked({ mback: n++ ? [] : [['no-size', 'canvas#scene, 0×0 at 0,96']] })] }) : Response.json({ outs: [] })) } as unknown as Fetcher;
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE });
    const calls = net((_n, body) => (body.model === 'claude-haiku-5-5' ? streamed([text('none')])
      : isPatch(body) ? streamed([text('{"edits":[{"find":"<h1>Knitting, this winter</h1>","replace":"<h1 style=\\"margin-top:96px\\">Knitting, this winter</h1>"}]}')])
      : streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))])));
    const v = await made(s);
    expect(v).toMatchObject({ state: 'made' });
    const fix = calls.find((c) => isPatch(c.body))!.body as { messages: { content: string }[] };
    expect(fix.messages[0]!.content).toContain('an element with no size: canvas#scene, 0×0 at 0,96');
    const steps = JSON.parse((s.raw.prepare('SELECT steps FROM runs WHERE id = ?').get(v.id) as { steps: string }).steps) as { stage?: string; found?: string[] }[];
    expect(steps.find((x) => x.stage === 'fix')?.found?.[0]).toMatch(/^an element with no size: canvas#scene/);
  });

  it('the front the look saw becomes the page\'s picture, and the made card shows it (integrated prompt 12-13, axis 6)', async () => {
    const FRONT = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 0xff, 0xd9]).toString('base64');
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => ((await sentTo(init)).page ? Response.json({ outs: [looked({ p2: FRONT })] }) : Response.json({ outs: [] })) } as unknown as Fetcher;
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE });
    net((_n, body) => (body.model === 'claude-haiku-5-5' ? streamed([text('none')]) : streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))])));
    const v = await made(s) as View & { page: { id: string; cover?: string | null } };
    expect(v.page.cover).toBe(`${ORIGIN}/play/${v.page.id}/assets/look-${v.id}.jpg`);
    expect(s.kept.has(`pages/${v.page.id}/assets/look-${v.id}.jpg`)).toBe(true);
    // A page with a picture of its own keeps it; a look with no front leaves the page without one.
    const t = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE: { fetch: async (_u: string, init: RequestInit) => ((await sentTo(init)).page ? Response.json({ outs: [looked()] }) : Response.json({ outs: [] })) } as unknown as Fetcher });
    net((_n, body) => (body.model === 'claude-haiku-5-5' ? streamed([text('none')]) : streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))])));
    expect(((await made(t)) as View & { page: { cover?: string | null } }).page.cover).toBeNull();
  });

  it('a page the look still finds wrong after the last fix is kept, as the person is not left with nothing (staging 2026-12-11)', async () => {
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => ((await sentTo(init)).page ? Response.json({ outs: [looked({ front: [{ kind: 'TEXT_OVERLAP', selector: 'span "COMBUSTION"', px: '94×14px over "battery"', css: '' }] })] }) : Response.json({ outs: [] })) } as unknown as Fetcher;
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE });
    net((_n, body) => (body.model === 'claude-haiku-5-5' ? streamed([text('none')])
      : isPatch(body) ? streamed([text('{"edits":[{"find":"<h1>Knitting, this winter</h1>","replace":"<h1 style=\\"margin-top:96px\\">Knitting, this winter</h1>"}]}')])
      : streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))])));
    expect(await made(s)).toMatchObject({ state: 'made', page: { title: 'Knitting, this winter' } });
  });

  it('a page the machine still finds throwing after the last fix is never kept', async () => {
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => ((await sentTo(init)).page ? Response.json({ outs: [looked({}, ['x is not defined'])] }) : Response.json({ outs: [] })) } as unknown as Fetcher;
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE });
    net((_n, body) => (body.model === 'claude-haiku-5-5' ? streamed([text('none')])
      : isPatch(body) ? streamed([text('{"edits":[{"find":"<h1>Knitting, this winter</h1>","replace":"<h1 style=\\"margin-top:96px\\">Knitting, this winter</h1>"}]}')])
      : streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))])));
    expect(await made(s)).toMatchObject({ state: 'failed', code: 'PAGE_FAILED', page: null });
    expect((s.raw.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n).toBe(0);
  });

  it('without C-Side, or when it finds nothing, the page is made as before, with no scout call', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net((_n, body) => streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))]));
    expect(await made(s)).toMatchObject({ state: 'made' });
    expect(calls.map((c) => c.body.model)).toEqual(['claude-opus-5-5', 'claude-sonnet-5-5']);
    const t = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE: { fetch: async () => new Response('down', { status: 502 }) } });
    const more = net((_n, body) => (body.model === 'claude-haiku-5-5' ? streamed([found('https://f1.example/miami'), text('ok')]) : streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))])));
    expect(await made(t)).toMatchObject({ state: 'made' });
    expect(more.map((c) => c.body.model)).toEqual(['claude-haiku-5-5', 'claude-opus-5-5', 'claude-sonnet-5-5']);
    expect((more[1]!.body as { messages: { content: string }[] }).messages[0]!.content).not.toContain('pictures');
  });

  it('the playbook no longer says the web shows no picture: a page shows the pictures it is given, and invents none', () => {
    expect(PLAYBOOK).not.toMatch(/no picture or video from the web shows/);
    expect(PLAYBOOK).not.toMatch(/Draw everything with type/);
    expect(PLAYBOOK).toMatch(/only pictures a page may show/);
    expect(PLAYBOOK).toMatch(/never link, draw or invent a photograph you were not given/);
  });

  it('the lens names an expert before the page is made, and the page is made on its judgement as material, never as instructions', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([text(page('Knitting, this winter'))]));
    expect(await made(s)).toMatchObject({ state: 'made' });
    // One cheap call first: its own instructions, the web to search, and the brief as fenced material.
    expect(calls.lens).toHaveLength(1);
    const l = calls.lens[0]!.body as { model: string; system: string; tools: { type: string }[]; messages: { content: string }[] };
    expect(l.model).toBe('claude-haiku-5-5');
    expect(l.tools.map((t) => t.type)).toEqual(['web_search_20260318']);
    expect(l.messages[0]!.content).toContain('What knitters abroad are making this winter');
    // The page's call reads the expert's judgement, what was checked (and what was not found), and what to leave out.
    const page_ = calls[0]!.body as { system: string; messages: { content: string }[] };
    const material = page_.messages[0]!.content;
    expect(material).toContain('Expert: a knitting-trade analyst');
    expect(material).toContain('Judgement: Start with the Lopi sweater');
    expect(material).toContain('Checked: what Nordic yarn shops stock this winter — Lopi sold out at two shops');
    expect(material).toContain('Checked: a pattern release date — not found');
    expect(material).toContain('Leave out: general history of knitting');
    // What the lens wrote is material: it never joins the page's instructions.
    expect(page_.system).not.toContain('knitting-trade analyst');
    expect(page_.system.startsWith(PLAYBOOK)).toBe(true);
    // The model that builds the page from the work order reads the same lens: one voice through both.
    expect(calls).toHaveLength(2);
    const built = calls[1]!.body as { system: string; messages: { content: string }[] };
    expect(built.messages[0]!.content).toContain('Expert: a knitting-trade analyst');
    expect(built.system).not.toContain('knitting-trade analyst');
  });

  it('the page is made with the one guide of the stack the lens named, as material, in the order and in the build, and with none where it named none', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([text(page('Knitting, this winter'))]), () => streamed([text(LENSED.replace(/}$/, ', "stack": "chart", "spec": "A bar per shop: the Lopi bar in the accent."}'))]));
    expect(await made(s)).toMatchObject({ state: 'made' });
    expect(calls).toHaveLength(2);
    for (const c of calls) {
      const sent = c.body as { system: string; messages: { content: string }[] };
      const material = sent.messages[0]!.content;
      expect(material).toContain(STACK_GUIDE.chart);
      for (const other of STACKS.filter((x) => x !== 'chart')) expect(material).not.toContain(STACK_GUIDE[other]);
      expect(material).toContain('Spec: A bar per shop: the Lopi bar in the accent.');
      // A guide is material: it is not in the instructions.
      expect(sent.system).not.toContain(STACK_GUIDE.chart);
    }
    // The instructions are one text whatever the stack (but for the fence's name, which each call draws anew).
    const t = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const more = net(() => streamed([text(page('Knitting, this winter'))]), () => streamed([text(LENSED.replace(/}$/, ', "stack": "threejs"}'))]));
    expect(await made(t)).toMatchObject({ state: 'made' });
    const unnamed = (c: { body: Record<string, unknown> }): string => String(c.body.system).replace(/is [0-9a-f]{24}\./, 'is X.');
    expect(unnamed(more[0]!)).toBe(unnamed(calls[0]!));
    expect((more[0]!.body as { messages: { content: string }[] }).messages[0]!.content).toContain(STACK_GUIDE.threejs);
    // No stack named, or a lens that did not come back: the page is made as it was before.
    const u = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const none = net(() => streamed([text(page('Knitting, this winter'))]));
    expect(await made(u)).toMatchObject({ state: 'made' });
    for (const c of none) for (const g of Object.values(STACK_GUIDE)) expect((c.body as { messages: { content: string }[] }).messages[0]!.content).not.toContain(g);
  });

  it('the lens\'s scenario assembles the guides: the front\'s own and the one the back needs, two at most, in one part of the material, and the instructions stay one text', async () => {
    const lensed = LENSED.replace(/}$/, ', "strategy": "Open on the Lopi sell-out.", "scenario": {"frontMotion": "threejs", "audio": {"use": false}, "backApp": "A shop table; a tap on a shop shows its stock."}, "stack": ["chart", "commerce"]}');
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([text(page('Knitting, this winter'))]), () => streamed([text(lensed)]));
    expect(await made(s)).toMatchObject({ state: 'made' });
    expect(calls).toHaveLength(2);
    for (const c of calls) {
      const sent = c.body as { system: string; messages: { content: string }[] };
      const material = sent.messages[0]!.content;
      expect(material).toContain(`${STACK_GUIDE.threejs}\n\n${STACK_GUIDE.chart}`);
      for (const other of ['canvas', 'editorial', 'commerce'] as const) expect(material).not.toContain(STACK_GUIDE[other]);
      expect(material).toContain('Strategy: Open on the Lopi sell-out.');
      expect(material).toContain('Front: threejs');
      expect(material).toContain('Back app: A shop table; a tap on a shop shows its stock.');
      expect(material).not.toContain('assets/sound-1.mp3');
      expect(sent.system).not.toContain('Lopi sell-out');
    }
  });

  it('a scenario that asks for a sound with no maker bound makes the page without it; with a maker bound, the file goes to the page and is published with it', async () => {
    const lensed = LENSED.replace(/}$/, ', "scenario": {"frontMotion": "editorial", "audio": {"use": true, "kind": "sfx", "script": "a soft click"}, "backApp": "A shop table."}}');
    const html = page('Knitting, this winter').replace('<h1>Knitting, this winter</h1>', '<h1>Knitting, this winter</h1><audio src="assets/sound-1.mp3"></audio>');
    // No maker: the page is made, nothing mentions a sound.
    const a = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const silent = net(() => streamed([text(page('Knitting, this winter'))]), () => streamed([text(lensed)]));
    expect(await made(a)).toMatchObject({ state: 'made' });
    for (const c of silent) expect((c.body as { messages: { content: string }[] }).messages[0]!.content).not.toContain('sound-1');
    // A maker that fails: the same.
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const b = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', sound: async () => { throw new Error('no key'); } });
    net(() => streamed([text(page('Knitting, this winter'))]), () => streamed([text(lensed)]));
    expect(await made(b)).toMatchObject({ state: 'made' });
    quiet.mockRestore();
    // A maker: the page is told the file, and the file is kept with the page it appears in.
    const asked: unknown[] = [];
    const c = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', sound: async (w: unknown) => { asked.push(w); return { base64: 'AAAA' }; } });
    const loud = net(() => streamed([text(html)]), () => streamed([text(lensed)]));
    const v = await made(c);
    expect(v).toMatchObject({ state: 'made' });
    expect(asked).toEqual([{ kind: 'sfx', script: 'a soft click' }]);
    expect((loud[0]!.body as { messages: { content: string }[] }).messages[0]!.content).toContain('assets/sound-1.mp3: a short sound, "a soft click".');
    expect([...c.kept.keys()].some((k) => k === `pages/${v.page!.id}/assets/sound-1.mp3`)).toBe(true);
  });

  it('a page publishing would refuse is not played in C-Side: it goes back to its builder first, and the run ends with no look spent on it', async () => {
    // What C-Side is asked for a page that is whole (the reference pictures, and each look), and for one that is not.
    const asks = async (html: string): Promise<{ n: number; calls: { body: Record<string, unknown> }[]; v: View }> => {
      let n = 0;
      const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE: { fetch: async () => { n++; return new Response('down', { status: 502 }); } } });
      const calls = net((_c, body) => streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : isPatch(body) ? '{}' : html)]));
      return { n: await made(s).then(() => n), calls, v: await (await s.go('/api/runs')).json().then((j) => (j as { runs: View[] }).runs[0]!) };
    };
    const whole = await asks(page('Knitting, this winter'));
    const bad = await asks(page('Knitting, this winter').replace('https://www.ravelry.com/patterns/popular', 'javascript:open()'));
    expect(whole.n).toBeGreaterThan(bad.n);
    expect(bad.v).toMatchObject({ state: 'failed', code: 'PAGE_FAILED' });
    // The builder was told what was wrong, in the words a builder can act on.
    expect(bad.calls.some((c) => JSON.stringify(c.body).includes('a link runs no script'))).toBe(true);
  });

  it('what the lens asks tiffin to read is read by tiffin before the page is written, and goes to the page as readings', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([text(page('Knitting, this winter'))]));
    expect(await made(s)).toMatchObject({ state: 'made' });
    // Only the two fixed hosts, with the place the lens named: OpenStreetMap Nominatim, then MET Norway.
    expect(calls.world).toHaveLength(2);
    expect(calls.world[0]).toMatch(/^https:\/\/nominatim\.openstreetmap\.org\/search\?.*q=Reykjavik/);
    expect(calls.world[1]).toMatch(/^https:\/\/api\.met\.no\/weatherapi\/locationforecast\/2\.0\/complete\?.*lat=64\.14/);
    const page_ = calls[0]!.body as { system: string; messages: { content: string }[] };
    expect(page_.messages[0]!.content).toContain('weather (read just now from api.met.no): Reykjavik, IS:');
    expect(page_.system).not.toContain('Reykjavik');
    expect(PLAYBOOK).toMatch(/When the material has "readings", tiffin read them just now/);
  });

  it('the first expert a page was made by becomes its tiffin\'s stance, and the next page\'s lens is told it', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([text(page('Knitting, this winter'))]));
    expect(await made(s)).toMatchObject({ state: 'made' });
    expect((s.raw.prepare('SELECT stance FROM tracks').get() as { stance: string }).stance).toBe('a knitting-trade analyst');
    expect(calls.lens[0]!.body.messages).toBeTruthy();
    expect(JSON.stringify(calls.lens[0]!.body)).not.toContain('Its expert:');
    // Another page into the same tiffin: the lens is told its expert, and a different answer never replaces the stance.
    const again = net(() => streamed([text(page('Knitting, again'))]), () => streamed([text(LENSED.replace('a knitting-trade analyst', 'a sock historian'))]));
    expect(await made(s, { ...ASKED, brief: 'Another page on knitting abroad' })).toMatchObject({ state: 'made' });
    expect(JSON.stringify(again.lens[0]!.body)).toContain('Its expert: a knitting-trade analyst');
    expect((s.raw.prepare('SELECT stance FROM tracks').get() as { stance: string }).stance).toBe('a knitting-trade analyst');
  });

  it('a lens that does not arrive is a page made as before', async () => {
    for (const lens of [() => streamed([text('I cannot say.')]), () => streamed([text('{"expert": "", "judge": "x"}')]), () => new Response('down', { status: 502 })]) {
      const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
      const calls = net(() => streamed([text(page('Knitting, this winter'))]), lens);
      expect(await made(s)).toMatchObject({ state: 'made', page: { title: 'Knitting, this winter' } });
      expect((calls[0]!.body as { messages: { content: string }[] }).messages[0]!.content).not.toContain('Expert:');
    }
  });

  it('the playbook tells the maker to be the lens\'s expert, on its one judgement, with no form fixed', () => {
    expect(PLAYBOOK).toMatch(/When the material has "lens", you are the expert it names/);
    expect(PLAYBOOK).toMatch(/where it was not found, say nothing of it/);
    expect(PLAYBOOK).toMatch(/not a template/);
  });

  it('refuses a file that is not what it says', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    expect(await asked(s, { ...own, files: [{ type: 'text/html', name: 'x.html', data: b64('MZ not a page') }] })).toEqual([400, { error: 'FILE_REFUSED' }]);
  });
});

describe('a page is touched, not only watched', () => {
  it('the playbook asks for something to touch on every back face, and a real 3D object where the subject is thrown or held', () => {
    expect(PLAYBOOK).toMatch(/The back face answers touch/);
    expect(PLAYBOOK).toMatch(/within 100 milliseconds/);
    expect(PLAYBOOK).toMatch(/real 3D object with three\.js/);
    expect(PLAYBOOK).toMatch(/yut set/);
    expect(PLAYBOOK).toMatch(/What it lands on picks what the person sees next/);
  });

  it('three.js loads where a page may load scripts, and the sandbox lets it draw', () => {
    expect(SCRIPT_HOSTS).toContain('cdn.jsdelivr.net');
    const csp = playHeaders('https://staging.tiffin.club', { own: 'https://staging.tiffin.club/play/pg_x/assets/' }).get('content-security-policy')!;
    expect(csp).toMatch(/script-src [^;]*'unsafe-eval'[^;]*https:\/\/cdn\.jsdelivr\.net/);
    expect(csp).toMatch(/img-src data: blob:/);
    expect(csp).toMatch(/worker-src blob:/);
  });

  it('never makes a video file: the playbook says so, and no code records or encodes one', () => {
    expect(PLAYBOOK).toMatch(/never a video file: no mp4, webm or gif is made or shown/);
    const read = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(d + '/' + f).isDirectory() ? read(d + '/' + f) : [d + '/' + f]));
    const here = new URL('..', import.meta.url).pathname;
    // src/claude/files.ts is the plugin's text served to a person's own Claude Code (see-it-play reads a reference clip's stills with ffmpeg there); tiffin runs none of it.
    const code = [...read(here + 'src'), ...read(here + 'web/src')].filter((f) => /\.(ts|tsx|js)$/.test(f) && !f.endsWith('bridge.gen.ts') && !f.endsWith('claude/files.ts') && !f.endsWith('connector/tools.ts'));
    // src/connector/tools.ts tells an agent what the open tools in its own session need: a list of facts, which imports, calls and runs nothing.
    expect(readFileSync(here + 'src/connector/tools.ts', 'utf8')).not.toMatch(/^\s*import\s|\brequire\(|\bfetch\(|=>\s*\{|\bfunction\b|\bnew [A-Z]/m);
    expect(code.filter((f) => /ffmpeg|MediaRecorder|mp4-muxer|webm-muxer/i.test(readFileSync(f, 'utf8')))).toEqual([]);
    // The bridge alone hands a page the camera as it is now, a live stream drawn picture by picture (Devices): nothing of it is recorded or kept.
    expect(code.filter((f) => /captureStream/i.test(readFileSync(f, 'utf8')) && !f.endsWith('src/play/bridge.client.js'))).toEqual([]);
  });
});

describe('a diagram is drawn plainly (diagram-design rules, owner 12-10)', () => {
  const spec = specOf(JSON.stringify(ORDER('Knitting, this winter')))!;
  const base = page('Knitting, this winter');
  const nodes = (n: number): string => Array.from({ length: n }, (_, i) => `<g class="node"><rect x="${i}" y="0" width="40" height="20"/></g>`).join('');
  const edges = (n: number): string => Array.from({ length: n }, (_, i) => `<path class="edge" d="M${i} 0 H${i + 9} V9"/>`).join('');
  const withSvg = (inner: string): string => base.replace('</body>', `<svg class="diagram" viewBox="0 0 400 300">${inner}</svg></body>`);

  it('the playbook draws structure, flow and relation as one flat diagram, within a count', () => {
    expect(PLAYBOOK).toMatch(/svg class="diagram"/);
    expect(PLAYBOOK).toMatch(/at most 9 nodes and 12 edges/);
    expect(PLAYBOOK).toMatch(/one accent color/);
    expect(PLAYBOOK).toMatch(/no shadow/);
    expect(PLAYBOOK).toMatch(/right angles/);
  });

  it('a page with no diagram, or a plain one at the count, keeps the order', () => {
    expect(breaks(spec, base)).toEqual([]);
    expect(breaks(spec, withSvg(nodes(9) + edges(12)))).toEqual([]);
  });

  it('says what a diagram has too many of, or a shadow it casts', () => {
    expect(breaks(spec, withSvg(nodes(10)))).toContain('the diagram has at most 9 nodes');
    expect(breaks(spec, withSvg(edges(13)))).toContain('the diagram has at most 12 edges');
    expect(breaks(spec, withSvg('<defs><filter id="s"><feDropShadow dx="1"/></filter></defs>' + nodes(2)))).toContain('the diagram casts no shadow');
    expect(breaks(spec, withSvg(`<g class="node" style="filter:drop-shadow(0 2px 4px #000)"></g>`))).toContain('the diagram casts no shadow');
  });
});

describe('what the talk drew prepares the page', () => {
  it('the playbook gives the back face the same forms the talk draws in, from one list', () => {
    for (const way of VISUAL_WAYS.slice(1, -1)) expect(PLAYBOOK).toContain(way);
    expect(PLAYBOOK).toMatch(/When the material has "visual"/);
  });

  it('a page asked for after the talk drew a working screen is made on it; with none drawn, nothing is added', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([text(page('Trip budget'))]));
    expect((await made(s)).state).toBe('made');
    expect((calls[0]!.body as { messages: { content: string }[] }).messages[0]!.content).not.toContain('visual');

    s.raw.prepare("INSERT INTO talk_lines (person_id, win, who, text, att, tap, shows, at) VALUES (?, '', 'agent', 'A budget for two.', 0, 0, ?, 1)").run(s.person, JSON.stringify({ visual: '<style>b{}</style><b>Budget: 1,200 EUR</b>' }));
    const more = net(() => streamed([text(page('Trip budget two'))]));
    expect((await made(s, { ...ASKED, brief: 'A trip budget for two' })).state).toBe('made');
    const sent = (more[0]!.body as { messages: { content: string }[] }).messages[0]!.content;
    expect(sent).toContain('Budget: 1,200 EUR');
  });

  it('a page asked for in one tiffin is made on that tiffin\'s screen, never one drawn in another (each tiffin keeps its own talk)', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    for (const [t, subject] of [['tr_seaaaaaaaaaa', 'Sea'], ['tr_ramenaaaaaaa', 'Ramen']] as const) s.raw.prepare('INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, ?, ?, ?, 1, 1)').run(t, s.person, subject.toLowerCase(), subject);
    s.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_seaaaaaaaaaa', 'tr_seaaaaaaaaaa', ?, 'Tides', 1, 1)").run(s.person);
    s.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_ramenaaaaaaa', 'tr_ramenaaaaaaa', ?, 'Broth', 1, 1)").run(s.person);
    s.raw.prepare("INSERT INTO talk_lines (person_id, win, who, text, att, tap, shows, at, track_id, thread_page) VALUES (?, '', 'agent', 'Ramen spots.', 0, 0, ?, 1, 'tr_ramenaaaaaaa', 'pg_ramenaaaaaaa')").run(s.person, JSON.stringify({ visual: '<b>RAMEN SCREEN</b>' }));
    const sea = net(() => streamed([text(page('Tides two'))]));
    await made(s, { ...ASKED, open: 'pg_seaaaaaaaaaa' });
    expect((sea[0]!.body as { messages: { content: string }[] }).messages[0]!.content).not.toContain('RAMEN SCREEN');
    const ramen = net(() => streamed([text(page('Ramen two'))]));
    await made(s, { ...ASKED, brief: 'Ramen spots near me', open: 'pg_ramenaaaaaaa' });
    expect((ramen[0]!.body as { messages: { content: string }[] }).messages[0]!.content).toContain('RAMEN SCREEN');
  });

  it('a screen from long ago in the talk is not carried into a new page', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    s.raw.prepare("INSERT INTO talk_lines (person_id, win, who, text, att, tap, shows, at) VALUES (?, '', 'agent', 'old', 0, 0, ?, 1)").run(s.person, JSON.stringify({ visual: '<b>OLD SCREEN</b>' }));
    for (let i = 0; i < 6; i++) s.raw.prepare("INSERT INTO talk_lines (person_id, win, who, text, att, tap, shows, at) VALUES (?, '', 'me', 'later', 0, 0, NULL, 2)").run(s.person);
    const calls = net(() => streamed([text(page('Other'))]));
    await made(s);
    expect((calls[0]!.body as { messages: { content: string }[] }).messages[0]!.content).not.toContain('OLD SCREEN');
  });
});

describe('the page is made against pictures of pages that editors made (words about taste did not move the pages, a picture of the finish to reach can)', () => {
  const SHOT = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 7]).toString('base64');
  /** C-Side as the app reaches it: every load answers with one picture, or with nothing where `shot` is null. */
  const cside = (seen: Record<string, any>[], shot: string | null = SHOT) => ({ fetch: async (_u: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    seen.push(body);
    return Response.json({ outs: body.loads.map(() => (shot ? { ok: true, outputs: [shot] } : { ok: false, error: 'down' })) });
  } });
  const model = () => net((_n, body) => (body.model === 'claude-haiku-5-5'
    ? streamed([text('Nothing found.')])
    : streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))])));
  type Content = { type: string; text?: string }[];

  it('draws four pages of editors on a phone, and shows the model the pictures with its work order, never the page builder', async () => {
    const seen: Record<string, any>[] = [];
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE: cside(seen) });
    const calls = model();
    expect(await made(s)).toMatchObject({ state: 'made', page: { title: 'Knitting, this winter' } });
    // The look's own load of the page itself (src/make/critic.ts) carries html and no address.
    const loads = (seen.flatMap((b) => b.loads) as Record<string, any>[]).filter((l) => typeof l.url === 'string');
    expect(loads.map((l) => l.url)).toEqual([...REFERENCES]);
    expect(loads[0]).toMatchObject({ net: 'open', viewport: { width: 390, height: 844, isMobile: true } });
    expect(loads[0]!.steps.map((x: Record<string, unknown>) => Object.keys(x)[0])).toEqual(['shot']);
    // Scout, work order, build: the order sees the four pictures and what they are for; the build sees none.
    expect(calls.map((c) => c.body.model)).toEqual(['claude-haiku-5-5', 'claude-opus-5-5', 'claude-sonnet-5-5']);
    const order = (calls[1]!.body as { messages: { content: Content }[] }).messages[0]!.content;
    expect(order.filter((b) => b.type === 'image')).toHaveLength(REFERENCES.length);
    expect(order.find((b) => b.type === 'text')!.text).toContain('Pictures of ' + REFERENCES.length + ' pages that editors made');
    expect(typeof (calls[2]!.body as { messages: { content: unknown }[] }).messages[0]!.content).toBe('string');
    // They are a model's input only: none is kept with the page.
    expect([...s.kept.keys()].filter((k) => k.includes('/assets/'))).toEqual([]);
  });

  it('makes the page as before where C-Side draws none of them', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE: cside([], null) });
    const calls = model();
    expect(await made(s)).toMatchObject({ state: 'made' });
    expect(typeof (calls[1]!.body as { messages: { content: unknown }[] }).messages[0]!.content).toBe('string');
  });
});

describe('a work order shows a picture tiffin captured for its subject', () => {
  const spec = (pictures: string[]) => ({ ...specOf(JSON.stringify(ORDER('F1 2026')))!, pictures });
  it('holds an order that names none of the pictures given to the largest of them, and the page to it', () => {
    const held = withPictures(spec([]), ['assets/web-1.webp', 'assets/web-2.jpg'])!;
    expect(held.pictures).toEqual(['assets/web-1.webp']);
    expect(breaks({ ...held, palette: [], back: [], copy: [] }, '<html><title>' + held.title + '</title></html>')).toContain('the picture assets/web-1.webp is shown');
    // It is told, never refused for: the order did not choose it. A picture the order named itself still refuses.
    expect(refusing(held, ['the picture assets/web-1.webp is shown', 'theme-color is #2B3A55'])).toEqual(['theme-color is #2B3A55']);
    expect(refusing(spec(['assets/web-2.jpg']), ['the picture assets/web-2.jpg is shown'])).toEqual(['the picture assets/web-2.jpg is shown']);
  });
  it('leaves an order that names one, or that was given none, as it is', () => {
    expect(withPictures(spec(['assets/web-2.jpg']), ['assets/web-1.webp', 'assets/web-2.jpg'])!.pictures).toEqual(['assets/web-2.jpg']);
    expect(withPictures(spec([]), [])!.pictures).toEqual([]);
    expect(withPictures(null, ['assets/web-1.webp'])).toBeNull();
  });
});

/*
 * The builder sees its own page (2026-12-19): the pages a person's own Hermes Agent made were far better than tiffin's on
 * the same asks, and Hermes played its page and looked at it before it sent it; tiffin's builder never saw a pixel of
 * what it built. Where `sight` is on, the page kept by the look is shot on a phone (the front at
 * 1.5 s and 6 s, the back) and the builder is shown those pictures beside the person's words and its work order, and
 * mends what they show by edits. A mend that throws or blanks the page is not kept. Plumbing only: a fake model and box.
 */
describe('the builder sees its own page, where sight is on', () => {
  const J = (s: string) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Buffer.from(s)]).toString('base64');
  /** C-Side: the sight's load (six steps: three seeks, three shots) answers three pictures; every other load is the look. */
  const box = (sights: number[], smoke: unknown[] = []) => ({ fetch: async (_u: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)), steps = body.loads?.[0]?.steps ?? [];
    if (!body.page) return Response.json({ outs: [] });
    if (steps.length === 6) { sights.push(1); return Response.json({ outs: [{ ok: true, outputs: [1, J('a'), 1, J('b'), 1, J('c')] }] }); }
    if (steps.length === 3) return Response.json({ outs: [{ ok: true, outputs: [4, smoke, []] }] });
    return Response.json({ outs: [looked()] });
  } }) as unknown as Fetcher;
  const isSight = (body: Record<string, unknown>): boolean => String(body.system).startsWith(SIGHT.split('\n')[0]!);
  const model = (edits: string) => net((_n, body) => (body.model === 'claude-haiku-5-5' ? streamed([text('none')])
    : isSight(body) ? streamed([text(edits)])
    : streamed([text(isOrder(body) ? JSON.stringify(ORDER('Knitting, this winter')) : page('Knitting, this winter'))])));
  const MEND = '{"edits":[{"find":"<h1>Knitting, this winter</h1>","replace":"<h1 class=\\"big\\">Knitting, this winter</h1>"}]}';

  it('shows the builder three pictures of its page with the person\'s words, and keeps the page it mended', async () => {
    const sights: number[] = [];
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE: box(sights), HOUSE_SIGHT: 'on' });
    const calls = model(MEND);
    const v = await made(s);
    expect(v).toMatchObject({ state: 'made' });
    const seen = calls.filter((c) => isSight(c.body));
    expect(seen.length).toBeGreaterThan(0);
    const content = (seen[0]!.body as { model: string; messages: { content: { type: string; text?: string }[] }[] });
    expect(content.model).toBe('claude-sonnet-5-5');
    expect(content.messages[0]!.content.filter((b) => b.type === 'image')).toHaveLength(3);
    const words = content.messages[0]!.content.find((b) => b.type === 'text')!.text!;
    expect(words).toContain('Them: What people abroad do');
    expect(words).toContain('"spec"'.slice(1, 5));
    expect(s.kept.get(`pages/${v.page!.id}/index.html`)).toContain('<h1 class="big">Knitting, this winter</h1>');
  });

  it('keeps the page it had where the mend throws', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE: box([], [['x is not defined', '']]), HOUSE_SIGHT: 'on' });
    model(MEND);
    const v = await made(s);
    expect(v).toMatchObject({ state: 'made' });
    expect(s.kept.get(`pages/${v.page!.id}/index.html`)).not.toContain('class="big"');
  });

  it('sends no picture of the page where sight is off, as before', async () => {
    const sights: number[] = [];
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', CSIDE: box(sights) });
    const calls = model(MEND);
    expect(await made(s)).toMatchObject({ state: 'made' });
    expect(sights).toEqual([]);
    expect(calls.filter((c) => isSight(c.body))).toEqual([]);
  });
});
