import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { kindIn, namedBy, SHARE_TARGET } from '../src/connector/filein.js';
import { filmPage, isFilm } from '../src/connector/film.js';
import { finishWith } from '../src/connector/mcp/send.js';
import { connector } from '../src/connector/routes.js';
import { runDrop } from '../src/connector/uploads.js';
import type { DropMsg } from '../src/connector/drop.js';
import worker from '../src/worker.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';
import { zip } from '../src/page/export.js';

/* A page's file put up by the person's own hand (owner 2026-12-25): chosen in Mine, or shared to tiffin from another app. */
const ORIGIN = 'https://staging.tiffin.club', TOKEN = 's'.repeat(32), enc = new TextEncoder();
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function world(o: { wait?: true; env?: Record<string, string> } = {}) {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), sent: DropMsg[] = [], after: Promise<unknown>[] = [], delays: unknown[] = [];
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sha(TOKEN), 'p1', Date.now() + 1e9);
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : enc.encode(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.length, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o) } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  const env = { ...o.env, DB: db, R2: r2, APP_ORIGIN: ORIGIN, RUNS: { send: async (m: DropMsg, at?: unknown) => { sent.push(m); delays.push(at); } }, ...(o.wait ? { WAIT: (p: Promise<unknown>) => { after.push(p); } } : {}) } as never;
  const cookie = { cookie: 'tf_sess=' + TOKEN };
  const choose = async (body: string | Uint8Array, name: string, headers: Record<string, string> = { ...cookie, 'x-tiffin': '1' }) => (await connector(new Request(ORIGIN + '/api/upload?name=' + encodeURIComponent(name), { method: 'POST', body: body as BodyInit, headers }), env))!;
  const share = async (body: string | Uint8Array, name: string, headers: Record<string, string> = cookie) => { const f = new FormData(); f.set('page', new File([body as never], name, { type: 'text/html' })); return (await connector(new Request(ORIGIN + '/share', { method: 'POST', body: f, headers }), env))!; };
  const queue = async () => { for (const m of sent.splice(0)) await runDrop(r2, m, finishWith(env)); };
  const went = async (at: string) => (await (await connector(new Request(ORIGIN + at, { headers: { accept: 'application/json' } }), env))!.json()) as { state: string; link?: string; said?: string };
  const pages = () => raw.prepare('SELECT p.title, t.subject, p.made_by, p.origin FROM pages p JOIN tracks t ON t.id = p.track_id ORDER BY p.made_at').all() as { title: string; subject: string; made_by: string; origin: string }[];
  return { choose, share, queue, went, pages, sent, kept, after, delays };
}
const titled = (title: string, body = '<p>x</p>'): string => floorPage(body).replace(/<title>[\s\S]*?<\/title>/, '').replace('<head>', `<head><title>${title}</title>`);

describe('a file chosen in Mine', () => {
  it('goes up on the queue at any size a page may be, named by its own title', async () => {
    const w = await world(), big = titled('Taegeuk &amp; the bow', `<p>x</p><!--${'k'.repeat(190_000)}-->`);
    const { at } = (await (await w.choose(big, 'taegeuk-bow.html')).json()) as { at: string };
    expect(await w.went(at)).toMatchObject({ state: 'playing' });
    await w.queue();
    expect(await w.went(at)).toMatchObject({ state: 'up', link: expect.stringMatching(/\?p=pg_/) });
    expect(w.pages()).toEqual([{ title: 'Taegeuk & the bow', subject: 'Taegeuk & the bow', made_by: 'p1', origin: 'person' }]);
    // The file itself is let go of; how it went stays for its day.
    expect([...w.kept.keys()].filter((k) => k.startsWith('tmp/mcp-uploads/'))).toEqual([]);
  });
  it('goes up at once after the answer, and the queue makes the call only where that was cut off', async () => {
    const w = await world({ wait: true }), send = async (title: string) => ((await (await w.choose(titled(title), 'a.html')).json()) as { at: string }).at;
    const [a, b] = [await send('Low tide'), await send('High tide')];
    await Promise.all(w.after);
    expect([await w.went(a), await w.went(b)]).toMatchObject([{ state: 'up' }, { state: 'up' }]);
    expect(w.delays).toEqual([{ delaySeconds: 45 }, { delaySeconds: 45 }]);
    await w.queue();
    expect(w.pages().map((p) => p.title).sort()).toEqual(['High tide', 'Low tide']);
  });
  it('takes a built app as a zip, whatever the file is called', async () => {
    const w = await world(), z = zip([{ name: 'dist/index.html', bytes: enc.encode(titled('Tide clock', '<script src="assets/a.js"></script>')) }, { name: 'dist/assets/a.js', bytes: enc.encode('document.title') }]);
    const { at } = (await (await w.choose(z, 'download')).json()) as { at: string };
    await w.queue();
    expect(await w.went(at)).toMatchObject({ state: 'up' });
    expect(w.pages()[0]).toMatchObject({ title: 'Tide clock' });
  });
  it('takes a film as it is: a page whose one file it is, named by the file', async () => {
    const w = await world(), film = new Uint8Array(readFileSync(new URL('./fixtures/look/loop.mp4', import.meta.url)));
    const { at } = (await (await w.choose(film, 'paper_boats.mp4')).json()) as { at: string };
    await w.queue();
    expect(await w.went(at)).toMatchObject({ state: 'up' });
    expect(w.pages()).toEqual([{ title: 'paper boats', subject: 'paper boats', made_by: 'p1', origin: 'person' }]);
    expect([...w.kept.values()].some((v) => Buffer.from(v).equals(Buffer.from(film)))).toBe(true);
    // An AI that reads it is told what it is, and how it is made again; one that has been made again says nothing of it.
    const html = filmPage('paper "boats"', 'film.mp4'); expect(isFilm(html)).toBe(true); expect(html).toContain('aria-label="paper &quot;boats&quot;"');
    expect(isFilm(html.replace('<video', '<canvas></canvas><img'))).toBe(false);
    const big = new Uint8Array(17 * 1024 * 1024); big.set(film);
    const r = await w.choose(big, 'long.mp4'); expect([r.status, await r.json()]).toEqual([413, { error: 'FILM_TOO_BIG' }]);
  });
  it('past the new tiffins of a day, comes back as the day\'s limit, for the app to say so to the person', async () => {
    const w = await world({ env: { TIFFINS_PER_DAY: '1' } });
    const go = async (title: string) => { const { at } = (await (await w.choose(titled(title), 'a.html')).json()) as { at: string }; await w.queue(); return w.went(at); };
    expect(await go('One')).toMatchObject({ state: 'up' });
    expect(await go('Two')).toMatchObject({ state: 'back', today: true });
  });
  it('comes back with why where the gate refuses it', async () => {
    const w = await world();
    const { at } = (await (await w.choose(titled('Bank', '<form action="https://evil.example/x"><input type="email"><input type="password"></form>'), 'a.html')).json()) as { at: string };
    await w.queue();
    expect(await w.went(at)).toMatchObject({ state: 'back', said: expect.stringMatching(/\w/) });
    expect(w.pages()).toEqual([]);
  });
  it('is refused before it is kept: signed out, another site\'s request, no page, nothing in it', async () => {
    const w = await world(), said = async (r: Response) => [r.status, ((await r.json()) as { error: string }).error];
    expect(await said(await w.choose('<html>', 'a.html', { 'x-tiffin': '1' }))).toEqual([401, 'SIGN_IN']);
    expect(await said(await w.choose('<html>', 'a.html', { cookie: 'tf_sess=' + TOKEN }))).toEqual([403, 'FORBIDDEN']);
    expect(await said(await w.choose('%PDF-1.7', 'a.html'))).toEqual([415, 'NOT_A_PAGE']);
    expect(await said(await w.choose('', 'a.html'))).toEqual([400, 'EMPTY']);
    expect(w.kept.size).toBe(0);
  });
});

