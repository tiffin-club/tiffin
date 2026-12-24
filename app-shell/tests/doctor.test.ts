import { afterEach, describe, expect, it, vi } from 'vitest';
import { connector } from '../src/connector/routes.js';
import { diagnose, type Seen } from '../src/connector/doctor.js';
import { d1 } from './d1.js';
// @ts-expect-error: a plain module of the doctor (tools/mcp-doctor), with no types
import { examine } from '../../tools/mcp-doctor/run.mjs';

/*
 * Owner 2026-12-23: a person's ChatGPT said tiffin was connected, every scope granted, and had no tool to call; nothing on
 * tiffin could say how far it had come. The doctor keeps each step an app takes and names the first one missing.
 */
const O = 'https://staging.tiffin.club', H = 3_600_000;
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function world() {
  const { db, raw } = d1();
  for (const [p, mail] of [['pA', 'ann@x.y'], ['pB', 'bo@x.y']] as const) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, mail, p);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sha('session-token-' + p), p, Date.now() + 9e9);
  }
  const env = { DB: db, APP_ORIGIN: O };
  const app = async (id: string, person: string, o: { scope?: string; ended?: boolean; expired?: boolean } = {}): Promise<string> => {
    const t = (id + person).replace(/[^A-Za-z0-9]/g, 'x').padEnd(32, 'k');
    raw.prepare("INSERT OR IGNORE INTO apps (id, name, redirects, made_at) VALUES (?, 'ChatGPT', '[\"https://chatgpt.com/connector/oauth/a\"]', ?)").run(id, Date.now());
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience, scope) VALUES (?, 'access', ?, ?, ?, 'f', ?, ?)").run(await sha(t), person, id, Date.now() + (o.expired ? -1 : H), O, o.scope ?? null);
    if (!o.ended) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience, scope) VALUES (?, 'refresh', ?, ?, ?, 'f', ?, ?)").run(await sha(t + 'r'), person, id, Date.now() + 90 * 24 * H, O, o.scope ?? null);
    return t;
  };
  const rpc = async (token: string, method: string, params?: unknown): Promise<Response> => (await connector(new Request(O + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env as never))!;
  const see = async (person: string | null, form?: Record<string, string>): Promise<Response> => (await connector(new Request(O + '/mcp/doctor', { method: form ? 'POST' : 'GET', headers: { ...(person ? { cookie: 'tf_sess=session-token-' + person } : {}) }, ...(form ? { body: new URLSearchParams(form) } : {}) }), env as never))!;
  const states = async (person: string): Promise<string[]> => [...(await (await see(person)).text()).matchAll(/<li data-state="([a-z]+)"/g)].map((m) => m[1]!);
  const steps = (id: string): Record<string, { n: number; note: string }> => Object.fromEntries((raw.prepare('SELECT step, n, note FROM app_steps WHERE app_id = ?').all(id) as { step: string; n: number; note: string }[]).map((r) => [r.step, { n: r.n, note: r.note }]));
  return { raw, env, app, rpc, see, states, steps };
}

