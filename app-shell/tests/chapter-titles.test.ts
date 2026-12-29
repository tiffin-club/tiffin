import { describe, expect, it } from 'vitest';
import { PHONE } from '../src/make/critic.js';
import { publishPage, updatePage } from '../src/page/bundle.js';
import { mcp } from '../src/connector/mcp.js';
import { d1 } from './d1.js';
import { SAID } from './floor.js';

/*
 * Chapters of one tiffin are told apart by their titles (owner 12-21). A connected agent that sends a new page, or
 * renames one, under a title another live chapter of the same tiffin already has, is told so before the page is played,
 * and names it anew; in another tiffin, or once that chapter is in the bin, the title is free.
 */
const GOOD = '<!doctype html><html><head><title>Ursids</title></head><body><section class="face front"><h1>Ursids</h1></section><section class="face back"><a href="https://example.com">s</a></section><script>window.tiffinTime=function(t,d){}</script></body></html>';
const SAME = { p1: 'A', p2: 'B', p3: 'C', p4: 'D', frames: 5 };
const SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));

function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
  const kept = new Map<string, Uint8Array>();
  const R2 = {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v as Uint8Array)); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { text: async () => new TextDecoder().decode(o), json: async () => JSON.parse(new TextDecoder().decode(o)), arrayBuffer: async () => o.slice().buffer, httpMetadata: {} } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.length } : null),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, size: kept.get(key)!.length })), truncated: false }),
  } as unknown as R2Bucket;
  const calls = { n: 0 };
  const fetch = async (_u: string, init: { body: string }) => {
    calls.n++;
    const loads = (JSON.parse(init.body) as { loads: { viewport: { width: number }; steps: unknown[] }[] }).loads;
    return Response.json({ outs: loads.map((l) => (l.viewport.width === 390 && l.steps.length === PHONE.steps.length
      ? { ok: true, outputs: PHONE.names.map((k) => (SAME as Record<string, unknown>)[k] ?? null), errors: [] }
      : l.viewport.width === 390 ? { ok: true, outputs: [4, [], []], errors: [] } : { ok: true, outputs: [true, [], true, []] })) });
  };
  const env = { DB: db, R2, CSIDE: { fetch } as unknown as Fetcher, VAULT_SECRET: SECRET, APP_ORIGIN: 'https://staging.tiffin.club' };
  return { raw, env, calls };
}
const page = (title: string, extra: Record<string, unknown> = {}) => ({ subject: 'Night sky', title, html: GOOD.replace(/Ursids/g, title), ...extra });
type Out = { id: string; tiffin: string };

describe("a tiffin's chapter titles, from a connected agent", () => {
  it('a new page under a title its tiffin has is sent back, unplayed, whatever its case and spaces', async () => {
    const w = world();
    const [first, s1] = await publishPage(w.env, 'g_1', page('Ursids'), fetch, 'app:Claude');
    expect(s1).toBe(200);
    const plays = w.calls.n;
    expect(await publishPage(w.env, 'g_1', page(' ursids ', { html: GOOD.replace('<h1>', '<h1 id="2">') }), fetch, 'app:Claude')).toEqual([{ error: 'TITLE_TAKEN' }, 409]);
    expect(w.calls.n).toBe(plays);
    expect((await publishPage(w.env, 'g_1', page('Ursids, the peak'), fetch, 'app:Claude'))[1]).toBe(200);
    // In another tiffin the title is its own.
    expect((await publishPage(w.env, 'g_1', page('Ursids', { subject: 'Meteor showers' }), fetch, 'app:Claude'))[1]).toBe(200);
    // Once that chapter is in the bin, its title is free again.
    w.raw.prepare('UPDATE pages SET deleted_at = 1 WHERE id = ?').run((first as Out).id);
    expect((await publishPage(w.env, 'g_1', page('Ursids', { html: GOOD.replace('<h1>', '<h1 id="3">') }), fetch, 'app:Claude'))[1]).toBe(200);
  });

  it('a rename to another chapter\'s title is sent back; keeping its own title is not', async () => {
    const w = world();
    const [a] = await publishPage(w.env, 'g_1', page('Ursids'), fetch, 'app:Claude');
    const [b] = await publishPage(w.env, 'g_1', page('Geminids'), fetch, 'app:Claude');
    expect(await updatePage(w.env, 'g_1', (b as Out).id, { title: 'URSIDS', html: GOOD }, fetch, 'app:Claude')).toEqual([{ error: 'TITLE_TAKEN' }, 409]);
    expect((await updatePage(w.env, 'g_1', (a as Out).id, { html: GOOD.replace('<h1>', '<h1 id="4">') }, fetch, 'app:Claude'))[1]).toBe(200);
  });

  it('the connector says what to do', async () => {
    const w = world(), token = 't'.repeat(32), hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))).toString('hex');
    w.raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
    w.raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'g_1', 'c_1', ?)").run(hash, Date.now() + 3_600_000);
    expect((await publishPage(w.env, 'g_1', page('Ursids'), fetch, 'app:Claude'))[1]).toBe(200);
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'publish_page', arguments: { ...SAID, ...page('Ursids', { html: GOOD.replace('<h1>', '<h1 id="5">') }) } } });
    const said = await (await mcp(new Request('https://staging.tiffin.club/mcp', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body }), { ...w.env, CSIDE: undefined } as never)).text();
    expect(said).toContain('Another chapter of this tiffin already has this title. Give this page a title of its own');
  });
});