describe('a file shared from another app', () => {
  it('is offered by the manifest, for html, zip and film', async () => {
    const m = (await (await worker.fetch(new Request(ORIGIN + '/manifest.webmanifest') as never, {} as never, {} as never)).json()) as { share_target: unknown };
    expect(m.share_target).toEqual(SHARE_TARGET);
  });
  it('opens on the place that says how it goes, and that leads to the page', async () => {
    const w = await world(), r = await w.share(titled('Seven rooms'), 'seven.html');
    expect(r.status).toBe(303);
    const at = r.headers.get('location')!;
    expect(at).toMatch(/^\/mcp\/upload\/up_/);
    await w.queue();
    expect(await w.went(at)).toMatchObject({ state: 'up' });
    expect(w.pages()[0]).toMatchObject({ title: 'Seven rooms' });
  });
  it('is taken from no other site, and says so in the app where it cannot come in', async () => {
    const w = await world(), cookie = 'tf_sess=' + TOKEN, at = async (r: Promise<Response>) => (await r).headers.get('location');
    for (const site of ['cross-site', 'same-site']) expect(await at(w.share('<html>', 'a.html', { cookie, 'sec-fetch-site': site }))).toBe('/');
    expect(await at(w.share('<html>', 'a.html', {}))).toBe('/?share=SIGN_IN');
    expect(await at(w.share('plain words', 'a.txt'))).toBe('/?share=NOT_A_PAGE');
    expect(w.sent).toEqual([]);
  });
});

describe('a file\'s name for its page', () => {
  it('is its title, else its heading, else the file\'s, and never a name every page is given', () => {
    const day = Date.UTC(2026, 11, 25);
    for (const [html, file, name] of [
      ['<title>Low &#8212; tide</title>', 'x.html', 'Low — tide'],
      ['<title>Document</title><h1>The <em>bow</em></h1>', 'x.html', 'The bow'],
      ['<title>Vite + React</title>', 'taegeuk-bow.html', 'taegeuk bow'],
      ['<title></title><svg><title>arrow</title></svg>', 'index (2).html', 'Page of Dec 25'],
      ['<!--<title>old</title>--><title>New</title>', '', 'New'],
      ['', 'IMG_1234.MOV', 'Page of Dec 25'],
      [`<title>${'가'.repeat(100)}</title>`, '', '가'.repeat(80)],
    ] as const) expect(namedBy(html, file, day), html).toBe(name);
  });
  it('is read from what the file holds', () => {
    expect([kindIn(enc.encode('<!doctype html><p>')), kindIn(new Uint8Array([0x50, 0x4b, 3, 4])), kindIn(enc.encode('a < b'))]).toEqual(['html', 'bundle', null]);
    const box = (brand: string) => new Uint8Array([0, 0, 0, 24, ...enc.encode('ftyp' + brand)]);
    expect(['isom', 'mp42', 'qt  '].map((b) => kindIn(box(b)))).toEqual(['film', 'film', 'film']); expect(kindIn(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]))).toBe('film');
    // A still or a sound in the same box is no film.
    expect(['avif', 'heic', 'M4A '].map((b) => kindIn(box(b)))).toEqual([null, null, null]);
  });
});