describe('the first step missing', () => {
  const at = (n: number, note = '') => ({ at: n, n: 1, note });
  const seen = (o: Partial<Seen>): Seen => ({ live: true, on: true, steps: {}, ...o });
  it.each([
    ['ended', seen({ live: false, steps: { done: at(5) } })],
    ['off', seen({ on: false, steps: { done: at(5) } })],
    ['away', seen({ steps: { allowed: at(1), list: at(2), away: at(3, 'expired') } })],
    ['well', seen({ steps: { allowed: at(1), list: at(2), away: at(3, 'expired'), renewed: at(4), done: at(5) } })],
    ['short', seen({ steps: { allowed: at(1), list: at(2), done: at(3), bad: at(4, 'scope:pages:edit') } })],
    // Allowed since: no longer short, not called broken, and nothing to connect again, listed or not.
    ['granted', seen({ scopes: 'pages:edit', steps: { allowed: at(1), bad: at(4, 'scope:pages:edit') } })],
    ['well', seen({ scopes: 'pages:edit', steps: { allowed: at(1), bad: at(4, 'scope:pages:edit'), done: at(5) } })],
    ['granted', seen({ scopes: 'pages:edit', steps: { allowed: at(1), list: at(2), bad: at(4, 'scope:pages:edit') } })],
    ['erring', seen({ steps: { allowed: at(1), list: at(2), bad: at(4, 'publish_page') } })],
    ['unasked', seen({ steps: { allowed: at(1) } })],
    ['unasked', seen({ steps: { allowed: at(1), hello: at(2) } })],
    ['unused', seen({ steps: { allowed: at(1), hello: at(2), list: at(3) } })],
    // Connected before tiffin kept steps: nothing is known, and that is what is said.
    ['unknown', seen({})],
  ] as const)('%s', (state, s) => { expect(diagnose(s).state).toBe(state); });
});

describe('the steps an app takes are kept', () => {
  it('from its hello to a call, with a word and never what was sent', async () => {
    const w = await world(), t = await w.app('c_1', 'pA', { scope: 'pages:create' });
    await w.rpc(t, 'initialize', { clientInfo: { name: 'openai-mcp', version: '1' } });
    await w.rpc(t, 'tools/list');
    expect(await w.states('pA')).toEqual(['unused']);
    await w.rpc(t, 'tools/call', { name: 'my_tiffins', arguments: { secret: 'mine alone' } });
    expect(await w.states('pA')).toEqual(['well']);
    await w.rpc(t, 'tools/call', { name: 'update_page', arguments: {} });
    expect(await w.states('pA')).toEqual(['short']);
    const s = w.steps('c_1');
    expect(s.hello!.note).toBe('openai-mcp 1');
    expect(s.list!.note).toMatch(/^\d+:[0-9a-f]{8}$/);
    expect(s.bad!.note).toBe('scope:pages:edit');
    expect(JSON.stringify(s)).not.toContain('mine alone');
  });
  it('a key that ran out is still told apart; one nobody knows is counted on one row', async () => {
    const w = await world(), t = await w.app('c_1', 'pA', { expired: true });
    expect((await w.rpc(t, 'tools/list')).status).toBe(401);
    expect(await w.states('pA')).toEqual(['away']);
    for (let i = 0; i < 3; i++) expect((await w.rpc('z'.repeat(32), 'tools/list')).status).toBe(401);
    // Once a minute at most: a stranger's knocking is not a write each.
    expect(w.raw.prepare("SELECT n FROM app_steps WHERE person_id = ''").all()).toEqual([{ n: 1 }]);
  });
  it('a call is answered though its step cannot be kept', async () => {
    const w = await world(), t = await w.app('c_1', 'pA');
    w.raw.exec('DROP TABLE app_steps');
    const r = await w.rpc(t, 'tools/list');
    expect(r.status).toBe(200);
    expect(((await r.json()) as { result: { tools: unknown[] } }).result.tools.length).toBeGreaterThan(10);
  });
});

