import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { publishPage } from '../src/page/bundle.js';
import { PHONE } from '../src/make/critic.js';
import { hygiene } from '../src/make/hygiene.js';
import { cachedLook, keepLook, KEPT_MS, REFUSED_MS } from '../src/make/looks.js';
import { metered } from '../src/make/meter.js';
import { verdictOf } from '../src/make/verdict.js';
import { DUE_TICK_MS, lookDue } from '../src/page/due.js';
import { d1 } from './d1.js';

/*
 * The upload check at least cost (docs/UPLOAD_CHECK.md): static before the box, never the same look twice, the phone
 * first, and a day's budget that puts a look off instead of refusing. Each case counts what C-Side was asked.
 */
const GOOD = '<!doctype html><html><head><title>Banff</title></head><body><section class="face front"><h1>Front</h1></section><section class="face back"><a href="https://example.com">s</a></section><script>window.tiffinTime=function(t,d){}</script></body></html>';
const SAME = { p1: 'A', p2: 'B', p3: 'C', p4: 'D', frames: 5 };
const KEY = ['-----BEGIN RSA PRIVATE KEY-----', 'MIIEowIBAAKCAQEAx', '-----END RSA PRIVATE KEY-----'].join('\n');

/** A box that counts each call and each load; the phone answers with SAME and `errors`, the other screens with nothing. */
function box(errors: string[] = [], clock?: { t: number }) {
  const n = { calls: 0, loads: [] as number[] };
  const fetch = async (_u: string, init: { body: string }) => {
    const loads = (JSON.parse(init.body) as { loads: { viewport: { width: number }; steps: unknown[] }[] }).loads;
    n.calls++; n.loads.push(loads.length);
    if (clock) clock.t += 20_000;
    return Response.json({ outs: loads.map((l) => (l.viewport.width === 390 && l.steps.length === PHONE.steps.length
      ? { ok: true, outputs: PHONE.names.map((k) => (SAME as Record<string, unknown>)[k] ?? null), errors }
      : l.viewport.width === 390 ? { ok: true, outputs: [4, errors, []], errors } : { ok: true, outputs: [true, [], true, []] })) });
  };
  return { n, CSIDE: { fetch } as unknown as Fetcher };
}

function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
  const kept = new Map<string, string>();
  const R2 = {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, arrayBuffer: async () => new TextEncoder().encode(kept.get(k)!).buffer, httpMetadata: {} } : null),
    delete: async () => undefined,
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, size: kept.get(key)!.length })) }),
  } as unknown as R2Bucket;
  return { db, raw, R2 };
}
const up = (html: string, extra: Record<string, unknown> = {}) => ({ subject: 'Banff', title: 'Banff', html, ...extra });

describe('S1 hygiene: a secret refuses, a path is told, ordinary text passes', () => {
  it('names the kind, the file and the line, and never repeats the secret', () => {
    const got = hygiene(`<p>hi</p>\n<pre>${KEY}</pre>`);
    expect(got.refuse).toEqual([expect.objectContaining({ code: 'SECRET', at: 'the html:2', says: expect.stringMatching(/^the html line 2 holds a private key; anyone with the page's link/) })]);
    expect(JSON.stringify(got)).not.toContain('MIIEowIBAAKCAQEAx');
    expect(hygiene('', [{ name: 'app.js', text: 'const x = 1;\nconst k = "ghp_' + 'a'.repeat(36) + '";' }]).refuse[0]).toMatchObject({ at: 'app.js:2' });
    expect(hygiene('', [{ name: 'env.json', text: '{}\nOPENAI_API_KEY=sk-abcdefghijklmnopqrstuvwxyz0123456789' }]).refuse.length).toBeGreaterThan(0);
  });
  it('lets ordinary pages through: words about keys, short ids, pictures are not read', () => {
    expect(hygiene('<p>Your API key goes in settings. token=abc. sk-short. AKIA in a sentence.</p><script>const PASSWORD_MIN=8</script>').refuse).toEqual([]);
    expect(hygiene('', [{ name: 'pic.png', text: KEY }]).refuse).toEqual([]);
  });
  it('tells a machine path, refuses nothing for it', () => {
    const got = hygiene('<img src="file:///Users/kim/Desktop/a.png">');
    expect(got.refuse).toEqual([]);
    expect(got.tell).toEqual([expect.stringMatching(/line 1 names a path on the machine/)]);
  });
});

describe('static before the box: a page the text refuses never wakes C-Side', () => {
  it('a secret in the html or in a script file is refused with no look and no file fetched', async () => {
    const w = world(), b = box();
    const [bad, status] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE }, 'g_1', up(GOOD.replace('</body>', `<pre>${KEY}</pre></body>`)), fetch, 'person');
    expect(status).toBe(422);
    expect(bad).toMatchObject({ error: 'CHECK_FAILED', faults: [{ code: 'SECRET' }] });
    const [bad2, s2] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE }, 'g_1', up(GOOD.replace('</body>', '<script src="assets/app.js"></script></body>'), { assets: [{ name: 'app.js', base64: btoa('var k="sk-ant-' + 'x'.repeat(40) + '";') }] }), fetch, 'person');
    expect(s2).toBe(422);
    expect(bad2).toMatchObject({ faults: [{ code: 'SECRET', at: 'app.js:1' }] });
    expect(b.n.calls).toBe(0);
  });
  it('an import from a host a page may not reach fails G1 before the box, wherever a box is bound', async () => {
    const w = world(), b = box();
    const [bad, status] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE }, 'g_1', up(GOOD.replace('</body>', '<script type="module">import x from "https://evil.example/x.js";</script></body>')), fetch, 'person');
    expect(status).toBe(422);
    expect(bad).toMatchObject({ gates: { g1: 'fail' } });
    expect(b.n.calls).toBe(0);
  });
});

