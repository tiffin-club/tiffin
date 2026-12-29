import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import core from '../src/core.js';
import { d1 } from './d1.js';
import { WAKES_MS } from '../src/make/critic.js';
import { BOX_WAIT_S, COVER_MS, COVER_NAME, coverMissing, COVERS_PER_TICK, GIVE_UP_AFTER, SETTLED_MS, widen } from '../src/page/covers.js';
import { cardPictures, type Store } from '../src/store/read.js';
import { TEST_DOMAIN } from '../src/gate.js';
import { sentTo } from './box.js';

// A shot of a page with something on it, and one of a single colour: a 390×844 JPEG of one colour is under 4 KB
// (measured on staging 2026-12-21: probe-measure's all-black cover, 2,745 B; the emptiest real page, 4,971 B).
const JPEG = '/9j/' + 'Q'.repeat(8000);
const FLAT = '/9j/' + 'A'.repeat(3600);
const T = 1_800_000_000_000;

function bucket(): R2Bucket & { keys: Map<string, Uint8Array> } {
  const keys = new Map<string, Uint8Array>(), told = new Map<string, Record<string, string>>();
  const obj = (k: string) => { const b = keys.get(k)!; return { key: k, size: b.length, text: async () => new TextDecoder().decode(b), arrayBuffer: async () => b.buffer, httpMetadata: { contentType: k.endsWith('.png') ? 'image/png' : undefined }, customMetadata: told.get(k) }; };
  return {
    keys,
    get: async (k: string) => (keys.has(k) ? obj(k) : null),
    head: async (k: string) => (keys.has(k) ? obj(k) : null),
    put: async (k: string, v: string | Uint8Array, o?: { customMetadata?: Record<string, string> }) => { keys.set(k, typeof v === 'string' ? new TextEncoder().encode(v) : v); if (o?.customMetadata) told.set(k, o.customMetadata); else told.delete(k); },
    delete: async (k: string) => { keys.delete(k); },
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...keys.keys()].filter((k) => k.startsWith(prefix)).map(obj) }),
  } as unknown as R2Bucket & { keys: Map<string, Uint8Array> };
}

/** C-Side answering the front shots (at 1.5 s, then at 6 s): JPEGs, nothing for the pages named, or the shots given a page. */
function eyes(fails: string[] = [], shots: Record<string, [string, string]> = {}): { CSIDE: Fetcher; asked: { box: string; html: string; files: { name: string; type: string }[]; steps: unknown[] }[] } {
  const asked: { box: string; html: string; files: { name: string; type: string }[]; steps: unknown[] }[] = [];
  return {
    asked,
    CSIDE: { fetch: async (_u: string, init: RequestInit & { headers: Record<string, string> }) => {
      const body = await sentTo(init), box = init.headers['x-box']!, html = body.loads[0]!.html!;
      asked.push({ box, html, files: body.files, steps: body.loads[0]!.steps });
      const own = Object.entries(shots).find(([id]) => html.includes(`>${id}<`))?.[1] ?? [JPEG, JPEG];
      return Response.json({ outs: [fails.some((f) => html.includes(`>${f}<`)) ? { ok: false } : { ok: true, outputs: [null, own[0], null, own[1]] }] });
    } } as unknown as Fetcher,
  };
}