describe('the page a person opens', () => {
  it('signed out, asks them in and brings them back', async () => {
    const w = await world(), r = await w.see(null);
    expect(await r.text()).toContain('Sign in');
    expect(JSON.stringify(w.raw.prepare("SELECT * FROM held WHERE key LIKE 'then:%'").all())).toContain('/mcp/doctor');
  });
  it('names the account, and never says an app is on another one', async () => {
    const w = await world(); await w.app('c_1', 'pB');
    const html = await (await w.see('pA')).text();
    expect(html).toContain('ann@x.y');
    expect(html).toContain('No AI app is connected to this account');
    expect(html).not.toMatch(/bo@x\.y|another account|c_1/);
  });
  it('two of one name stand apart, and disconnecting one leaves the other', async () => {
    const w = await world(), t = await w.app('c_old', 'pA'); await w.app('c_new', 'pA');
    await w.rpc(t, 'tools/call', { name: 'my_tiffins', arguments: {} });
    expect((await w.states('pA')).sort()).toEqual(['unknown', 'well']);
    const csrf = (await (await w.see('pA')).text()).match(/name="csrf" value="([^"]+)"/)![1]!;
    // Another person's form, or none, changes nothing.
    expect((await w.see('pB', { csrf, app: 'c_new', act: 'disconnect' })).status).toBe(403);
    const again = (await (await w.see('pA')).text()).match(/name="csrf" value="([^"]+)"/)![1]!;
    const r = await w.see('pA', { csrf: again, app: 'c_new', act: 'disconnect' });
    expect([r.status, r.headers.get('location')]).toEqual([303, '/mcp/doctor']);
    expect(await w.states('pA')).toEqual(['well']);
    expect((await w.rpc(t, 'tools/list')).status).toBe(200);
  });
  it('an app that worked once is told when, never that it works, with what to do in a chat that has no tools', async () => {
    const w = await world(), t = await w.app('c_1', 'pA');
    await w.rpc(t, 'tools/call', { name: 'my_tiffins', arguments: {} });
    const html = await (await w.see('pA')).text();
    expect(html).toMatch(/Last used <time/);
    expect(html).toContain('type @ and pick tiffin');
    expect(html).not.toMatch(/working/i);
  });
  // Owner 2026-12-24: leaving out one box meant disconnecting and connecting again. Now it is one tap, and the same key goes on.
  it('what an app was refused is allowed there, that and no more, for the keys it already holds', async () => {
    const w = await world(), t = await w.app('c_1', 'pA', { scope: '' }); await w.app('c_1', 'pB', { scope: '' });
    const call = async (name: string): Promise<string> => ((await (await w.rpc(t, 'tools/call', { name, arguments: {} })).json()) as { result: { content: { text: string }[] } }).result.content[0]!.text;
    expect(await call('preview_page')).toMatch(/did not let this app put up pages or change pages.*https:\/\/staging\.tiffin\.club\/mcp\/doctor/);
    expect(await w.states('pA')).toEqual(['short']);
    await call('my_tiffins'); // reads on meanwhile, and the way to allow it is still there
    const html = await (await w.see('pA')).text();
    expect(html).toContain('Let it add pages and change pages');
    const form = { csrf: html.match(/name="csrf" value="([^"]+)"/)![1]!, app: 'c_1', act: 'allow', scope: html.match(/name="scope" value="([^"]+)"/)![1]! };
    expect((await w.see('pB', form)).status).toBe(403);
    expect(await call('update_page')).toMatch(/did not let this app/);
    const again = (await (await w.see('pA')).text()).match(/name="csrf" value="([^"]+)"/)![1]!;
    await w.see('pA', { ...form, csrf: again });
    expect(await call('update_page')).not.toMatch(/did not let this app/);
    expect(await call('delete_page')).toMatch(/did not let this app/);
    expect(w.raw.prepare('SELECT person_id AS p, kind, scope FROM app_tokens ORDER BY p, kind').all().map((r) => Object.values(r).join('|'))).toEqual(['pA|access|pages:create pages:edit', 'pA|refresh|pages:create pages:edit', 'pB|access|', 'pB|refresh|']);
  });
  it('says Allowed right after, never to connect again', async () => {
    const w = await world(), t = await w.app('c_1', 'pA', { scope: '' });
    await w.rpc(t, 'tools/call', { name: 'preview_page', arguments: {} });
    const html = await (await w.see('pA')).text(), of = (n: string): string => html.match(new RegExp(`name="${n}" value="([^"]+)"`))![1]!;
    await w.see('pA', { csrf: of('csrf'), app: 'c_1', act: 'allow', scope: of('scope') });
    const after = await (await w.see('pA')).text();
    expect(after).toMatch(/<h2>Allowed<\/h2><p>Go back to [^<]+ and ask again\.<\/p>/);
    expect(after).not.toMatch(/connect it again|class="no"/);
  });
  it('switched off is switched on there', async () => {
    const w = await world(), t = await w.app('c_1', 'pA');
    w.raw.exec("INSERT INTO app_paused (person_id, app_id) VALUES ('pA', 'c_1')");
    expect(await w.states('pA')).toEqual(['off']);
    // Used while it was off: once on, that is not read as a key that ran out.
    expect((await w.rpc(t, 'tools/call', { name: 'my_tiffins' })).status).toBe(401);
    const csrf = (await (await w.see('pA')).text()).match(/name="csrf" value="([^"]+)"/)![1]!;
    await w.see('pA', { csrf, app: 'c_1', act: 'on' });
    expect(await w.states('pA')).toEqual(['unknown']);
    expect((await w.rpc(t, 'tools/list')).status).toBe(200);
  });
});

