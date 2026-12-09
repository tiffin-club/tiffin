import { afterEach, describe, expect, it, vi } from 'vitest';
import { handle } from '../src/worker.js';
import { briefOf } from '../src/model/craft.js';
import { PLAYBOOK } from '../src/page/make.js';
import { kitIn } from '../src/page/kit.js';
import { d1 } from './d1.js';

/*
 * A page made from the talk. staging is not a demo (owner 12-09): nothing of a page is written in this repository.
 * The talk names the page (its brief) and the tiffin it goes in; the model makes it from that tiffin's brand kit and
 * the playbook, looking the subject up first. While it works, the person sees how long it has taken and each step as
 * it happens; at the end, the link. The page is kept in a tiffin of theirs, never in a pile of everything they made.
 */
const ORIGIN = 'https://staging.tiffin.club';
type Env = Record<string, unknown> & { DB: D1Database };

async function signedIn(extra: Record<string, unknown> = {}) {
  const { db, raw } = d1();
  const env: Env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', ASSETS: { fetch: async () => new Response('app') }, ...extra };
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
  return { env, go, raw, person };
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

function net(answer: (n: number, body: Record<string, unknown>) => Response) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : {};
    calls.push({ url: input instanceof Request ? input.url : String(input), body });
    return answer(calls.length, body);
  });
  return calls;
}

