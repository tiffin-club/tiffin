import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/worker.js';
import { publishPage, updatePage } from '../src/page/bundle.js';
import { PHONE } from '../src/make/critic.js';
import { askCheck, checkPage, checksDue, DUE_TICK_MS, HOLD_MS, lookOn, RETRY_MS } from '../src/page/checks.js';
import { d1 } from './d1.js';

/* The looks kept pages wait for (src/page/checks.ts): one row a page, played by the queue or the clock, whichever comes. */
const GOOD = '<!doctype html><html><head><title>Banff</title></head><body><section class="face front"><h1>Front</h1></section><section class="face back"><a href="https://example.com">s</a></section><script>window.tiffinTime=function(t,d){}</script></body></html>';
const SAME: Record<string, unknown> = { p1: 'A', p2: 'B', p3: 'C', p4: 'D', frames: 5 };
const T = Date.UTC(2026, 11, 19, 20);
const pass = (ms: number): void => { vi.setSystemTime(Date.now() + ms); };
beforeEach(() => { vi.useFakeTimers({ now: T, toFake: ['Date'] }); });
afterEach(() => { vi.useRealTimers(); });

/** A box that answers, throws what `errors` says on the phone, or is down; `during` runs as it plays the phone. */
function box(o: { /** What the phone saw, other than a page that moves. */ see?: Record<string, unknown>; errors?: string[]; down?: boolean; /** Too heavy for it: the page gets no answer, or one on the phone alone, and an empty page opens. */ heavy?: 'all' | 'wide'; during?: () => Promise<unknown>; ms?: number } = {}) {
  const n = { calls: 0, /** Of the page, and not of an empty one. */ plays: 0 };
  const fetch = async (_u: string, init: { body: string }) => {
    n.calls++; pass(o.ms ?? 1000);
    if (o.down) return new Response('', { status: 504 });
    const loads = (JSON.parse(init.body) as { loads: { viewport: { width: number }; steps: unknown[] }[] }).loads;
    if (!loads[0]!.steps.length) return Response.json({ outs: [{ ok: true, outputs: [] }] });
    n.plays++;
    if (o.heavy === 'all' || (o.heavy && loads.length > 1)) return new Response('', { status: 504 });
    if (loads.length === 1) await o.during?.();
    return Response.json({ outs: loads.map((l) => (l.viewport.width === 390 && l.steps.length === PHONE.steps.length
      ? { ok: true, outputs: PHONE.names.map((k) => ({ ...SAME, ...o.see })[k] ?? null), errors: o.errors ?? [] } : { ok: true, outputs: [true, [], true, []] })) });
  };
  return { n, CSIDE: { fetch } as unknown as Fetcher };
}
function world() {
  const { db, raw } = d1(), kept = new Map<string, string>();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
  const R2 = {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, json: async () => JSON.parse(kept.get(k)!), arrayBuffer: async () => new TextEncoder().encode(kept.get(k)!).buffer, httpMetadata: {} } : null),
    head: async (k: string) => (kept.has(k) ? {} : null),
    delete: async (k: string) => { kept.delete(k); },
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, size: kept.get(key)!.length })) }),
  } as unknown as R2Bucket;
  const row = (id: string) => raw.prepare('SELECT state, tries, next_at, paid FROM page_checks WHERE page_id = ?').get(id) as { state: string; tries: number; next_at: number; paid: number } | undefined;
  const meta = (id: string) => raw.prepare('SELECT unchecked, gate FROM page_meta WHERE page_id = ?').get(id) as { unchecked: number | null; gate: string | null };
  const looks = () => (raw.prepare("SELECT n FROM spend WHERE key = 'look:g_1'").get() as { n: number } | undefined)?.n ?? 0;
  /** A page kept with no eyes on it, that waits for its look. */
  const page = async (word = 'Front'): Promise<string> => {
    const [m] = await publishPage({ DB: db, R2 } as never, 'g_1', { subject: 'Banff', title: word, html: GOOD.replace('Front', word) }, fetch, 'person');
    const { id } = m as { id: string };
    await askCheck(db, id);
    return id;
  };
  return { db, raw, R2, row, meta, looks, page, env: (b: { CSIDE: Fetcher }, more = {}) => ({ DB: db, R2, CSIDE: b.CSIDE, ...more }) as never };
}