function world() {
  const { db, raw } = d1(), r2 = bucket();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_1', 'tides', 'Tides', 1, 1)").run();
  const page = (id: string, cover: string | null, at = T - SETTLED_MS - 1, hidden: number | null = null) => {
    raw.prepare('INSERT INTO pages (id, track_id, made_by, title, cover, made_at, updated_at, hidden_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, 'tr_1', 'g_1', id, cover, at, at, hidden);
    void r2.put(`pages/${id}/index.html`, `<html><head></head><body><img src="assets/photo.png">${id}</body></html>`);
    void r2.put(`pages/${id}/assets/photo.png`, new Uint8Array([137, 80, 78, 71]));
  };
  const cover = (id: string) => (raw.prepare('SELECT cover FROM pages WHERE id = ?').get(id) as { cover: string | null }).cover;
  return { db, raw, r2, page, cover };
}

describe('a kept page with no picture is shot as the look shoots its front', () => {
  it('shoots only pages that have none, keeps the front as their cover, and a second run shoots nothing', async () => {
    const w = world(), e = eyes();
    w.page('pg_old', null); w.page('pg_has', 'web-1.jpg'); w.page('pg_hidden', null, undefined, 1); w.page('pg_new', null, T - 1000);
    const env = { DB: w.db, R2: w.r2, CSIDE: e.CSIDE };
    expect(await coverMissing(env, 12, T)).toEqual({ shot: ['pg_old'], failed: [], left: 0 });
    expect(w.cover('pg_old')).toBe(COVER_NAME);
    expect(w.r2.keys.has(`pages/pg_old/assets/${COVER_NAME}`)).toBe(true);
    expect(w.cover('pg_has')).toBe('web-1.jpg');
    expect(w.cover('pg_hidden')).toBeNull();
    // Played with its own files beside it, as the look plays it.
    expect(e.asked[0]!.files.some((f) => f.type === 'image/png')).toBe(true);
    // One box for them all: a box's name picks its container.
    expect(e.asked[0]!.box).toBe('covers');
    expect(await coverMissing(env, 12, T)).toEqual({ shot: [], failed: [], left: 0 });
    expect(e.asked).toHaveLength(1);
  });

  it('a page whose shot fails ends the tick: it is not tried again for a week, the rest wait for the next tick', async () => {
    const w = world(), e = eyes(['pg_bad']);
    w.page('pg_bad', null); w.page('pg_good', null, T - SETTLED_MS - 2);
    const env = { DB: w.db, R2: w.r2, CSIDE: e.CSIDE };
    // A box that fails one page is still busy with it (an abandoned load is not stopped), so the next would only queue behind it.
    expect(await coverMissing(env, 12, T)).toEqual({ shot: [], failed: ['pg_bad'], left: 1 });
    expect(e.asked).toHaveLength(1);
    expect(await coverMissing(env, 12, T + 60_000)).toEqual({ shot: ['pg_good'], failed: [], left: 0 });
  });

  it('a box that does not answer counts against no page: the page waits an hour, and the next tick wakes no box for it', async () => {
    const w = world(), e = eyes();
    w.page('pg_cold', null);
    let up = false;
    const box = { fetch: async (u: string, init: never) => (up ? e.CSIDE.fetch(u, init) : new Response('starting', { status: 503 })) } as unknown as Fetcher;
    const env = { DB: w.db, R2: w.r2, CSIDE: box };
    expect(await coverMissing(env, 12, T)).toEqual({ shot: [], failed: [], left: 1, down: 'C-Side 503: starting' });
    // The page waits (boxFailed), so the tick after it asks no box for it: a box that keeps failing a page is not woken every half hour.
    expect(await coverMissing(env, 12, T + 60_000)).toEqual({ shot: [], failed: [], left: 0 });
    up = true;
    expect(await coverMissing(env, 12, T + BOX_WAIT_S[0] * 1000 + 1)).toEqual({ shot: ['pg_cold'], failed: [], left: 0 });
  });

  it('a page the box cannot play in time is held a day, so it no longer blocks the pages behind it', async () => {
    const w = world(), e = eyes();
    w.page('pg_slow', null, T - SETTLED_MS - 1);
    w.page('pg_next', null, T - SETTLED_MS - 2);
    const box = { fetch: async (u: string, init: RequestInit) => {
      const [mine, on] = (init.body as ReadableStream<Uint8Array>).tee();
      if ((await sentTo({ ...init, body: mine })).loads[0]!.html!.includes('>pg_slow<')) throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
      return e.CSIDE.fetch(u, { ...init, body: on } as never);
    } } as unknown as Fetcher;
    const env = { DB: w.db, R2: w.r2, CSIDE: box };
    expect(await coverMissing(env, 12, T)).toEqual({ shot: [], failed: ['pg_slow'], left: 1, down: 'C-Side: The operation was aborted due to timeout' });
    expect(await coverMissing(env, 12, T + 1_800_000)).toEqual({ shot: ['pg_next'], failed: [], left: 0 });
    expect(w.cover('pg_slow')).toBeNull();
    expect((await coverMissing(env, 12, T + 86_400_000 + 1)).failed).toEqual(['pg_slow']);
  });

  it('a page whose shot failed twice is never tried by the clock again, until its held rows are dropped (issue #546)', async () => {
    expect(GIVE_UP_AFTER).toBe(2);
    const w = world();
    w.page('pg_heavy', null);
    let asked = 0;
    const box = { fetch: async () => { asked++; throw new DOMException('The operation was aborted due to timeout', 'TimeoutError'); } } as unknown as Fetcher;
    const env = { DB: w.db, R2: w.r2, CSIDE: box };
    expect((await coverMissing(env, 12, T)).failed).toEqual(['pg_heavy']);
    expect((await coverMissing(env, 12, T + 86_400_000 + 1)).failed).toEqual(['pg_heavy']);
    expect(asked).toBe(2);
    for (const later of [2, 8, 30, 400]) expect(await coverMissing(env, 12, T + later * 86_400_000)).toEqual({ shot: [], failed: [], left: 0 });
    expect(asked).toBe(2);
    // By hand: drop its held rows, and the next tick shoots it.
    w.raw.prepare("DELETE FROM held WHERE key IN ('cover:pg_heavy', 'cover-fails:pg_heavy')").run();
    await coverMissing({ ...env, CSIDE: eyes().CSIDE }, 12, T + 401 * 86_400_000).then((c) => expect(c.shot).toEqual(['pg_heavy']));
  });

  it('a box that is down counts against no page: no page is given up, and each failure waits longer (an hour, six, a day)', async () => {
    const w = world(), e = eyes();
    w.page('pg_fine', null);
    const down = { fetch: async () => new Response('starting', { status: 503 }) } as unknown as Fetcher;
    const env = { DB: w.db, R2: w.r2, CSIDE: down };
    expect((await coverMissing(env, 12, T)).left).toBe(1);
    let t = T;
    for (const wait of BOX_WAIT_S) { t += wait * 1000 + 1; expect((await coverMissing(env, 12, t)).left, `after ${wait} s`).toBe(1); }
    // A day on it still stands there: never given up for the box's fault, and shot as soon as the box answers again.
    expect((await coverMissing({ DB: w.db, R2: w.r2, CSIDE: e.CSIDE }, 12, t + 86_400_001)).shot).toEqual(['pg_fine']);
    // Played once, its next failure starts again at the first wait.
    w.raw.prepare("UPDATE pages SET cover = NULL WHERE id = 'pg_fine'").run();
    const again = t + 86_400_002;
    expect((await coverMissing(env, 12, again)).left).toBe(1);
    expect((await coverMissing(env, 12, again + 3_600_001)).left).toBe(1);
    expect((await coverMissing(env, 12, again + 3_600_002)).left).toBe(0);
  });

  it('a page of 29 MB is shot with every file it has: its cover is what a person opens', async () => {
    const w = world(), e = eyes();
    w.page('pg_big', null);
    for (let i = 0; i < 29; i++) await w.r2.put(`pages/pg_big/assets/sheet-${i}.jpg`, new Uint8Array(1_000_000));
    expect(await coverMissing({ DB: w.db, R2: w.r2, CSIDE: e.CSIDE }, 12, T)).toEqual({ shot: ['pg_big'], failed: [], left: 0 });
    expect(e.asked[0]!.files.filter((f) => f.name.startsWith('sheet-'))).toHaveLength(29);
  });

  it('a page too heavy for its second screen keeps the picture of its first', async () => {
    const w = world(), front = '/9j/' + 'A'.repeat(8000);
    w.page('pg_heavy', null);
    // As the box does (cside/box/server.mjs): told when to stop, it answers with what it has by then; told nothing, the page holds it past its time.
    const CSIDE = { fetch: async (_: string, init: RequestInit) => {
      const [load] = (await sentTo(init)).loads as { maxMs?: number }[];
      if (!(load!.maxMs! >= 60_000 && load!.maxMs! < COVER_MS)) throw new Error('The operation was aborted due to timeout');
      return Response.json({ outs: [{ ok: true, cut: true, outputs: [true, front, null, null] }] });
    } };
    expect(await coverMissing({ DB: w.db, R2: w.r2, CSIDE } as never, 12, T)).toEqual({ shot: ['pg_heavy'], failed: [], left: 0 });
  });

  it('a page still one colour at 6 s is left to draw and shot once more', async () => {
    const w = world(), front = '/9j/' + 'A'.repeat(8000), flat = '/9j/' + 'A'.repeat(2000), asked: { eval?: string }[][] = [];
    w.page('pg_slow_room', null);
    const CSIDE = { fetch: async (_: string, init: RequestInit) => {
      asked.push((await sentTo(init)).loads[0]!.steps as { eval?: string }[]);
      return Response.json({ outs: [{ ok: true, outputs: asked.length === 1 ? [true, flat, true, flat] : [true, front] }] });
    } };
    expect(await coverMissing({ DB: w.db, R2: w.r2, CSIDE } as never, 12, T)).toEqual({ shot: ['pg_slow_room'], failed: [], left: 0 });
    expect(asked).toHaveLength(2);
    expect(asked[1]![0]!.eval).toContain('setTimeout');
  });

  it('the box is told to stop early enough to have woken first', () => {
    const [box, port] = ['instanceGetTimeoutMS', 'portReadyTimeoutMS'].map((k) => Number(new RegExp(`${k}: ([\\d_]+)`).exec(readFileSync(new URL('../../cside/src/index.ts', import.meta.url), 'utf8'))![1]!.replaceAll('_', '')));
    expect(WAKES_MS).toBeGreaterThanOrEqual(box! + port!);
  });

  it('a box is given the time a cold start takes, and less than the pool lets a load take', () => {
    expect(COVER_MS).toBeGreaterThanOrEqual(90_000);
    expect(COVER_MS).toBeLessThan(Number(/LOAD_MS = ([\d_]+)/.exec(readFileSync(new URL('../../cside/src/pool.ts', import.meta.url), 'utf8'))![1]!.replaceAll('_', '')));
    expect(readFileSync(new URL('../src/page/covers.ts', import.meta.url), 'utf8')).toMatch(/frontOf\(env, 'covers', inFocusBox\(html\), await filesOf\(r2, id\), COVER_MS, true\)/);
  });

  it('a page whose shot fails is skipped and counted, not tried again for a week', async () => {
    const w = world(), e = eyes(['pg_bad']);
    w.page('pg_bad', null, T - SETTLED_MS - 2); w.page('pg_good', null);
    const env = { DB: w.db, R2: w.r2, CSIDE: e.CSIDE };
    expect(await coverMissing(env, 12, T)).toEqual({ shot: ['pg_good'], failed: ['pg_bad'], left: 0 });
    expect(w.cover('pg_bad')).toBeNull();
    expect(await coverMissing(env, 12, T + 60_000)).toEqual({ shot: [], failed: [], left: 0 });
    expect((await coverMissing(env, 12, T + 8 * 24 * 3600_000)).failed).toEqual(['pg_bad']);
  });

  it('the front is the first screen at 1.5 s, before a page tells its story on in time (KINETIC ZERO\'s 6 s was its back)', async () => {
    const w = world(), e = eyes([], { pg_flat: [FLAT, JPEG + 'six'] });
    w.page('pg_old', null); w.page('pg_flat', null, T - SETTLED_MS - 2);
    await coverMissing({ DB: w.db, R2: w.r2, CSIDE: e.CSIDE }, 12, T);
    expect(JSON.stringify(e.asked[0]!.steps)).toMatch(/tiffinseek[^\]]*1\.5[\s\S]*"shot"[\s\S]*tiffinseek[^\]]*6[\s\S]*"shot"/);
    const kept = (id: string) => new TextDecoder().decode(w.r2.keys.get(`pages/${id}/assets/${COVER_NAME}`));
    expect(kept('pg_old')).toBe(new TextDecoder().decode(Uint8Array.from(atob(JPEG), (c) => c.charCodeAt(0))));
    // One colour at 1.5 s (a page still starting): the 6 s screen is its cover.
    expect(kept('pg_flat')).toBe(new TextDecoder().decode(Uint8Array.from(atob(JPEG + 'six'), (c) => c.charCodeAt(0))));
  });

  it('a shot of one colour is never kept as a cover: it counts as a failed shot', async () => {
    const w = world(), e = eyes([], { pg_black: [FLAT, FLAT] });
    w.page('pg_black', null);
    expect(await coverMissing({ DB: w.db, R2: w.r2, CSIDE: e.CSIDE }, 12, T)).toEqual({ shot: [], failed: ['pg_black'], left: 0 });
    expect(w.cover('pg_black')).toBeNull();
  });

  it("covers tiffin shot before the front rule are shot once more, and a cover its uploader named stays", async () => {
    const w = world(), e = eyes();
    w.page('pg_six', 'front-focus.jpg'); w.page('pg_nobox', 'look-front.jpg'); w.page('pg_theirs', 'front.jpg'); w.page('pg_done', COVER_NAME);
    const env = { DB: w.db, R2: w.r2, CSIDE: e.CSIDE };
    expect((await coverMissing(env, 12, T)).shot.sort()).toEqual(['pg_nobox', 'pg_six']);
    expect([w.cover('pg_six'), w.cover('pg_nobox'), w.cover('pg_theirs'), w.cover('pg_done')]).toEqual([COVER_NAME, COVER_NAME, 'front.jpg', COVER_NAME]);
    expect((await coverMissing(env, 12, T)).shot).toEqual([]);
  });

  it('a few a tick, telling how many are left', async () => {
    const w = world(), e = eyes();
    for (let i = 0; i < 5; i++) w.page(`pg_${i}`, null, T - SETTLED_MS - i);
    const env = { DB: w.db, R2: w.r2, CSIDE: e.CSIDE };
    expect(await coverMissing(env, 2, T)).toEqual({ shot: ['pg_0', 'pg_1'], failed: [], left: 3 });
    expect((await coverMissing(env, 2, T)).left).toBe(1);
  });

  it("a person's pages come before a test person's, however new the test's are (staging 12-21: 53 test fixtures ahead of the owner's 29)", async () => {
    const w = world(), e = eyes();
    w.raw.prepare(`INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_test-1', 'probe@${TEST_DOMAIN}', 'Test', '', 1)`).run();
    w.page('pg_owner', null, T - SETTLED_MS - 100);
    for (let i = 0; i < 3; i++) {
      w.page(`pg_test${i}`, null, T - SETTLED_MS - i);
      w.raw.prepare("UPDATE pages SET made_by = 'g_test-1' WHERE id = ?").run(`pg_test${i}`);
    }
    expect((await coverMissing({ DB: w.db, R2: w.r2, CSIDE: e.CSIDE }, 1, T)).shot).toEqual(['pg_owner']);
  });

  it('without C-Side nothing is shot', async () => {
    const w = world();
    w.page('pg_old', null);
    expect(await coverMissing({ DB: w.db, R2: w.r2 }, 12, T)).toEqual({ shot: [], failed: [], left: 0 });
  });

  it('runs on every tick of the clock where C-Side is bound', async () => {
    const w = world(), e = eyes();
    w.page('pg_old', null, Date.now() - SETTLED_MS - 1);
    const tick = async (env: object): Promise<void> => {
      const waits: Promise<unknown>[] = [];
      await core.scheduled({} as ScheduledController, { DB: w.db, R2: w.r2, ASSETS: {}, ...env } as never, { waitUntil: (p: Promise<unknown>) => waits.push(p.catch(() => undefined)) } as never);
      await Promise.all(waits);
    };
    await tick({}); expect(w.cover('pg_old')).toBeNull();
    await tick({ CSIDE: e.CSIDE }); expect(w.cover('pg_old')).not.toBeNull();
  });
});

