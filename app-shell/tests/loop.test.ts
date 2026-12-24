import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { d1 } from './d1.js';
import { pages } from '../src/page/bundle.js';
import { CLOCK, LOOP_FADE, LOOP_FILE, LOOP_FRAMES, LOOP_H, LOOP_W, loopsMissing, LOOPS_PER_TICK, withClock } from '../src/page/loop.js';
import { COVER_NAME, SETTLED_MS } from '../src/page/covers.js';
import { SHARES } from '../src/make/meter.js';
import { makerOf } from '../src/page/maker.js';
import { animated } from '../src/page/webp.js';

/*
 * A Lounge page that moves has a moving cover (2026-12-23): its card on the maker's page plays it while it is on screen,
 * and only then is it fetched. Only what the Lounge lists is shot, where its cover is tiffin's own (a cover its maker chose stays as it is), a few a tick, once for each time its files change.
 */
const T = 1_800_000_000_000, SHOT = '/9j/' + 'Q'.repeat(8000);
/** A still WebP of one VP8 chunk holding `data`, as a browser's canvas writes one. */
const webp = (...data: number[]): Uint8Array => { const pad = data.length & 1; return new Uint8Array([...Buffer.from('RIFF'), 12 + data.length + pad, 0, 0, 0, ...Buffer.from('WEBPVP8 '), data.length, 0, 0, 0, ...data, ...(pad ? [0] : [])]); };
const FRAMES = Array.from({ length: LOOP_FRAMES }, (_, i) => Buffer.from(webp(i, 2, 3)).toString('base64'));

function bucket() {
  const keys = new Map<string, Uint8Array>();
  const obj = (k: string) => { const b = keys.get(k)!; return { key: k, size: b.length, text: async () => new TextDecoder().decode(b), arrayBuffer: async () => b.slice().buffer, httpMetadata: {} }; };
  return { keys, get: async (k: string) => (keys.has(k) ? obj(k) : null), put: async (k: string, v: string | Uint8Array) => { keys.set(k, typeof v === 'string' ? new TextEncoder().encode(v) : v); }, list: async ({ prefix }: { prefix: string }) => ({ objects: [...keys.keys()].filter((k) => k.startsWith(prefix)).map(obj), truncated: false }) } as unknown as R2Bucket & { keys: Map<string, Uint8Array> };
}
type Load = { html: string; steps: { eval?: string; shot?: unknown }[]; maxMs?: number };
/** C-Side: a page's shots, then its frames drawn; by page id, one that stands still, one whose steps were cut short, one that is never answered. */
function box(is: Record<string, 'still' | 'cut' | 'timeout' | 'down'> = {}) {
  const loads: Load[] = [], boxes: string[] = []; let now = '';
  const CSIDE = { fetch: async (_u: string, init: { body: string; headers: Record<string, string> }) => {
    boxes.push(init.headers['x-box']!);
    const l = (JSON.parse(init.body) as { loads: Load[] }).loads[0]!; loads.push(l);
    const page = /pg_\w+/.exec(l.html)?.[0]; if (page) now = page;
    if (is[now] === 'timeout') throw new Error('The operation was aborted due to timeout');
    if (is[now] === 'down') return new Response('asleep', { status: 503 });
    if (!page) return Response.json({ outs: [{ ok: true, outputs: [{ frames: FRAMES, moved: is[now] === 'still' ? 0.001 : 0.3 }] }] });
    return Response.json({ outs: [{ ok: true, outputs: l.steps.map((s, i) => (is[now] === 'cut' && i > 9 ? null : s.shot ? SHOT : true)) }] });
  } } as unknown as Fetcher;
  return { CSIDE, loads, boxes };
}
function world(is?: Parameters<typeof box>[0]) {
  const { db, raw } = d1(), r2 = bucket(), c = box(is);
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'Ana', '', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_1', 'k', 'Tides', 1, 1)").run();
  let n = 0;
  const page = (id: string, lounge: number | null = 2000, extra = ''): void => {
    raw.prepare(`INSERT INTO pages (id, track_id, made_by, title, cover, color, made_at, updated_at, lounge_at) VALUES (?, 'tr_1', 'g_1', ?, '${COVER_NAME}', '#111111', ?, ?, ?)`).run(id, id, 1, T - SETTLED_MS - 1, lounge === null ? null : lounge - n++);
    if (extra) raw.exec(`UPDATE pages SET ${extra} WHERE id = '${id}'`);
    void r2.put(`pages/${id}/index.html`, `<!doctype html><html><head></head><body>${id}</body></html>`);
  };
  const loop = (id: string) => (raw.prepare('SELECT loop FROM pages WHERE id = ?').get(id) as { loop: string | null }).loop;
  return { db, raw, r2, page, loop, loads: c.loads, boxes: c.boxes, env: { DB: db, R2: r2, CSIDE: c.CSIDE } };
}

