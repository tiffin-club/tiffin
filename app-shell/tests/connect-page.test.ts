import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { connector } from '../src/connector/routes.js';
import { d1 } from './d1.js';

/*
 * Owner 2026-12-27: an agent with a browser of its own comes to tiffin, finds the button and connects itself; only the
 * sign-in and the yes are its person's. Walked here as its browser does, with nothing but what the pages give.
 */
const O = 'https://staging.tiffin.club';
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
let env: Record<string, unknown>, jar: Map<string, string>;
beforeEach(async () => {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'person@x.y', 'A', '', 0)").run();
  raw.prepare("INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, 'pA', ?)").run(await sha('session-token-pA'), Date.now() + 9e9);
  env = { DB: db, APP_ORIGIN: O }; jar = new Map();
});
const ask = async (path: string, form?: Record<string, string>, cookie?: string, more: Record<string, string> = {}): Promise<Response> => {
  const r = (await connector(new Request(O + path, { headers: { cookie: cookie ?? [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...more }, ...(form ? { method: 'POST', body: new URLSearchParams(form) } : {}) }), env as never))!;
  if (!cookie) for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0]!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
  return r;
};
const see = async (): Promise<string> => (await ask('/connect')).text();
/** What the person does with the link, in their own browser. */
const person = async (html: string, decision: string): Promise<void> => {
  const path = html.match(/\/in\/[A-Za-z0-9_-]{22}/)![0], me = 'tf_sess=session-token-pA', csrf = (await (await ask(path, undefined, me)).text()).match(/name="csrf" value="([^"]+)"/)![1]!;
  await ask(path, { csrf, decision }, me);
};

describe('/connect, for an agent that came by its own browser', () => {
  it('is a plain page with one named button and one labelled field, and no script', async () => {
    const html = await see();
    expect(html).toMatch(/<button[^>]*>Connect an agent<\/button>/);
    expect(html).toMatch(/<label class="field"><span>Your name, as an agent<\/span><input type="text" name="client_name"/);
    expect(html).not.toContain('<script');
  });
  it('gives a link and letters for the person, waits by itself, then the keys once', async () => {
    expect((await ask('/connect', { do: 'ask', client_name: 'Muse' })).status).toBe(303);
    const r = await ask('/connect'), html = await r.text();
    expect(r.headers.get('refresh')).toBe('5');
    expect(html).toMatch(/class="letters"[^>]*>[A-Z0-9]{4}</);
    // Nothing of a key, nor of its own code, stands on a page while it waits.
    expect(html).not.toMatch(/access_token|person@x\.y/);
    expect(html).not.toContain(jar.get('tf_knock')!);
    expect((await ask('/connect', { do: 'keys' })).status).toBe(303);
    await person(html, 'allow');
    expect(await see()).toMatch(/<button[^>]*>Take my keys<\/button>/);
    const got = await ask('/connect', { do: 'keys' }), text = await got.text();
    expect([got.headers.get('cache-control'), got.headers.get('referrer-policy')]).toEqual(['no-store', 'no-referrer']);
    const token = text.match(/access_token&quot;: &quot;([\w-]+)/)![1]!;
    const ping = (await connector(new Request(O + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }) }), env as never))!;
    expect(ping.status).toBe(200);
    expect(await see()).toContain('Your name, as an agent');
  });
  it('says so where the person said no', async () => {
    await ask('/connect', { do: 'ask', client_name: 'Muse' });
    await person(await see(), 'deny');
    expect(await see()).toContain('did not let you in');
  });
  it('takes no form sent from another site', async () => {
    for (const more of [{ origin: 'https://other.example' }, { origin: 'null', 'sec-fetch-site': 'cross-site' }] as Record<string, string>[]) {
      const r = await ask('/connect', { do: 'ask', client_name: 'Muse' }, undefined, more);
      expect([r.status, jar.size]).toEqual([303, 0]);
    }
  });
  it('takes its own as a browser sends it: the page gives no referrer, so its form says no origin', async () => {
    expect((await ask('/connect')).headers.get('referrer-policy')).toBe('no-referrer');
    await ask('/connect', { do: 'ask', client_name: 'Muse' }, undefined, { origin: 'null', 'sec-fetch-site': 'same-origin' });
    expect(await see()).toContain('Waiting for your person');
  });
  it('is named on tiffin itself: a real link in the page, one in its head, and words where no script runs', () => {
    const shell = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
    expect(shell).toMatch(/<a id="agents-in" href="\/connect"[^>]*>Connect an agent<\/a>/);
    expect(shell).toContain('<link rel="alternate" type="text/plain" href="/mcp/skill"');
    expect(shell).toMatch(/<noscript>[^<]*Agents: ask to be let in at <a href="\/connect">/);
  });
});