describe('a page that waits for its look', () => {
  it('is played once, though it is asked for twice, and its gates are kept', async () => {
    const w = world(), id = await w.page(), b = box({ during: async () => { expect(await checkPage(w.env(b), id)).toEqual({ state: 'idle' }); } });
    expect(await checkPage(w.env(b), id)).toEqual({ state: 'passed' });
    expect(await checkPage(w.env(b), id)).toEqual({ state: 'idle' });
    expect([b.n.calls, w.looks()]).toEqual([2, 1]);
    expect(w.row(id)).toMatchObject({ state: 'passed', tries: 1 });
    expect(w.meta(id).unchecked).toBeNull();
    expect(JSON.parse(w.meta(id).gate!)).toMatchObject({ g2: 'pass', g3: 'pass' });
  });

  it('that fails stays up, with what was found kept for its maker', async () => {
    const w = world(), id = await w.page();
    expect(await checkPage(w.env(box({ errors: ['x is not defined'] })), id)).toEqual({ state: 'failed' });
    expect(w.raw.prepare('SELECT disabled_at, deleted_at FROM pages WHERE id = ?').get(id)).toEqual({ disabled_at: null, deleted_at: null });
    expect(JSON.parse(w.meta(id).gate!)).toMatchObject({ g2: 'fail' });
  });

  it('keeps what was found by its code, for its maker to say in a word', async () => {
    const w = world(), id = await w.page(), still = await w.page('Still');
    await checkPage(w.env(box({ errors: ['x is not defined'] })), id);
    expect((await lookOn(w.db, id)).fixes).toEqual(['LOOK', 'THROWS']);
    // Its first screen stood still and showed no picture: it plays, and that is found of it.
    await checkPage(w.env(box({ see: { p2: 'A' } })), still);
    expect([w.row(still)!.state, (await lookOn(w.db, still)).fixes]).toEqual(['passed', ['POSTER']]);
    // Of a change they are not shown yet, or that did not pass, nothing is said; nor of one that waits for their word, which nothing has played.
    const now = (sql: string) => { w.raw.prepare(`UPDATE page_checks SET ${sql} WHERE page_id = ?`).run(still); return lookOn(w.db, still).then((l) => l.fixes); };
    expect([await now("next = 'n1'"), await now('yours = 1'), await now("state = 'failed'"), await now("next = NULL, yours = 0, state = 'passed'")]).toEqual([undefined, undefined, undefined, ['POSTER']]);
    // Changed since, it is another page: what was found of the one before is not said of it.
    await askCheck(w.db, still);
    expect((await lookOn(w.db, still)).fixes).toBeUndefined();
  });

  it('is told screen by screen to its maker, and holds nothing back', async () => {
    const w = world(), id = await w.page(), kind = (verdict: string, ...codes: string[]) => ({ verdict, screens: [], fixes: codes.map((code) => ({ code })) });
    const now = (state: string, devices: object | null, more = 'next = NULL') => { w.raw.prepare(`UPDATE page_checks SET state = ?, found = ?, next_at = ?, ${more} WHERE page_id = ?`).run(state, devices && JSON.stringify({ says: [], codes: [], devices }), Date.now(), id); return lookOn(w.db, id); };
    const none = { phone: 'unchecked', tablet: 'unchecked', web: 'unchecked' };
    // On: nothing is known of any screen, and none is said to be.
    expect(await now('waiting', null)).toEqual({ look: { is: 'waiting', on: none } });
    // A try that is far off is not on.
    expect(await lookOn(w.db, id, Date.now() - HOLD_MS - 1)).toEqual({});
    // In: each kind of screen by what was found there, and that to be said. What only an agent has use for is no mark on it.
    expect(await now('passed', { phone: kind('fix', 'STILL', 'SLOW_FRAME'), tablet: kind('ok'), web: kind('fix', 'WIDE_COLUMN') })).toEqual({ fixes: ['WIDE_COLUMN'], look: { is: 'passed', on: { phone: 'ok', tablet: 'ok', web: 'fix' } } });
    expect((await now('failed', { phone: kind('fix', 'H_OVERFLOW'), tablet: kind('unchecked'), web: kind('unchecked') })).look).toEqual({ is: 'failed', on: { ...none, phone: 'fix' } });
    // Nothing could play it: nothing is said of a screen.
    expect(await now('stuck', null)).toEqual({});
    // Of a change of it: that it is looked at; of one that waits for their word, nothing.
    const ok = { phone: kind('ok'), tablet: kind('ok'), web: kind('ok') };
    expect((await now('waiting', null, "next = 'n1', yours = 0")).look?.is).toBe('waiting'); expect((await now('passed', ok)).look?.is).toBe('passed');
    expect(await now('passed', ok, "next = 'n1', yours = 1")).toEqual({});
    w.raw.prepare("UPDATE page_checks SET next = 'n1', yours = 1, state = 'failed' WHERE page_id = ?").run(id); expect(await lookOn(w.db, id)).toEqual({});
  });

  it('is tried again, each time later, counted once in its maker\'s day, then stands as stuck', async () => {
    const w = world(), id = await w.page(), b = box({ down: true });
    for (const [i, wait] of RETRY_MS.entries()) {
      expect(await checkPage(w.env(b), id)).toEqual({ state: 'waiting', next: Date.now() + wait });
      expect(await checkPage(w.env(b), id)).toEqual({ state: 'idle' });
      expect(w.row(id)).toMatchObject({ state: 'waiting', tries: i + 1 });
      pass(wait);
    }
    expect(await checkPage(w.env(b), id)).toEqual({ state: 'stuck' });
    expect([w.row(id)!.state, w.meta(id).unchecked, w.looks()]).toEqual(['stuck', 1, 1]);
  });

  it('too heavy for a browser that is well, is tried once more and no more: a person opens it', async () => {
    const w = world(), id = await w.page(), b = box({ heavy: 'all' });
    expect(await checkPage(w.env(b), id)).toEqual({ state: 'waiting', next: Date.now() + RETRY_MS[0] });
    const once = b.n.plays;
    pass(RETRY_MS[0]);
    expect(await checkPage(w.env(b), id)).toEqual({ state: 'stuck' });
    expect([w.row(id)!.tries, w.meta(id).unchecked, b.n.plays]).toEqual([2, 1, once * 2]);
    // Silent at first, then well and too heavy: the tries a silent browser had are not given again.
    const late = await w.page('Late');
    for (const wait of RETRY_MS.slice(0, 2)) { expect(await checkPage(w.env(box({ down: true })), late)).toMatchObject({ state: 'waiting' }); pass(wait); }
    expect(await checkPage(w.env(b), late)).toEqual({ state: 'stuck' });
    // Played on the phone alone both times, it stands by that.
    const wide = await w.page('Wide'), c = box({ heavy: 'wide' });
    expect(await checkPage(w.env(c), wide)).toMatchObject({ state: 'waiting' });
    pass(RETRY_MS[0]);
    expect([await checkPage(w.env(c), wide), w.row(wide)!.tries, w.meta(wide).unchecked]).toEqual([{ state: 'passed' }, 2, null]);
  });

  it('waits for the next day where its maker\'s day is spent, and that is no try', async () => {
    const w = world(), id = await w.page(), b = box();
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES ('look:g_1', '2026-12-19', 5)").run();
    const next = Date.UTC(2026, 11, 20);
    expect(await checkPage(w.env(b, { LOOKS_PER_DAY: '5' }), id)).toEqual({ state: 'waiting', next });
    expect([b.n.calls, w.row(id)]).toEqual([0, { state: 'waiting', tries: 0, next_at: next, paid: 0 }]);
    vi.setSystemTime(next);
    expect(await checkPage(w.env(b, { LOOKS_PER_DAY: '5' }), id)).toEqual({ state: 'passed' });
  });

  it('changed while it plays: what that look found is dropped', async () => {
    const w = world(), id = await w.page();
    const b = box({ errors: ['old is not defined'], during: async () => { await updatePage({ DB: w.db, R2: w.R2, CSIDE: box().CSIDE } as never, 'g_1', id, { html: GOOD.replace('Front', 'New') }, fetch, 'person'); } });
    expect(await checkPage(w.env(b), id)).toEqual({ state: 'idle' });
    expect(w.row(id)!.state).toBe('passed');
    expect(JSON.parse(w.meta(id).gate!)).toMatchObject({ g2: 'pass' });
    // A file put in its place asks again: the row is the newer ask's.
    const two = await w.page('Two');
    expect(await checkPage(w.env(box({ errors: ['old'], during: () => askCheck(w.db, two) })), two)).toEqual({ state: 'idle' });
    expect(w.row(two)).toMatchObject({ state: 'waiting', tries: 0 });
  });

  it('in the Trash is not played', async () => {
    const w = world(), id = await w.page(), b = box();
    w.raw.prepare('UPDATE pages SET deleted_at = 1 WHERE id = ?').run(id);
    expect([await checkPage(w.env(b), id), await checksDue(w.env(b)), b.n.calls]).toEqual([{ state: 'idle' }, { looked: [], left: 0 }, 0]);
  });
});

describe('the clock and the queue', () => {
  it('the clock plays the pages due, oldest first, and starts none past its time', async () => {
    const w = world(), ids: string[] = [];
    for (const word of ['One', 'Two', 'Three']) { ids.push(await w.page(word)); pass(1000); }
    expect(await checksDue(w.env(box({ ms: DUE_TICK_MS / 2 + 1 })))).toEqual({ looked: [ids[0]], left: 2 });
    expect(await checksDue(w.env(box()))).toEqual({ looked: ids.slice(1), left: 0 });
  });

  it('a message plays its page and is acked; with no answer it comes back when the page is due', async () => {
    const w = world(), one = await w.page('One'), two = await w.page('Two'), s: unknown[] = [];
    const message = (look: string) => ({ body: { look }, attempts: 1, ack() { s.push('ack'); }, retry(o: unknown) { s.push(o); } });
    await worker.queue({ messages: [message(one), message(one)] } as never, w.env(box()));
    await worker.queue({ messages: [message(two)] } as never, w.env(box({ down: true })));
    expect(s).toEqual(['ack', 'ack', { delaySeconds: RETRY_MS[0] / 1000 }]);
    expect([w.row(one)!.state, w.row(two)!.state]).toEqual(['passed', 'waiting']);
  });
});