describe('the moving cover', () => {
  it('is shot for what the Lounge lists alone, a few a tick, and never again until the page changes', async () => {
    const w = world();
    w.page('pg_aaaaaaaaaaaa'); w.page('pg_bbbbbbbbbbbb'); w.page('pg_cccccccccccc');
    w.page('pg_mine', null); w.page('pg_before', 500); w.page('pg_down', 2000, 'disabled_at = 1'); w.page('pg_trash', 2000, 'deleted_at = 1'); w.page('pg_bare', 2000, 'cover = NULL'); w.page('pg_chosen', 2000, "cover = 'cover.jpg'"); w.page('pg_now', 2000, `updated_at = ${T}`);
    expect(LOOPS_PER_TICK).toBe(2);
    expect(await loopsMissing(w.env, 1000, undefined, T)).toEqual({ made: ['pg_aaaaaaaaaaaa', 'pg_bbbbbbbbbbbb'], still: [], failed: [], left: 1 });
    expect(await loopsMissing(w.env, 1000, undefined, T)).toEqual({ made: ['pg_cccccccccccc'], still: [], failed: [], left: 0 });
    expect(await loopsMissing(w.env, 1000, undefined, T)).toEqual({ made: [], still: [], failed: [], left: 0 });
    expect([...w.r2.keys.keys()].filter((k) => k.endsWith(LOOP_FILE))).toHaveLength(3);
    expect(['pg_mine', 'pg_before', 'pg_down', 'pg_trash', 'pg_bare', 'pg_chosen', 'pg_now'].map(w.loop)).toEqual([null, null, null, null, null, null, null]);
  });
  it('is not made for a page that stands still, nor for one that could not be shot twice', async () => {
    const w = world({ pg_still: 'still', pg_cut: 'cut' });
    w.page('pg_still'); w.page('pg_cut');
    expect(await loopsMissing(w.env, 0, undefined, T)).toMatchObject({ still: ['pg_still'], failed: ['pg_cut'] });
    expect([w.loop('pg_still'), w.loop('pg_cut')]).toEqual(['', null]);
    expect(await loopsMissing(w.env, 0, undefined, T + 1)).toMatchObject({ failed: [] });
    expect(await loopsMissing(w.env, 0, undefined, T + 25 * 3600_000)).toMatchObject({ failed: ['pg_cut'] });
    expect(w.loop('pg_cut')).toBe('');
  });
  it('stops the tick where the box does not answer, and holds only a page the box began and did not finish', async () => {
    const asleep = world({ pg_a: 'down' }); asleep.page('pg_a'); asleep.page('pg_b');
    expect(await loopsMissing(asleep.env, 0, undefined, T)).toMatchObject({ made: [], failed: [], left: 2, down: expect.stringContaining('503') });
    const slow = world({ pg_a: 'timeout' }); slow.page('pg_a'); slow.page('pg_b');
    expect(await loopsMissing(slow.env, 0, undefined, T)).toMatchObject({ failed: ['pg_a'], left: 1 });
    expect(await loopsMissing(slow.env, 0, undefined, T + 1)).toMatchObject({ made: ['pg_b'], left: 0 });
  });
  it('has a share of the day of its own: the covers\' spent does not stop it, and its own does', async () => {
    const w = world(); w.page('pg_a');
    const spent = (use: string, n: number): void => { w.raw.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, ?)').run('cside:' + use, new Date(T).toISOString().slice(0, 10), n); };
    const env = { ...w.env, CSIDE_DAY_SECONDS: '18000' };
    spent('loops', 18000 * SHARES.loops);
    expect(await loopsMissing(env, 0, undefined, T)).toEqual({ made: [], still: [], failed: [], left: 1 });
    w.raw.exec('DELETE FROM spend'); spent('covers', 18000 * SHARES.covers);
    expect(await loopsMissing(env, 0, undefined, T)).toMatchObject({ made: ['pg_a'] });
    expect(new Set(w.boxes)).toEqual(new Set(['loops']));
  });
  it('has a turn of its own on every tick, however many covers are waiting (205 on staging, 2026-12-23: no loop was ever made)', () => {
    expect(readFileSync(new URL('../src/worker.ts', import.meta.url), 'utf8')).toMatch(/ctx\.waitUntil\(once\(db, 'loops', \(\) => loopsMissing\(env, loungeSince\(env\)\)\)/);
  });
  it('is not kept for a page that changed while it was shot', async () => {
    const w = world(); w.page('pg_a');
    const put = w.r2.put.bind(w.r2);
    (w.r2 as { put: unknown }).put = async (k: string, v: Uint8Array) => { if (k.endsWith(LOOP_FILE)) w.raw.exec("UPDATE pages SET updated_at = 5 WHERE id = 'pg_a'"); return put(k, v); };
    await loopsMissing(w.env, 0, undefined, T);
    expect(w.loop('pg_a')).toBeNull();
  });
  it('is taken frame by frame on the page\'s own clock, which is there before the page\'s scripts', async () => {
    const w = world(); w.page('pg_a');
    await loopsMissing(w.env, 0, undefined, T);
    const [shoot, draw] = w.loads;
    expect(shoot!.steps.filter((s) => s.shot)).toHaveLength(LOOP_FRAMES + LOOP_FADE);
    expect(shoot!.maxMs).toBeGreaterThan(0);
    expect(shoot!.html).toContain('data-tiffin="clock"');
    expect(draw!.html).toBe('<!doctype html>');
    // A page with no head, and one with only a <header> (Four words in one breath, staging): before everything it runs, its doctype first.
    expect(withClock('<script>a()</script><header>x</header>').startsWith(CLOCK)).toBe(true);
    expect(withClock('<!doctype html><header>x</header>')).toBe('<!doctype html>' + CLOCK + '<header>x</header>');
    expect(withClock('<!doctype html><html lang="en"><head data-x><script>a()</script></head>')).toBe('<!doctype html><html lang="en"><head data-x>' + CLOCK + '<script>a()</script></head>');
  });
  it('is on the maker\'s page beside the cover, at an address of its own, to whoever may have the page\'s files', async () => {
    const w = world({ pg_still0000000: 'still' }); w.page('pg_aaaaaaaaaaaa'); w.page('pg_still0000000');
    await loopsMissing(w.env, 0, undefined, T);
    const m = (await makerOf(w.db, 'pg_aaaaaaaaaaaa'))!.pages, loop = m[0]!.loop!;
    expect(loop).toBe(`/play/pg_aaaaaaaaaaaa/${LOOP_FILE}?v=${T.toString(36)}`);
    expect(m[1]).not.toHaveProperty('loop');
    const env = { ...w.env, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
    const got = async () => (await pages(new Request('https://staging.tiffin.club' + loop), env as never))!;
    expect([(await got()).status, (await got()).headers.get('content-type')]).toEqual([200, 'image/webp']);
    w.raw.exec('UPDATE pages SET lounge_at = NULL');
    expect((await got()).status).toBe(404);
  });
});

describe('the page\'s own clock', () => {
  it('lets time pass as it does, then holds it and moves it on: frames, timers in their order, and the date', async () => {
    const native: (() => void)[] = [], seen: string[] = [];
    let real = 1000;
    const w = { performance: { now: () => real }, Date, document: { getAnimations: () => [] }, requestAnimationFrame: (f: (t: number) => void) => { native.push(() => f(real)); return native.length; }, cancelAnimationFrame: () => undefined, setTimeout: (f: () => void) => { native.push(f); return native.length; }, clearTimeout: () => undefined, setInterval: () => 0, clearInterval: () => undefined, Promise, Map, Reflect, Math, seen } as Record<string, unknown>;
    w.window = w;
    const run = <T,>(code: string): T => vm.runInNewContext(code, vm.isContext(w) ? w : vm.createContext(w)) as T;
    run(CLOCK.replace(/<\/?script[^>]*>/g, ''));
    run("(function f(t){seen.push('frame '+Math.round(t));requestAnimationFrame(f)})(0);setInterval(function(){seen.push('every')},100);setTimeout(function(){seen.push('once '+(new Date()-start))},150);var start=Date.now()");
    const on = async (ms: number) => { const p = run<Promise<unknown>>(`__tfOn(${ms})`); while (native.length) native.shift()!(); await p; };
    run('__tfHold()'); native.length = 0; real = 9000;
    await on(125); await on(125);
    // The real clock ran eight seconds on; the page's moved a quarter of one, and each frame is told so.
    expect(seen[0]).toBe('frame 0');
    expect(seen.slice(1)).toEqual(['every', 'frame 1125', expect.stringMatching(/^once 2[45]\d$/), 'every', 'frame 1250']);
    expect(run('new Date(2020,0,1).getFullYear()+(Date() ? 0 : 1)')).toBe(2020);
  });
});

describe('an animated WebP', () => {
  it('holds each frame\'s picture in turn, without end', () => {
    const b = animated([webp(1, 2, 3), webp(4, 5)], LOOP_W, LOOP_H, 125)!, s = Buffer.from(b).toString('latin1');
    expect([s.slice(0, 4), s.slice(8, 16), Buffer.from(b).readUInt32LE(4)]).toEqual(['RIFF', 'WEBPVP8X', b.length - 8]);
    expect(b[20]! & 2).toBe(2);
    expect([Buffer.from(b).readUIntLE(24, 3) + 1, Buffer.from(b).readUIntLE(27, 3) + 1]).toEqual([LOOP_W, LOOP_H]);
    expect(s.split('ANMF')).toHaveLength(3);
    expect(s).toContain('VP8 \x03\0\0\0\x01\x02\x03\0ANMF');
    expect(animated([webp(1), new Uint8Array([1, 2])], 1, 1, 1)).toBeNull();
  });
});

describe('the card', () => {
  it('fetches its moving cover only on screen, and never where less motion or less data was asked for', () => {
    const src = readFileSync(new URL('../web/src/Loop.tsx', import.meta.url), 'utf8');
    expect(src).toMatch(/new IntersectionObserver/);
    expect(src).toMatch(/\{seen && <img src=\{src\}/);
    expect(src).toMatch(/on && !still\.matches && !saving/);
    expect(src).toMatch(/prefers-reduced-motion: reduce/);
  });
});