const KIT = { palette: ['#2B3A55', '#F4EFE6', '#C8553D'], type: { display: 'Fraunces', text: 'Inter' }, motif: 'yarn drawn as a single running line' };
/** A page as a model writes one: its kit, two faces, its own time, a link it looked up and one it did not. */
const page = (title: string, kit: unknown = KIT) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="theme-color" content="#2B3A55">
${kit ? `<script type="application/json" id="tiffin-kit">${JSON.stringify(kit)}</script>` : ''}</head>
<body><section class="face front"><h1>${title}</h1></section>
<section class="face back"><a href="https://www.ravelry.com/patterns/popular">Popular now</a> <a href="https://evil.example/steal">more</a></section>
<script>var d = 12, t = 0; addEventListener('tiffinseek', function (e) { t = e.detail.t; window.tiffinTime && window.tiffinTime(t, d); });</script></body></html>`;
const SAID = [{ who: 'agent', text: 'I see knitting.' }, { who: 'me', text: 'What people abroad do', tap: true }];
const ASKED = { brief: 'What knitters abroad are making this winter', into: 'Knitting abroad', said: SAID };

/** Every line the making sent: its steps, then the outcome last. */
async function lines(r: Response): Promise<Record<string, unknown>[]> {
  return (await r.text()).trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
}
const outcome = async (r: Response) => (await lines(r)).at(-1)!;
type Made = { page: { id: string; title: string }; tiffin: { id: string; name: string; fresh: boolean }; link: string };

afterEach(() => vi.unstubAllGlobals());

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
    s.raw.prepare('INSERT INTO talk_tiffins (id, person_id, name, kit, made_at) VALUES (?, ?, ?, NULL, 1)').run('m-' + 'a'.repeat(32), s.person, 'Ramen nights');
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

describe('making a page', () => {
  it('is only for someone signed in, from the app, with a brief, within the day’s makes', async () => {
    const { db } = d1();
    const anon = await handle(new Request(ORIGIN + '/api/page', { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(ASKED) }), { DB: db, APP_ORIGIN: ORIGIN } as never);
    expect(anon.status).toBe(401);
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([text(page('A'))]));
    expect((await s.go('/api/page', { method: 'POST', body: ASKED, header: false })).status).toBe(403);
    expect((await s.go('/api/page', { method: 'POST', body: { ...ASKED, brief: '  ' } })).status).toBe(400);
    s.raw.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 12)').run('make:' + s.person, new Date().toISOString().slice(0, 10));
    const r = await s.go('/api/page', { method: 'POST', body: ASKED });
    expect([r.status, await r.json()]).toEqual([429, { error: 'MAKE_LIMIT' }]);
    expect(calls).toHaveLength(0);
  });

  it('shows each step as it happens, then answers with the link; a new tiffin takes the first page’s kit', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => streamed([search('nordic knitting winter 2026'), found('https://www.ravelry.com/patterns/popular'), text(page('Knitting, this winter'))]));
    const said = await lines(await s.go('/api/page', { method: 'POST', body: ASKED }));
    expect(said[0]).toEqual({ step: 'tiffin', name: 'Knitting abroad', fresh: true });
    expect(said).toContainEqual({ step: 'search', query: 'nordic knitting winter 2026' });
    expect(said).toContainEqual({ step: 'read', title: 'Popular on www.ravelry.com', url: 'https://www.ravelry.com/patterns/popular' });
    expect(said.some((l) => l.step === 'write' && Number(l.chars) > 0)).toBe(true);
    const made = said.at(-1) as Made;
    expect(made.page.title).toBe('Knitting, this winter');
    expect(made.tiffin).toMatchObject({ name: 'Knitting abroad', fresh: true });
    expect(made.link).toBe(`${ORIGIN}/?p=${made.page.id}`);
    expect(JSON.parse((s.raw.prepare('SELECT kit FROM talk_tiffins').get() as { kit: string }).kit)).toEqual(KIT);

    // The model got the playbook as its instructions; the brief, the talk and the tiffin as fenced material.
    const sent = calls[0]!.body as { system: string; stream: boolean; messages: { content: string }[]; tools: { type: string }[] };
    expect(sent.system.startsWith(PLAYBOOK)).toBe(true);
    expect(sent.stream).toBe(true);
    expect(sent.tools.map((t) => t.type)).toEqual(['web_search_20260318']);
    expect(sent.messages[0]!.content).toContain('What knitters abroad are making this winter');
    expect(sent.messages[0]!.content).toContain('Them: What people abroad do');
    expect(sent.messages[0]!.content).toContain('Knitting abroad');
  });

  it('a page for a tiffin of theirs joins it, made to its kit; the kit stays the first page’s', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([text(page('Knitting, this winter'))]));
    const first = await outcome(await s.go('/api/page', { method: 'POST', body: ASKED })) as Made;
    const calls = net(() => streamed([text(page('Lopapeysa, row by row', { ...KIT, palette: ['#000000', '#FFFFFF'] }))]));
    const second = await outcome(await s.go('/api/page', { method: 'POST', body: { ...ASKED, into: 'knitting ABROAD', brief: 'The Icelandic yoke sweater' } })) as Made;
    expect(second.tiffin).toEqual({ id: first.tiffin.id, name: 'Knitting abroad', fresh: false });
    const material = (calls[0]!.body as { messages: { content: string }[] }).messages[0]!.content;
    expect(material).toContain('#C8553D');
    expect(material).toContain('Knitting, this winter');
    expect(JSON.parse((s.raw.prepare('SELECT kit FROM talk_tiffins').get() as { kit: string }).kit)).toEqual(KIT);
  });

  it('Mine holds tiffins and their pages in order, under each tiffin’s name: no pile of everything made', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([text(page('Knitting, this winter'))]));
    const a = await outcome(await s.go('/api/page', { method: 'POST', body: ASKED })) as Made;
    net(() => streamed([text(page('Lopapeysa, row by row'))]));
    const b = await outcome(await s.go('/api/page', { method: 'POST', body: { ...ASKED, brief: 'The Icelandic yoke' } })) as Made;
    net(() => streamed([text(page('Tonkotsu at home'))]));
    const c = await outcome(await s.go('/api/page', { method: 'POST', body: { ...ASKED, into: 'Ramen nights', brief: 'Tonkotsu at home' } })) as Made;
    const mine = await (await s.go('/api/feed?tab=mine')).json() as { pages: { id: string; tiffin: string }[] };
    expect(mine.pages.map((p) => [p.tiffin, p.id])).toEqual([['Ramen nights', c.page.id], ['Knitting abroad', a.page.id], ['Knitting abroad', b.page.id]]);
    const lounge = await (await s.go('/api/feed?tab=lounge')).json() as { pages: { id: string }[] };
    expect(lounge.pages.map((p) => p.id)).not.toContain(a.page.id);
  });

  it('plays the page as written, marked as a model’s page, with links only where its search looked', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => streamed([found('https://www.ravelry.com/patterns/popular'), text('Here it is:\n```html\n' + page('Knitting, this winter') + '\n```')]));
    const { page: p } = await outcome(await s.go('/api/page', { method: 'POST', body: ASKED })) as Made;
    expect(p.id).toMatch(/^p-[a-f0-9]{32}$/);
    const played = await s.go('/play/' + p.id, { dest: 'iframe' });
    const html = await played.text();
    expect(html).toContain('<h1>Knitting, this winter</h1>');
    expect(html).toContain('<meta name="tiffin-page" content="model">');
    expect(html).not.toContain('```');
    expect(html).toContain('https://www.ravelry.com/patterns/popular');
    expect(html).not.toContain('evil.example');
    const csp = played.headers.get('content-security-policy')!;
    expect(csp).toContain('sandbox allow-scripts');
    expect(csp).toContain('img-src data: blob: https://i.ytimg.com;');
    expect((await s.go('/play/' + p.id, { dest: 'document' })).status).toBe(302);
    expect((await s.go('/play/p-' + '0'.repeat(32), { dest: 'iframe' })).status).toBe(404);
  });

  it('a page for a store tiffin they hold is made to the store’s own kit, and may show the store’s photos', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const store = { origin: 'https://m.yarn-a.com', host: 'm.yarn-a.com', name: 'yarn-a', mark: 'Yarn A', kit: { color: '#7A3E9D', banners: ['https://yarna.cafe24img.com/banner.jpg'] },
      items: [{ name: 'Merino 4ply', url: 'https://m.yarn-a.com/p/1', price: 12000, currency: 'KRW', available: true, images: ['https://yarna.cafe24img.com/merino.jpg'], scenes: [], colours: [], about: '' }], videos: [] };
    s.raw.prepare('INSERT INTO tiffins (id, origin, name, made_by, data, made_at) VALUES (?, ?, ?, ?, ?, ?)').run('yarn-a-com', store.origin, 'Yarn A', s.person, JSON.stringify({ ...store, pieces: ['Merino 4ply'] }), 1);
    const calls = net(() => streamed([text(page('Merino, how it holds a cable').replace('</section>\n<section class="face back">', '<img src="https://yarna.cafe24img.com/merino.jpg"></section>\n<section class="face back"><a href="https://m.yarn-a.com/p/1">Merino 4ply</a>'))]));
    const made = await outcome(await s.go('/api/page', { method: 'POST', body: { ...ASKED, into: 'Yarn A', brief: 'How merino holds a cable' } })) as Made;
    expect(made.tiffin).toEqual({ id: 'yarn-a-com', name: 'Yarn A', fresh: false });
    const material = (calls[0]!.body as { messages: { content: string }[] }).messages[0]!.content;
    expect(material).toContain('#7A3E9D');
    expect(material).toContain('https://yarna.cafe24img.com/merino.jpg');
    // It joins the store tiffin after its cover and its product pages.
    const mine = await (await s.go('/api/feed?tab=mine')).json() as { pages: { id: string; tiffin: string }[] };
    expect(mine.pages.map((p) => p.id)).toEqual(['t-yarn-a-com', 't-yarn-a-com.1', made.page.id]);
    const played = await s.go('/play/' + made.page.id, { dest: 'iframe' });
    expect(played.headers.get('content-security-policy')).toContain('img-src data: blob: https://i.ytimg.com https://yarna.cafe24img.com');
    expect(await played.text()).toContain('https://m.yarn-a.com/p/1');
  });

  it('goes on with a turn the search paused, and sends back what it had', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net((n) => (n === 1 ? streamed([search('nordic knitting'), found('https://www.ravelry.com/patterns/popular')], 'pause_turn') : streamed([text(page('Knitting, this winter'))])));
    expect(await outcome(await s.go('/api/page', { method: 'POST', body: ASKED }))).toMatchObject({ page: { title: 'Knitting, this winter' } });
    expect(calls).toHaveLength(2);
    const again = calls[1]!.body as { messages: { role: string }[]; container: string };
    expect(again.messages.map((m) => m.role)).toEqual(['user', 'assistant']);
    expect(again.container).toBe('cont_1');
  });

  it('never stands in for a page: no page, no rail, nothing kept, no empty tiffin', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    for (const said of ['I could not find enough on that.', '<!doctype html><html><body><h1>One face</h1></body></html>']) {
      net(() => streamed([text(said)]));
      expect(await outcome(await s.go('/api/page', { method: 'POST', body: ASKED }))).toEqual({ error: 'PAGE_FAILED' });
    }
    expect((s.raw.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n).toBe(0);
    expect((s.raw.prepare('SELECT COUNT(*) AS n FROM talk_tiffins').get() as { n: number }).n).toBe(0);
    const none = await signedIn();
    expect(await outcome(await none.go('/api/page', { method: 'POST', body: ASKED }))).toEqual({ error: 'MODEL_OFF' });
  });
});