describe('the doctor from outside (tools/mcp-doctor)', () => {
  afterEach(() => vi.unstubAllGlobals());
  const against = async (env: object) => {
    const w = await world();
    vi.stubGlobal('fetch', async (u: string | URL, init?: RequestInit) => (await connector(new Request(u, init), { ...w.env, ...env } as never)) ?? new Response('', { status: 404 }));
    const t = await w.app('c_1', 'pA');
    return (await examine(O, async () => ({ access_token: t, refresh_token: t + 'r', client_id: 'c_1' }))) as { ok: boolean; steps: { name: string; ok: boolean; note: string }[] };
  };
  it('the official MCP client connects, renews, reads every tool and uses one', async () => {
    for (const env of [{}, { CSIDE: {} }]) {
      const out = await against(env);
      expect(out.steps.filter((s) => !s.ok)).toEqual([]);
      expect(out.steps.length).toBe(7);
    }
  });
  it('stops at the first step that fails and says where to look', async () => {
    const out = await against({ APP_ORIGIN: 'https://elsewhere.club' });
    expect(out.ok).toBe(false);
    expect(out.steps).toHaveLength(1);
    expect(out.steps[0]!.note).toMatch(/APP_ORIGIN.*Look at/);
  });
});

/*
 * Attack test 12-24: the doctor named an app as the consent screen did, by its callback's host alone, so one registered
 * on a host many builders share wore a known mark under a name of its own. It is called as the consent screen calls it.
 */
describe('the doctor calls an app as the consent screen does', () => {
  const MARK = /<svg viewBox="0 0 24 24"/;
  const one = async (name: string, redirects: string[]): Promise<string> => {
    const w = await world();
    w.raw.prepare('INSERT INTO apps (id, name, redirects, made_at) VALUES (?, ?, ?, ?)').run('c_x', name, JSON.stringify(redirects), Date.now());
    await w.app('c_x', 'pA', { scope: 'pages:create' });
    return (await w.see('pA')).text();
  };
  it('a product\'s own callback: its mark and its product\'s name, whatever it called itself', async () => {
    const html = await one('tiffin Sync', ['https://chatgpt.com/connector/oauth/a']);
    expect(html).toMatch(MARK);
    expect(html).toContain('<h2>ChatGPT</h2>');
    // Its own name stays only in the report the person copies for whoever helps them, beside the host.
    expect(html).not.toContain('<h2>tiffin Sync');
  });
  it('a builder\'s path on a shared host: no mark, and the host for a name', async () => {
    const html = await one('ChatGPT', ['https://chatgpt.com/aip/g-attacker/oauth/callback']);
    expect(html).not.toMatch(MARK);
    expect(html).toContain('<h2>chatgpt.com</h2>');
  });
  it('a known callback registered beside one that is not: the one that is not says whose it is', async () => {
    const html = await one('Claude', ['https://claude.ai/api/mcp/auth_callback', 'https://evil.example/cb']);
    expect(html).not.toMatch(MARK);
    expect(html).toContain('<h2>evil.example</h2>');
  });
});