describe('the phone first, and never the same look twice', () => {
  it('a page that throws on the phone costs one screen: one call, one load', async () => {
    const w = world(), b = box(['ReferenceError: three is not defined']);
    const [bad, status] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE }, 'g_1', up(GOOD), fetch, 'person');
    expect(status).toBe(422);
    expect(bad).toMatchObject({ gates: { g2: 'fail' } });
    expect(b.n.loads).toEqual([1]);
  });
  it('a page that plays on the phone is played on the other screens after it, in a second call to the same box', async () => {
    const w = world(), b = box();
    expect((await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE }, 'g_1', up(GOOD), fetch, 'person'))[1]).toBe(200);
    expect(b.n.loads).toEqual([1, 5]);
  });
  it('the same html and files sent again reuse the look: no call, the same gates; a changed page is looked at once', async () => {
    const w = world(), b = box();
    const [first] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE }, 'g_1', up(GOOD), fetch, 'person');
    const [again, status] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE }, 'g_1', up(GOOD, { title: 'Banff again' }), fetch, 'hermes');
    expect(status).toBe(200);
    expect(b.n.calls).toBe(2);
    expect((again as { gates: object }).gates).toMatchObject({ g1: (first as { gates: { g1: string } }).gates.g1, g2: 'pass', g3: 'pass' });
    await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE }, 'g_1', up(GOOD.replace('Front', 'Front v2')), fetch, 'person');
    expect(b.n.calls).toBe(4);
  });
  it('a refusal is reused for a day, a kept look for 30 days, and nothing after', async () => {
    const w = world(), t = Date.UTC(2026, 11, 19), gates = verdictOf({ html: GOOD, look: null, now: t });
    await keepLook(w.db, 'refused', { faults: [{ code: 'LOOK', at: 'phone', says: 'x' }], looked: true, gates }, t);
    await keepLook(w.db, 'kept', { faults: [], looked: true, gates }, t);
    expect(await cachedLook(w.db, 'refused', t + REFUSED_MS - 1)).not.toBeNull();
    expect(await cachedLook(w.db, 'refused', t + REFUSED_MS + 1)).toBeNull();
    expect(await cachedLook(w.db, 'kept', t + KEPT_MS - 1)).not.toBeNull();
    expect(await cachedLook(w.db, 'kept', t + KEPT_MS + 1)).toBeNull();
  });
});

describe('a page kept without being played says why, first, so "unchecked" is read neither as a pass nor as a fault', () => {
  it('where tiffin\'s browser gave no answer, as six heavy works handed over on 12-23', async () => {
    const w = world(), CSIDE = { fetch: async () => new Response('', { status: 504 }) } as unknown as Fetcher;
    const [m, status] = await publishPage({ DB: w.db, R2: w.R2, CSIDE } as never, 'g_1', up(GOOD), fetch, 'person');
    expect(status).toBe(200);
    expect((m as { advice: string[] }).advice[0]).toMatch(/^kept without being played first: tiffin's own browser gave no answer for it.*change nothing for this.*open it on their phone/);
  });
  it('and says nothing of it where the page was played', async () => {
    const w = world(), [m] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: box().CSIDE } as never, 'g_1', up(GOOD), fetch, 'person');
    expect(((m as { advice?: string[] }).advice ?? []).join()).not.toContain('without being played');
  });
});

