import { afterEach, describe, expect, it, vi } from 'vitest';
import { handle } from '../src/worker.js';
import { briefOf } from '../src/model/craft.js';
import { MAKER } from '../src/page/make.js';
import { d1 } from './d1.js';

/*
 * A page made from the talk (ledger step 5, first slice). staging is not a demo: nothing of the page is written in
 * this repository. The talk names what the page holds (its brief); the model looks it up and writes the page whole;
 * what it wrote is what plays. When it cannot, the person is told so, and no page stands in for it.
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
  return { env, go, raw };
}

function net(answer: (n: number) => Response) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: input instanceof Request ? input.url : String(input), body: typeof init.body === 'string' ? JSON.parse(init.body) : {} });
    return answer(calls.length);
  });
  return calls;
}
const message = (content: unknown[], stop = 'end_turn') => Response.json({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content, stop_reason: stop, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 }, container: { id: 'cont_1', expires_at: '2026-12-09T01:00:00Z' } });
const text = (t: string) => ({ type: 'text', text: t });
const searched = (...urls: string[]) => ({ type: 'web_search_tool_result', tool_use_id: 'srv_1', content: urls.map((url) => ({ type: 'web_search_result', url, title: url, encrypted_content: 'x', page_age: null })) });

/** A page as a model writes one: two faces, its own time, a link to a page it looked up and one it did not. */
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Knitting, this winter</title><meta name="theme-color" content="#2B3A55"></head>
<body><section class="face front"><h1>Knitting, this winter</h1></section>
<section class="face back"><a href="https://www.ravelry.com/patterns/popular">Popular now</a> <a href="https://evil.example/steal">more</a></section>
<script>var d = 12, t = 0; addEventListener('tiffinseek', function (e) { t = e.detail.t; window.tiffinTime && window.tiffinTime(t, d); });</script></body></html>`;
const TALKED = { brief: 'What knitters abroad are making this winter', said: [{ who: 'agent', text: 'I see knitting.' }, { who: 'me', text: 'What people abroad do', tap: true }] };

/** The answer's last line: what was made, or why not. Lines before it only keep the wait alive. */
async function last(r: Response): Promise<Record<string, unknown>> {
  const lines = (await r.text()).trim().split('\n').filter(Boolean);
  return JSON.parse(lines[lines.length - 1]!);
}

afterEach(() => vi.unstubAllGlobals());

describe('the talk names a page', () => {
  it('a reply that ends on its brief gives the brief apart, and says the rest', () => {
    expect(briefOf('Abroad it is. I’ll look at what Nordic knitters are making now.\n▸ What Nordic knitters are making this winter')).toEqual({ text: 'Abroad it is. I’ll look at what Nordic knitters are making now.', brief: 'What Nordic knitters are making this winter' });
    expect(briefOf('Just talk.')).toEqual({ text: 'Just talk.' });
    expect(briefOf('Sure.\n▸ ')).toEqual({ text: 'Sure.' });
    expect(briefOf('Sure.\n▸ ' + 'x'.repeat(400)).brief).toHaveLength(300);
  });

  it('the talk answers with the brief beside the words', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => message([text('Abroad it is.\n▸ What knitters abroad are making this winter')]));
    const r = await s.go('/api/talk', { method: 'POST', body: { said: TALKED.said } });
    expect(await r.json()).toEqual({ text: 'Abroad it is.', make: 'What knitters abroad are making this winter', rail: 'house' });
  });
});

describe('making a page from the talk', () => {
  it('is only for someone signed in, from the app, with a brief', async () => {
    const { db } = d1();
    const anon = await handle(new Request(ORIGIN + '/api/page', { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(TALKED) }), { DB: db, APP_ORIGIN: ORIGIN } as never);
    expect(anon.status).toBe(401);
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => message([text(PAGE)]));
    expect((await s.go('/api/page', { method: 'POST', body: TALKED, header: false })).status).toBe(403);
    expect((await s.go('/api/page', { method: 'POST', body: { ...TALKED, brief: '  ' } })).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it('asks the model to look the field up and write the page whole: the brief and the talk as fenced material', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => message([searched('https://www.ravelry.com/patterns/popular'), text(PAGE)]));
    const out = await last(await s.go('/api/page', { method: 'POST', body: TALKED }));
    expect(out).toMatchObject({ page: { title: 'Knitting, this winter', color: '#2B3A55' } });
    const sent = calls[0]!.body as { system: string; messages: { content: string }[]; tools: { type: string }[]; output_config: { effort: string } };
    expect(sent.system.startsWith(MAKER)).toBe(true);
    expect(sent.system).not.toContain('Nordic');
    expect(sent.output_config.effort).toBe('high');
    expect(sent.tools.map((t) => t.type)).toEqual(['web_search_20260318']);
    expect(sent.messages[0]!.content).toContain('What knitters abroad are making this winter');
    expect(sent.messages[0]!.content).toContain('Them: What people abroad do');
  });

  it('keeps the page as written, in the person’s Mine first, and plays it marked as a model’s page', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => message([searched('https://www.ravelry.com/patterns/popular'), text('Here it is:\n```html\n' + PAGE + '\n```')]));
    const { page } = await last(await s.go('/api/page', { method: 'POST', body: TALKED })) as { page: { id: string } };
    expect(page.id).toMatch(/^p-[a-f0-9]{32}$/);
    const mine = await (await s.go('/api/feed?tab=mine')).json() as { pages: { id: string; title: string; tiffin: string }[] };
    expect(mine.pages[0]).toMatchObject({ id: page.id, title: 'Knitting, this winter' });
    // Only the person's own: the Lounge does not carry it.
    const lounge = await (await s.go('/api/feed?tab=lounge')).json() as { pages: { id: string }[] };
    expect(lounge.pages.map((p) => p.id)).not.toContain(page.id);

    const played = await s.go('/play/' + page.id, { dest: 'iframe' });
    const html = await played.text();
    expect(played.status).toBe(200);
    expect(html).toContain('<h1>Knitting, this winter</h1>');
    expect(html).toContain('<meta name="tiffin-page" content="model">');
    expect(html).not.toContain('```');
    // A link to a page it looked up stays; one to a site it never read is taken out.
    expect(html).toContain('https://www.ravelry.com/patterns/popular');
    expect(html).not.toContain('evil.example');
    const csp = played.headers.get('content-security-policy')!;
    expect(csp).toContain('sandbox allow-scripts');
    expect(csp).toContain('img-src data: blob: https://i.ytimg.com');
    expect((await s.go('/play/' + page.id, { dest: 'document' })).status).toBe(302);
    expect((await s.go('/play/p-' + '0'.repeat(32), { dest: 'iframe' })).status).toBe(404);
  });

  it('goes on with a turn the search paused, and sends back what it had', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net((n) => (n === 1 ? message([searched('https://www.ravelry.com/patterns/popular')], 'pause_turn') : message([text(PAGE)])));
    expect(await last(await s.go('/api/page', { method: 'POST', body: TALKED }))).toMatchObject({ page: { title: 'Knitting, this winter' } });
    expect(calls).toHaveLength(2);
    const again = calls[1]!.body as { messages: { role: string }[]; container: string };
    expect(again.messages.map((m) => m.role)).toEqual(['user', 'assistant']);
    expect(again.container).toBe('cont_1');
  });

  it('never stands in for a page: what is not a two-faced page that keeps time is a failure, and nothing is kept', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    for (const said of ['I could not find enough on that.', '<!doctype html><html><body><h1>One face</h1></body></html>']) {
      net(() => message([text(said)]));
      expect(await last(await s.go('/api/page', { method: 'POST', body: TALKED }))).toEqual({ error: 'PAGE_FAILED' });
    }
    expect((s.raw.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n).toBe(0);
    const none = await signedIn();
    expect(await last(await none.go('/api/page', { method: 'POST', body: TALKED }))).toEqual({ error: 'MODEL_OFF' });
  });

  it('counts against the day’s makes', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const day = new Date().toISOString().slice(0, 10);
    const person = (s.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
    s.raw.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 12)').run('make:' + person, day);
    const calls = net(() => message([text(PAGE)]));
    const r = await s.go('/api/page', { method: 'POST', body: TALKED });
    expect([r.status, await r.json()]).toEqual([429, { error: 'MAKE_LIMIT' }]);
    expect(calls).toHaveLength(0);
  });
});
