import { afterEach, describe, expect, it, vi } from 'vitest';
import { account } from '../src/account/auth.js';
import { agentBase, agentRail } from '../src/model/rails/agent.js';
import { ask, RailDown, type Rail, type Sent } from '../src/model/ask.js';
import { rails } from '../src/model/talk.js';
import { costOf } from '../src/run/runs.js';
import { d1 } from './d1.js';

/*
 * A person's own agent as the model their tiffin agent runs on (owner 12-09: "tiffin agent 연동 … chatgpt 있고
 * hermes / model … 거기서 직접 연결"): Hermes Agent's API server, or any model gateway that speaks OpenAI's chat
 * completions. The person gives its address and key once; the key is sealed and never shown again.
 */
const ORIGIN = 'https://hermes.tiffin.club';
const SECRET = btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => i + 1)));
const AT = 'https://hermes.example.net';

afterEach(() => vi.unstubAllGlobals());

/** The network as the worker meets it: every call recorded, each answered by the given hand. */
function net(answer: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; body: any; headers: Headers }[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = input instanceof Request ? input.url : String(input);
    calls.push({ url, body: typeof init.body === 'string' ? JSON.parse(init.body) : null, headers: new Headers(init.headers) });
    return answer(url, init);
  });
  return calls;
}
/** An OpenAI chat-completions stream, as Hermes sends it: a keep-alive comment, the deltas, the usage, then [DONE]. */
const stream = (...parts: string[]): Response => new Response(
  [': keepalive', ...parts.map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}`), `data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 12, completion_tokens: 3 } })}`, 'data: [DONE]'].join('\n\n') + '\n\n',
  { headers: { 'content-type': 'text/event-stream' } });
const models = (): Response => Response.json({ object: 'list', data: [{ id: 'hermes-agent', object: 'model' }] });
const Q: Sent = { tier: 'data', system: 'You are the tiffin agent.', user: 'Them: hi', maxTokens: 100 };

describe('the address of a person\'s agent', () => {
  it('is an https address on the open internet, kept as its /v1 base', () => {
    expect(agentBase('https://hermes.example.net')).toBe('https://hermes.example.net/v1');
    expect(agentBase('hermes.example.net/v1/')).toBe('https://hermes.example.net/v1');
    expect(agentBase('https://gw.example.net:8443/api/v1')).toBe('https://gw.example.net:8443/api/v1');
  });
  it('is refused when it is plain http, a bare IP, this machine, or tiffin itself', () => {
    for (const u of ['http://hermes.example.net', 'https://127.0.0.1:8642', 'https://[::1]', 'https://localhost:8642', 'https://10.0.0.5', 'https://app.tiffin.club', 'https://tiffin.club', 'not an address', ''])
      expect(agentBase(u), u).toBeNull();
  });
});

describe('the agent rail', () => {
  it('asks the chat completions of the agent, the instructions as the system line, and reads the stream', async () => {
    const calls = net(() => stream('Hello', ' there'));
    const r = await agentRail({ base: AT + '/v1', key: 'hk-1', model: 'hermes-agent' }).chat(Q);
    expect(r).toEqual({ text: 'Hello there', model: 'hermes-agent', tokens: { in: 12, out: 3 } });
    expect(calls[0]!.url).toBe(AT + '/v1/chat/completions');
    expect(calls[0]!.headers.get('authorization')).toBe('Bearer hk-1');
    expect(calls[0]!.body).toMatchObject({ model: 'hermes-agent', stream: true, messages: [{ role: 'system', content: Q.system }, { role: 'user', content: Q.user }] });
  });
  it('sends photos as images; a document it cannot take goes to the next rail', async () => {
    const calls = net(() => stream('A bowl of ramen.'));
    await agentRail({ base: AT + '/v1', key: 'k', model: 'm' }).chat({ ...Q, files: [{ type: 'image/jpeg', data: '/9j/AAAA' }] });
    expect(calls[0]!.body.messages[1].content).toEqual([{ type: 'text', text: Q.user }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,/9j/AAAA' } }]);
    await expect(agentRail({ base: AT + '/v1', key: 'k', model: 'm' }).chat({ ...Q, files: [{ type: 'application/pdf', data: 'JVBERi0' }] })).rejects.toMatchObject({ code: 'AGENT_NO_FILES' });
  });
  it('an agent that is down, refuses the key or ends without an answer is a RailDown, never its own text', async () => {
    for (const answer of [() => new Response('Bad key: hk-1', { status: 401 }), () => new Response('', { status: 502 }), () => stream(), () => { throw new TypeError('fetch failed'); }]) {
      net(answer);
      const e = await agentRail({ base: AT + '/v1', key: 'hk-1', model: 'm' }).chat(Q).catch((x: unknown) => x);
      expect(e).toBeInstanceOf(RailDown);
      expect((e as RailDown).code).toMatch(/^AGENT_(DOWN|KEY)$/);
    }
  });
  it('costs tiffin nothing', () => {
    expect(costOf('agent', { text: 'x', tokens: { in: 1_000_000, out: 1_000_000 } })).toBe(0);
  });
});

describe('the person\'s own agent goes first', () => {
  const rail = (text: string | (() => never)): Rail & { sent: number } => {
    const r = { sent: 0, chat: async () => { r.sent++; if (typeof text === 'function') text(); return { text: text as string }; } };
    return r;
  };
  it('runs on their agent before their plan and tiffin\'s key', async () => {
    const agent = rail('a'), plan = rail('p'), house = rail('h');
    expect((await ask({ agent, plan, house }, { ...Q, system: Q.system })).rail).toBe('agent');
    expect(plan.sent + house.sent).toBe(0);
  });
  it('falls to the plan, then tiffin\'s key, when their agent cannot answer now', async () => {
    const down = (): never => { throw new RailDown('AGENT_DOWN'); };
    expect((await ask({ agent: rail(down), plan: rail('p'), house: rail('h') }, Q)).rail).toBe('plan');
    expect((await ask({ agent: rail(down), house: rail('h') }, Q)).rail).toBe('house');
  });
});

/** A signed-in browser on a fresh database, through the test person. */
async function signedIn(extra: Record<string, unknown> = {}) {
  const { db, raw } = d1();
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', VAULT_SECRET: SECRET, ...extra };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method === 'POST') headers.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body ? { body: JSON.stringify(init.body) } : {}) });
    const r = (await account(req, env as never)) ?? (await rails(req, env as never))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me');
  await go('/auth/test', { method: 'POST' });
  await go('/api/age', { method: 'POST', body: { year: 1990 } });
  await go('/api/join', { method: 'POST', body: {} });
  return { go, raw };
}
const SAID = { said: [{ who: 'agent', text: 'Say more' }, { who: 'me', text: 'What should I watch for in ramen?' }] };

describe('connecting an agent', () => {
  it('checks the address and key against the agent, keeps the key sealed, and never shows it again', async () => {
    const s = await signedIn();
    const calls = net((url) => (url.endsWith('/models') ? models() : stream('Tonkotsu season is here.')));
    const r = await s.go('/api/agent', { method: 'POST', body: { url: AT, key: 'hk-secret' } });
    expect(await r.json()).toEqual({ agent: { connected: true, host: 'hermes.example.net', model: 'hermes-agent', active: true } });
    expect(calls[0]!.url).toBe(AT + '/v1/models');
    expect(calls[0]!.headers.get('authorization')).toBe('Bearer hk-secret');
    expect(JSON.stringify(s.raw.prepare('SELECT * FROM agents').all())).not.toContain('hk-secret');
    expect(JSON.stringify(await (await s.go('/api/rail')).json())).not.toContain('hk-secret');

    const t = await (await s.go('/api/talk', { method: 'POST', body: SAID })).json() as { text: string; rail: string };
    expect(t).toMatchObject({ text: 'Tonkotsu season is here.', rail: 'agent' });
    expect(calls.at(-1)!.headers.get('authorization')).toBe('Bearer hk-secret');
  });
  it('refuses an address the agent does not answer at, or a key it turns away, and keeps nothing', async () => {
    const s = await signedIn();
    net(() => new Response('', { status: 401 }));
    expect((await s.go('/api/agent', { method: 'POST', body: { url: AT, key: 'wrong' } })).status).toBe(400);
    expect((await s.go('/api/agent', { method: 'POST', body: { url: 'http://10.0.0.5:8642', key: 'k' } })).status).toBe(400);
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM agents').get()).toEqual({ n: 0 });
  });
  it('can be paused, so the plan or tiffin\'s key answers, and forgotten', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net((url) => (url.endsWith('/models') ? models() : stream('x')));
    await s.go('/api/agent', { method: 'POST', body: { url: AT, key: 'k' } });
    expect(await (await s.go('/api/agent', { method: 'POST', body: { use: false } })).json()).toMatchObject({ agent: { connected: true, active: false } });
    expect(await (await s.go('/api/agent', { method: 'POST', body: { off: true } })).json()).toEqual({ agent: { connected: false } });
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM agents').get()).toEqual({ n: 0 });
  });
  it('is not offered where nothing can be sealed', async () => {
    const s = await signedIn({ VAULT_SECRET: undefined });
    expect(await (await s.go('/api/rail')).json()).toMatchObject({ agent: null });
    expect((await s.go('/api/agent', { method: 'POST', body: { url: AT, key: 'k' } })).status).toBe(404);
  });
});