describe('a day\'s budget: past it the page goes up unchecked, and is looked at as soon as the day has room', () => {
  // The upload stamps its due day with Date.now(): the test's clock is the system's too, or the test turns on the calendar (it broke on 2026-12-20).
  afterEach(() => { vi.restoreAllMocks(); });
  it('puts the look off instead of trying it, refuses nothing for the budget, and plays it once there is room, oldest first', async () => {
    const w = world(), clock = { t: Date.UTC(2026, 11, 19, 20) }, b = box([], clock);
    vi.spyOn(Date, 'now').mockImplementation(() => clock.t);
    // A day of 100 box seconds: the eyes' share is under one hold, so no look fits today.
    const env = (perDay: number) => metered({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE, CSIDE_DAY_SECONDS: String(perDay) } as never, () => clock.t) as never;
    const [m, status] = await publishPage(env(100), 'g_1', up(GOOD), fetch, 'person');
    expect(status).toBe(200);
    const id = (m as { id: string }).id;
    expect(b.n.calls).toBe(0);
    expect((m as { advice: string[] }).advice[0]).toMatch(/^kept without being played first: .*as much as it may today, and plays this page by itself.*change nothing for this/);
    expect(w.raw.prepare('SELECT unchecked, look_due FROM page_meta WHERE page_id = ?').get(id)).toEqual({ unchecked: 1, look_due: expect.any(Number) });
    // The same day, still past the budget: nothing reaches the box, and it keeps its place.
    expect(await lookDue(env(100), 4, clock.t)).toMatchObject({ looked: [], deferred: true });
    expect(b.n.calls).toBe(0);
    // The same day, once the day has room (owner 12-21: no waiting for the next UTC day): played once, its gates kept, no longer due or unchecked.
    clock.t = Date.UTC(2026, 11, 19, 20, 30);
    const d = await lookDue(env(100_000), 4, clock.t);
    expect(d).toMatchObject({ looked: [id], left: 0, deferred: false });
    expect(b.n.loads).toEqual([1, 5]);
    const row = w.raw.prepare('SELECT unchecked, look_due, gate FROM page_meta WHERE page_id = ?').get(id) as { unchecked: number | null; look_due: number | null; gate: string };
    expect(row).toMatchObject({ unchecked: null, look_due: null });
    expect(JSON.parse(row.gate)).toMatchObject({ g2: 'pass', g3: 'pass' });
  });
  it('starts no look past its time in a tick, so the next tick never plays the same pages beside it', async () => {
    const w = world(), clock = { t: Date.UTC(2026, 11, 19, 20) }, b = box([], clock);
    vi.spyOn(Date, 'now').mockImplementation(() => clock.t);
    const ids: string[] = [];
    for (const n of [1, 2, 3]) {
      const [m] = await publishPage(metered({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE, CSIDE_DAY_SECONDS: '100' } as never, () => clock.t) as never, 'g_1', up(GOOD.replace('Front', `Front ${n}`)), fetch, 'person');
      ids.push((m as { id: string }).id);
      clock.t += 1000;
    }
    // A box that takes most of the tick's time for each call: the first look runs past it, the others wait.
    const slow = { fetch: async (u: string, i: never) => { clock.t += DUE_TICK_MS / 2 + 1; return b.CSIDE.fetch(u, i); } } as unknown as Fetcher;
    const env = metered({ DB: w.db, R2: w.R2, CSIDE: slow, CSIDE_DAY_SECONDS: '100000' } as never, () => clock.t) as never;
    const d = await lookDue(env, 12, clock.t);
    expect(d.looked).toEqual([ids[0]]);
    expect(d.left).toBe(2);
    expect(w.raw.prepare('SELECT count(*) AS n FROM page_meta WHERE look_due IS NOT NULL').get()).toEqual({ n: 2 });
  });
  it('a page still past the budget the next day keeps its place', async () => {
    const w = world(), clock = { t: Date.UTC(2026, 11, 19, 20) }, b = box([], clock);
    vi.spyOn(Date, 'now').mockImplementation(() => clock.t);
    const env = metered({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE, CSIDE_DAY_SECONDS: '100' } as never, () => clock.t) as never;
    const [m] = await publishPage(env, 'g_1', up(GOOD), fetch, 'person');
    const due = (w.raw.prepare('SELECT look_due FROM page_meta WHERE page_id = ?').get((m as { id: string }).id) as { look_due: number }).look_due;
    clock.t = Date.UTC(2026, 11, 20, 1);
    expect(await lookDue(env, 4, clock.t)).toMatchObject({ looked: [], deferred: true });
    expect(w.raw.prepare('SELECT look_due FROM page_meta WHERE page_id = ?').get((m as { id: string }).id)).toEqual({ look_due: due });
    expect(b.n.calls).toBe(0);
  });
});

describe('the frame contract C-Side honours (optional for a page)', () => {
  it('settles at once when a page says its first frame is drawn, by either name', () => {
    const box = readFileSync(new URL('../../cside/box/server.mjs', import.meta.url), 'utf8');
    expect(box).toMatch(/window\.__campsiteDrawn \|\| window\.__frameReady === true/);
  });
});
