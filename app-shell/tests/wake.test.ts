import { afterEach, describe, expect, it, vi } from 'vitest';
import { account } from '../src/account/auth.js';
import { rails } from '../src/model/talk.js';
import { workspace } from '../src/workspace/routes.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';
const SECRET = btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => i + 1)));
type Env = Record<string, unknown> & { DB: D1Database };

/** A signed-in browser on a fresh database: the whole way in, through the staging test person. */
async function signedIn(extra: Record<string, unknown> = {}) {
  const { db, raw } = d1();
  const env: Env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', ...extra };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: unknown; header?: boolean; country?: string; win?: string } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method === 'POST' && init.header !== false) headers.set('x-tiffin', '1');
    if (init.win) headers.set('x-tiffin-window', init.win);
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body ? { body: JSON.stringify(init.body) } : {}) });
    if (init.country) Object.defineProperty(req, 'cf', { value: { country: init.country } });
    const r = (await account(req, env as never)) ?? (await rails(req, env as never)) ?? (await workspace(req, env as never))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me');
  await go('/auth/test', { method: 'POST' });
  await go('/api/age', { method: 'POST', body: { year: 1990 } });
  await go('/api/join', { method: 'POST', body: {} });
  await go('/api/about', { method: 'POST', body: { topics: ['food', 'travel'] } });
  const person = (raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  return { env, go, raw, person, jar };
}

/** The network as the worker meets it: every call recorded, each answered by the given hand. */
function net(answer: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; body: unknown; headers: Headers }[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = input instanceof Request ? input.url : String(input);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ url, body, headers: new Headers(init.headers) });
    return answer(url, init);
  });
  return calls;
}
const claude = (text: string, stop = 'end_turn') => Response.json({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text }], stop_reason: stop, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } });

afterEach(() => vi.unstubAllGlobals());

/*
 * Owner 12-09: Google is the agent's first mission, from the moment the model is connected, and never asked for
 * straight away: the agent wakes and talks first, and only after three turns says why, once.
 */
/** The test sign-in is only offered where Google sign-in is not, so Google is set up after the person is in. */
const GOOGLE = { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 's', VAULT_SECRET: SECRET };
async function withGoogle() { const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' }); Object.assign(s.env, GOOGLE); return s; }
/** One thing the person says: the server keeps the last line of each request. */
const said = (text: string) => ({ said: [{ who: 'me', text }] });
const CHAT = ['I love ramen', 'the broth matters most', 'I like it spicy', 'tonkotsu, mostly', 'and the eggs'];
const systemOf = (calls: { body: unknown }[]): string => String((calls.at(-1)!.body as { system?: unknown }).system ?? '');

describe('the agent wakes once, speaking first, and Google waits for three turns of talk', () => {
  it('wakes with nothing said to it, keeps no line of theirs, and does it only once', async () => {
    const s = await withGoogle();
    const calls = net(() => claude('Food and travel, then. What was the last place you ate that you still think about?'));
    const r = await s.go('/api/talk', { method: 'POST', body: { said: [], wake: true } });
    expect(r.status).toBe(200);
    expect((await r.json() as { text: string }).text).toMatch(/Food and travel/);
    expect(JSON.stringify(calls[0]!.body)).toContain('just finished setting up');
    expect(s.raw.prepare("SELECT count(*) AS n FROM talk_lines WHERE who = 'me'").get()).toEqual({ n: 0 });
    expect((await s.go('/api/talk', { method: 'POST', body: { said: [], wake: true } })).status).toBe(400);
  });
  it('a wake that did not come is not spent', async () => {
    const s = await withGoogle();
    net(() => new Response('{}', { status: 500 }));
    expect((await s.go('/api/talk', { method: 'POST', body: { said: [], wake: true } })).status).toBeGreaterThanOrEqual(500);
    net(() => claude('Hello again.'));
    expect((await s.go('/api/talk', { method: 'POST', body: { said: [], wake: true } })).status).toBe(200);
  });
  it('through their first three turns the model is told to keep Google out, and an ask it makes anyway is dropped', async () => {
    const s = await withGoogle();
    const calls = net(() => claude('Your week is all piano, I could line it up with your calendar.\n⊞ calendar'));
    for (const line of ['my week is packed, piano lessons on tuesdays', 'I have a flight next month', 'and a subscription I never read']) {
      const r = await s.go('/api/talk', { method: 'POST', body: said(line) });
      const body = await r.json() as { text: string; google?: string };
      expect(body.google).toBeUndefined();
      expect(body.text).not.toContain('⊞');
      expect(systemOf(calls)).toMatch(/Do not mention Google/);
    }
  });
  it('after more than three turns AND a sign of their week, it may say why, and the ask comes as its own field', async () => {
    const s = await withGoogle();
    const calls = net(() => claude('You keep coming back to piano. If I could read your calendar I would line pages up with your lessons, and I only read.\n⊞ calendar'));
    for (const line of ['I love ramen', 'my week is packed, piano lessons on tuesdays', 'the broth matters most']) await s.go('/api/talk', { method: 'POST', body: said(line) });
    expect((await (await s.go('/api/talk', { method: 'POST', body: said('and the eggs') })).json() as { google?: string }).google).toBe('calendar');
    expect(systemOf(calls)).toMatch(/it is due/);
    expect(systemOf(calls)).not.toContain('⊞ mail');
  });
  it('however long they talk, with no sign of their week it is never asked, as a clock would', async () => {
    const s = await withGoogle();
    const calls = net(() => claude('Words.\n⊞ calendar'));
    for (const line of CHAT) {
      const body = await (await s.go('/api/talk', { method: 'POST', body: said(line) })).json() as { google?: string; text: string };
      expect(body.google).toBeUndefined();
      expect(body.text).not.toContain('⊞');
    }
    expect(systemOf(calls)).toMatch(/Do not mention Google/);
  });
  it('after "Not now" it is never asked again, and without a Google to connect it is never mentioned', async () => {
    const s = await withGoogle();
    const calls = net(() => claude('Words.\n⊞ calendar'));
    expect((await s.go('/api/workspace', { method: 'POST', body: { later: true } })).status).toBe(200);
    for (const line of [...CHAT.slice(0, 2), 'my week is packed', 'lessons on tuesdays']) await s.go('/api/talk', { method: 'POST', body: said(line) });
    const r = await s.go('/api/talk', { method: 'POST', body: said('and a trip in june') });
    expect((await r.json() as { google?: string }).google).toBeUndefined();
    expect(systemOf(calls)).not.toMatch(/mission/i);
    const bare = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls2 = net(() => claude('Words.'));
    for (const line of [...CHAT, 'my week is packed']) await bare.go('/api/talk', { method: 'POST', body: said(line) });
    expect(systemOf(calls2)).not.toMatch(/mission/i);
  });
});
