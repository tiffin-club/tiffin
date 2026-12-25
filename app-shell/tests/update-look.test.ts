import { describe, expect, it } from 'vitest';
import { PHONE } from '../src/make/critic.js';
import { publishPage, updatePage } from '../src/page/bundle.js';
import { d1 } from './d1.js';
import { sentTo } from './box.js';

/*
 * A change of a page is played with the files it already has (owner 2026-12-22): the files an update does not send stay
 * on the page, so the look must have them too. Living Cutaways, 248 files up, was sent its html alone and refused for a
 * script that was there all the time.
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
  const calls = { n: 0, files: [] as { name: string; base64: string }[] };
  const fetch = async (_u: string, init: RequestInit) => {
    calls.n++;
    const sent = await sentTo(init);
    calls.files = sent.files;
    const loads = (sent as unknown as { loads: { viewport: { width: number }; steps: unknown[] }[] }).loads;
    return Response.json({ outs: loads.map((l) => (l.viewport.width === 390 && l.steps.length === PHONE.steps.length
      ? { ok: true, outputs: PHONE.names.map((k) => (SAME as Record<string, unknown>)[k] ?? null), errors: [] }
      : l.viewport.width === 390 ? { ok: true, outputs: [4, [], []], errors: [] } : { ok: true, outputs: [true, [], true, []] })) });
  };
  const env = { DB: db, R2, CSIDE: { fetch } as unknown as Fetcher, VAULT_SECRET: SECRET, APP_ORIGIN: 'https://staging.tiffin.club' };
  return { env, calls, kept };
}
const b64 = (t: string): string => Buffer.from(t).toString('base64');
const had = (w: ReturnType<typeof world>): Record<string, string> => Object.fromEntries(w.calls.files.map((f) => [f.name, Buffer.from(f.base64, 'base64').toString()]));
const first = async (w: ReturnType<typeof world>): Promise<string> => ((await publishPage(w.env, 'g_1', { subject: 'Night sky', title: 'Ursids', html: GOOD, assets: [{ name: 'js/app.js', base64: b64('var XS = 1;') }, { name: 'data/a.json', base64: b64('{"a":1}') }] }, fetch, 'app:Claude'))[0] as { id: string }).id;

describe('an update is played with every file the page will have', () => {
  it('html alone: the files not sent are there', async () => {
    const w = world(), id = await first(w);
    const [out, status] = await updatePage(w.env, 'g_1', id, { html: GOOD.replace('<h1>', '<h1 id="2">') }, fetch, 'app:Claude');
    expect(status, JSON.stringify(out)).toBe(200);
    expect(had(w)).toEqual({ 'js/app.js': 'var XS = 1;', 'data/a.json': '{"a":1}' });
  });

  it('a file sent again is the one played, beside those that stay', async () => {
    const w = world(), id = await first(w);
    await updatePage(w.env, 'g_1', id, { html: GOOD, assets: [{ name: 'js/app.js', base64: b64('var XS = 2;') }] }, fetch, 'app:Claude');
    expect(had(w)).toEqual({ 'js/app.js': 'var XS = 2;', 'data/a.json': '{"a":1}' });
  });

  it('a page of 24 MB is played whole, as a small one is: past 17 MB it used to go up unseen', async () => {
    const w = world(), id = await first(w), plays = w.calls.n;
    for (const n of [1, 2, 3]) w.kept.set(`pages/${id}/assets/film-${n}.mp4`, new Uint8Array(8_000_000).fill(n));
    const [out, status] = await updatePage(w.env, 'g_1', id, { html: GOOD.replace('<h1>', '<h1 id="4">') }, fetch, 'app:Claude');
    expect(status, JSON.stringify(out)).toBe(200);
    expect(w.calls.n).toBeGreaterThan(plays);
    expect(w.calls.files.map((f) => f.name).sort()).toEqual(['data/a.json', 'film-1.mp4', 'film-2.mp4', 'film-3.mp4', 'js/app.js']);
    expect((out as { advice?: string[] }).advice?.join() ?? '').not.toMatch(/without being played/);
  });

  it('files past what a page may carry: kept, said to be unplayed, and never called broken for want of them', async () => {
    const w = world(), id = await first(w), plays = w.calls.n;
    w.kept.set(`pages/${id}/assets/film.mp4`, new Uint8Array(30_000_001));
    const [out, status] = await updatePage(w.env, 'g_1', id, { html: GOOD.replace('<h1>', '<h1 id="3">') }, fetch, 'app:Claude');
    expect(status).toBe(200);
    expect((out as { advice?: string[] }).advice?.join()).toMatch(/without being played first/);
    expect(w.calls.n).toBe(plays);
  });
});