describe("a store tiffin's cards show the store's own photos", () => {
  const store = { origin: 'https://knit.example', host: 'knit.example', name: 'Knit', mark: 'Knit', videos: [],
    kit: { banners: ['https://knit.example/banner.jpg'] },
    items: [
      { name: 'Scarf', images: ['https://knit.example/scarf.jpg'] },
      { name: 'Hat', images: ['https://knit.example/ha"t.jpg'] },
    ] } as unknown as Store;
  it('the cover its banner, each product its photo, and nothing that could break out of the CSS', () => {
    expect(cardPictures(store, ['Scarf', 'Hat', 'Gone'])).toEqual(['https://knit.example/banner.jpg', 'https://knit.example/scarf.jpg', undefined, undefined]);
    expect(cardPictures({ ...store, kit: { banners: [] } }, [])).toEqual(['https://knit.example/scarf.jpg']);
  });
  it("Mine reads each store and its copies for their pictures", () => {
    const routes = readFileSync(new URL('../src/store/routes.ts', import.meta.url), 'utf8'), fork = readFileSync(new URL('../src/store/fork.ts', import.meta.url), 'utf8');
    expect(routes).toMatch(/const stores = await Promise\.all\(rows\.map\(\(r\) => storeOf\(env, r\)/);
    expect(routes).toMatch(/pagesOf\(r, stores\[i\]\)/);
    expect(fork).toMatch(/cardPictures\(copies\[k\]!\.s, d\.pieces\)/);
  });
});

describe('the covers clock', () => {
  it('shoots a whole Mine of pages with no picture in one tick, not a day of ticks (owner 12-21)', () => {
    // Staging 12-21: one person's Mine had 30 pages with no picture, and the clock shot 12 a tick.
    expect(COVERS_PER_TICK).toBeGreaterThanOrEqual(30);
    // A tick still ends inside the lease that keeps two ticks from running at once (src/run/lease.ts): 30 s a page at most.
    expect(COVERS_PER_TICK * 30_000).toBeLessThanOrEqual(15 * 60_000);
  });
});

// Owner 12-25: a page in Focus has the whole width. A picture shot before stood beside the rail's strip, and would widen as the page opens.
describe('a picture shot beside the rail\'s strip is shot once more, at the whole width', () => {
  const old = (w: ReturnType<typeof world>, id: string, reads: boolean) => {
    w.page(id, COVER_NAME);
    void w.r2.put(`pages/${id}/index.html`, `<html><head><style>${reads ? 'main{padding-right:var(--tf-safe-right,0px)}' : ''}</style></head><body><b>${id}</b></body></html>`);
    void w.r2.put(`pages/${id}/assets/${COVER_NAME}`, 'narrow');
  };
  const kept = (w: ReturnType<typeof world>, id: string) => w.r2.keys.get(`pages/${id}/assets/${COVER_NAME}`)!.length;

  it('only where the page reads that edge, and once', async () => {
    const w = world(), e = eyes(), env = { DB: w.db, R2: w.r2, CSIDE: e.CSIDE };
    old(w, 'pg_reads', true); old(w, 'pg_not', false); w.page('pg_theirs', 'cover.jpg');
    expect(await widen(env, T)).toEqual({ shot: ['pg_reads'], failed: [], left: 0 });
    expect(kept(w, 'pg_reads')).toBeGreaterThan(1000); expect(kept(w, 'pg_not')).toBe('narrow'.length);
    expect(e.asked[0]!.html).toContain('--tf-safe-right:0px');
    expect((await widen(env, T + 1)).shot).toEqual([]); expect(e.asked).toHaveLength(1);
  });
  it('never one shot at the whole width already', async () => {
    const w = world(), e = eyes(), env = { DB: w.db, R2: w.r2, CSIDE: e.CSIDE };
    old(w, 'pg_new', true); w.raw.prepare("UPDATE pages SET cover = NULL WHERE id = 'pg_new'").run();
    expect((await coverMissing(env, 12, T)).shot).toEqual(['pg_new']);
    expect((await widen(env, T)).shot).toEqual([]); expect(e.asked).toHaveLength(1);
  });
  it('and where the shot fails the picture it had stays', async () => {
    const w = world(), e = eyes(['pg_heavy']), env = { DB: w.db, R2: w.r2, CSIDE: e.CSIDE };
    old(w, 'pg_heavy', true);
    expect(await widen(env, T)).toEqual({ shot: [], failed: ['pg_heavy'], left: 0 });
    expect(kept(w, 'pg_heavy')).toBe('narrow'.length); expect(w.cover('pg_heavy')).toBe(COVER_NAME);
    expect((await widen(env, T + 1)).failed).toEqual([]);
  });
});
