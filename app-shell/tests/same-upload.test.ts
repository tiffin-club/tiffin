import { describe, expect, it } from 'vitest';
import { stated } from './floor.js';
import { PHONE } from '../src/make/critic.js';
import { publishPage } from '../src/page/bundle.js';
import { d1 } from './d1.js';
import { sentTo } from './box.js';

/*
 * The same upload sent again makes no second page (owner 12-21, review of the Explore 46 audit). A bundle or a 3D page
 * takes 60-110 s to check; the AI app gives up at 60 s, never gets the link and sends it again, and Glass and Kudos
 * Garden went up twice. Sent again (same tiffin, title, html and files), it answers with the page already up, or, while
 * the first is still being checked, with that page's id and link; nothing new is made, played or counted.
 */
const GOOD = '<!doctype html><html><head><title>Glass</title></head><body><section class="face front"><h1>Glass</h1></section><section class="face back"><a href="https://example.com">s</a></section><script>window.tiffinTime=function(t,d){}</script></body></html>';
const SAME = { p1: 'A', p2: 'B', p3: 'C', p4: 'D', frames: 5 };
const SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));

/** A box that plays every page as passing; `hold` keeps its answers back until let go. */
function box(errors: string[] = []) {
  const n = { calls: 0 };
  let go: () => void = () => undefined;
  const gate = { held: false, open: new Promise<void>((r) => { go = r; }) };
  const fetch = async (_u: string, init: RequestInit) => {
    n.calls++;
    if (gate.held) await gate.open;
    const loads = (await sentTo(init) as unknown as { loads: { viewport: { width: number }; steps: unknown[] }[] }).loads;
    return Response.json({ outs: loads.map((l) => (l.viewport.width === 390 && l.steps.length === PHONE.steps.length
      ? { ok: true, outputs: PHONE.names.map((k) => (SAME as Record<string, unknown>)[k] ?? null), errors }
      : l.viewport.width === 390 ? { ok: true, outputs: [4, errors, []], errors } : { ok: true, outputs: [true, [], true, []] })) });
  };
  return { n, CSIDE: { fetch } as unknown as Fetcher, hold: () => { gate.held = true; }, letGo: () => go() };
}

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
  const pages = (): number => (raw.prepare("SELECT COUNT(*) AS n FROM pages WHERE made_by = 'g_1'").get() as { n: number }).n;
  return { db, raw, R2, pages };
}
const up = (extra: Record<string, unknown> = {}) => ({ subject: 'Explore', title: 'Glass text editor', html: GOOD, assets: [{ name: 'app.js', base64: btoa('console.log(1)') }], ...extra });
type Out = { id: string; link?: string; again?: string };

describe('the same upload sent again', () => {
  it('after the first is kept: answers with that page and its link, and makes, plays and counts nothing', async () => {
    const w = world(), b = box(), env = { DB: w.db, R2: w.R2, CSIDE: b.CSIDE, VAULT_SECRET: SECRET, APP_ORIGIN: 'https://staging.tiffin.club' };
    const [first, s1] = await publishPage(env, 'g_1', up(), fetch, 'app:Claude');
    expect(s1).toBe(200);
    const calls = b.n.calls, spent = w.raw.prepare('SELECT COUNT(*) AS n FROM spend').get();
    const [again, s2] = await publishPage(env, 'g_1', up(), fetch, 'app:Claude');
    expect(s2).toBe(200);
    expect(again).toMatchObject({ id: (first as Out).id, link: (first as Out).link, again: 'up' });
    expect(w.pages()).toBe(1);
    expect(b.n.calls).toBe(calls);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM spend').get()).toEqual(spent);
  });

  it('while the first is still being checked: answers at once with its id and link; one page is made', async () => {
    const w = world(), b = box(), env = { DB: w.db, R2: w.R2, CSIDE: b.CSIDE, VAULT_SECRET: SECRET, APP_ORIGIN: 'https://staging.tiffin.club' };
    b.hold();
    const firstP = publishPage(env, 'g_1', up(), fetch, 'app:Claude');
    while (b.n.calls === 0) await new Promise((r) => setTimeout(r, 5));
    const [again, s2] = await publishPage(env, 'g_1', up(), fetch, 'app:Claude');
    expect(s2).toBe(200);
    expect(again).toMatchObject({ again: 'checking' });
    expect(b.n.calls).toBe(1);
    b.letGo();
    const [first, s1] = await firstP;
    expect(s1).toBe(200);
    expect((again as Out).id).toBe((first as Out).id);
    expect((again as Out).link).toBe((first as Out).link);
    expect(w.pages()).toBe(1);
  });

  it('from a connected app: the same content under another title, tiffin or app is the page already in Mine, and no tiffin is left behind', async () => {
    const w = world(), env = { DB: w.db, R2: w.R2, CSIDE: box().CSIDE, VAULT_SECRET: SECRET };
    const [first] = await publishPage(env, 'g_1', up(), fetch, 'app:Claude');
    const tiffins = (): number => (w.raw.prepare('SELECT COUNT(*) AS n FROM tracks').get() as { n: number }).n;
    for (const [sent, by] of [[up({ title: 'Glass, chapter 2' }), 'app:Claude'], [up({ subject: 'Elsewhere', title: 'Other' }), 'app:ChatGPT']] as const) {
      expect((await publishPage(env, 'g_1', sent, fetch, by))[0]).toMatchObject({ id: (first as Out).id, tiffin: (first as { tiffin: string }).tiffin, title: 'Glass text editor', again: 'up' });
    }
    expect([w.pages(), tiffins()]).toEqual([1, 1]);
    // Other data, or other files, is another page: chapters made from one template are told apart by what they hold.
    expect((await publishPage(env, 'g_1', up({ title: 'Two', data: { n: 2 } }), fetch, 'app:Claude'))[0]).not.toHaveProperty('again');
    expect((await publishPage(env, 'g_1', up({ title: 'Three', assets: [{ name: 'app.js', base64: btoa('console.log(3)') }] }), fetch, 'app:Claude'))[0]).not.toHaveProperty('again');
    expect(w.pages()).toBe(3);
  });

  it('from tiffin itself: a template started again under another title is a new page', async () => {
    const w = world(), env = { DB: w.db, R2: w.R2 };
    await publishPage(env, 'g_1', up(), fetch, 'person');
    expect((await publishPage(env, 'g_1', up({ title: 'Glass again' }), fetch, 'person'))[0]).not.toHaveProperty('again');
    expect(w.pages()).toBe(2);
  });

  it('is a new page where the html differs, and after the first was refused', async () => {
    const w = world(), env = { DB: w.db, R2: w.R2, CSIDE: box().CSIDE, VAULT_SECRET: SECRET };
    await publishPage(env, 'g_1', up(), fetch, 'app:Claude');
    // The same title with other html is not the same upload; it is another chapter's title, sent back (chapter-titles.test.ts).
    expect(await publishPage(env, 'g_1', up({ html: GOOD.replace('<h1>Glass', '<h1>Glass 2') }), fetch, 'app:Claude')).toEqual([{ error: 'TITLE_TAKEN' }, 409]);
    expect((await publishPage(env, 'g_1', up({ title: 'Glass, chapter 3', html: GOOD.replace('<h1>Glass', '<h1>Glass 2') }), fetch, 'app:Claude'))[0]).not.toHaveProperty('again');
    expect(w.pages()).toBe(2);
    const bad = { DB: w.db, R2: w.R2, CSIDE: box(['ReferenceError: three is not defined']).CSIDE };
    const page = up({ title: 'Kudos', html: GOOD.replace('Glass', 'Kudos') });
    expect((await publishPage(bad, 'g_1', page, fetch, 'app:Claude'))[1]).toBe(422);
    const [, s] = await publishPage({ ...bad, CSIDE: box().CSIDE }, 'g_1', { ...page, title: 'Kudos, mended', html: page.html.replace('<h1>', '<h1 id="k">') }, fetch, 'app:Claude');
    expect(s).toBe(200);
    expect((await publishPage(bad, 'g_1', page, fetch, 'app:Claude'))[1]).toBe(422);
  });
});

describe('the connector, told the same upload again', () => {
  it('says nothing new was made, and gives the link', async () => {
    const { mcp } = await import('../src/connector/mcp.js');
    const { createHash } = await import('node:crypto');
    const w = world(), T = 'c'.repeat(32);
    w.raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
    w.raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'g_1', 'c_1', ?)").run(createHash('sha256').update(T).digest('hex'), Date.now() + 3_600_000);
    const env = { DB: w.db, R2: w.R2, APP_ORIGIN: 'https://staging.tiffin.club', VAULT_SECRET: SECRET };
    const said = async (): Promise<string> => ((await (await mcp(new Request('https://staging.tiffin.club/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'publish_page', arguments: stated('publish_page', up()) } }) }), env as never)).json()) as { result: { content: { text: string }[] } }).result.content[0]!.text;
    const first = await said(), again = await said();
    const link = first.match(/https:\S+&k=\S+/)![0];
    expect(again).toMatch(/^Glass text editor is already up: .*nothing new was made\. Its link: /);
    expect(again).toContain(link);
    expect(w.pages()).toBe(1);
  });
});
