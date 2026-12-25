import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { PHONE } from '../src/make/critic.js';
import { askCheck, checkPage, checksDue, OWN_MS, TAKE_UP_S } from '../src/page/checks.js';
import { publishPage, revertPage, toLounge, updatePage } from '../src/page/bundle.js';
import { COVER_NAME } from '../src/page/covers.js';
import { d1 } from './d1.js';

/*
 * An upload is answered once the phone has said it plays, and after 25 s at the latest; the rest of its look goes on
 * after the answer, and the looks queue takes up what did not end (src/page/checks.ts). Time is faked: `ms` is how long a
 * box takes for the phone and for the other screens.
 */
const T = 'a'.repeat(32), ORIGIN = 'https://staging.tiffin.club', PIC = '/9j/' + 'A'.repeat(8000);
const html = (word = 'Front', script = ''): string => `<!doctype html><html><head><title>Banff</title></head><body><section class="face front"><h1>${word}</h1></section><section class="face back"><a href="https://example.com">s</a></section><script>window.tiffinTime=function(t,d){}${script}</script></body></html>`;
/** Real time for what is not on the faked clock (hashing, the test's D1) to come to rest between two steps of it. */
const still = ((real) => () => new Promise<void>((r) => { real(r, 2); }))(setTimeout);
beforeEach(() => { vi.useFakeTimers({ now: Date.UTC(2026, 11, 19, 20), toFake: ['Date', 'setTimeout', 'clearTimeout'] }); });
afterEach(() => { vi.useRealTimers(); });

interface Box { phone: number; rest: number; errors?: string[]; late?: string; down?: boolean }
function world(b: Box, more: Record<string, unknown> = {}) {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), waits: Promise<unknown>[] = [], sent: { look: string; delay?: number }[] = [], n = { calls: 0 };
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'g_1', 'c_1', ?)").run(createHash('sha256').update(T).digest('hex'), Date.now() + 90 * 86_400_000);
  const text = (k: string): string => new TextDecoder().decode(kept.get(k));
  const R2 = {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v as ArrayBuffer)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => text(k), json: async () => JSON.parse(text(k)), arrayBuffer: async () => kept.get(k)!.slice().buffer, httpMetadata: {} } : null),
    head: async (k: string) => (kept.has(k) ? {} : null),
    delete: async (k: string) => { kept.delete(k); },
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, size: kept.get(key)!.length })) }),
  } as unknown as R2Bucket;
  const CSIDE = { fetch: async (_u: string, init: { body: string }) => {
    n.calls++;
    const loads = (JSON.parse(init.body) as { loads: { viewport: { width: number }; steps: unknown[] }[] }).loads, phone = loads[0]!.steps.length === PHONE.steps.length;
    await new Promise((r) => setTimeout(r, phone ? b.phone : b.rest));
    if (b.down) return new Response('', { status: 504 });
    const SAME: Record<string, unknown> = { p1: PIC, p2: PIC + 'B', p3: PIC + 'C', p4: PIC + 'D', frames: 5 };
    // What only another screen shows: a blank canvas on it, which never plays.
    const blank = b.late ? [{ kind: b.late, selector: 'canvas', px: '100% blank', css: '' }] : [];
    return Response.json({ outs: loads.map(() => (phone ? { ok: true, outputs: PHONE.names.map((k) => SAME[k] ?? null), errors: b.errors ?? [] } : { ok: true, outputs: [true, blank, true, []] })) });
  } } as unknown as Fetcher;
  const env = { DB: db, R2, CSIDE, APP_ORIGIN: ORIGIN, WAIT: (p: Promise<unknown>) => { waits.push(p); }, LOOKS: { send: async (m: { look: string }, o?: { delaySeconds?: number }) => { sent.push({ look: m.look, delay: o?.delaySeconds }); } }, ...more } as never;
  /** Runs `work` on the faked clock: what it answered and after how long. */
  const timed = async <R>(work: () => Promise<R>): Promise<{ out: R; ms: number }> => {
    const t0 = Date.now(); let ms = -1;
    const p = work().then((out) => { ms = Date.now() - t0; return out; });
    for (let i = 0; i < 400 && ms < 0; i++) { await still(); await vi.advanceTimersByTimeAsync(500); }
    return { out: await p, ms };
  };
  const put = (extra: Record<string, unknown> = {}, by = 'person') => timed(() => publishPage(env, 'g_1', { subject: 'Banff', title: 'Banff', html: html(), ...extra }, fetch, by));
  const call = (name: string, args: Record<string, unknown>) => timed(async () => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env)).json()) as { result: { isError?: boolean; content: { text: string }[]; structuredContent?: Record<string, unknown> } }).result);
  const row = (id: string) => raw.prepare('SELECT state, tries, paid, lounge FROM page_checks WHERE page_id = ?').get(id) as { state: string; tries: number; paid: number; lounge: number } | undefined;
  const page = (id: string) => raw.prepare('SELECT lounge_at, cover FROM pages WHERE id = ?').get(id) as { lounge_at: number | null; cover: string | null };
  const count = (t: string): number => (raw.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
  /** The rest of every look that goes on after an answer. */
  const rest = () => timed(async () => { await Promise.all(waits.splice(0)); });
  return { db, raw, env, kept, sent, n, b, put, call, row, page, count, rest, timed, looks: () => (raw.prepare("SELECT n FROM spend WHERE key = 'look:g_1'").get() as { n: number }).n };
}
type Out = { id: string; checking?: string; lounge?: true; lounge_asked?: true; error?: string };

describe('an upload is answered before its whole look is in', () => {
  it('a phone that takes 40 s: the link within 30 s, "checking", and the result once it is known', async () => {
    const w = world({ phone: 40_000, rest: 5000 }), { out: [m, status], ms } = await w.put(), o = m as Out;
    expect([status, o.checking, ms <= 30_000]).toEqual([200, 'phone', true]);
    expect(w.sent).toEqual([{ look: o.id, delay: TAKE_UP_S }]);
    expect(w.row(o.id)).toEqual({ state: 'waiting', tries: 1, paid: 1, lounge: 0 });
    expect(w.page(o.id).cover).toBeNull();
    await w.rest();
    expect(w.row(o.id)!.state).toBe('passed');
    expect(w.page(o.id).cover).toBe(COVER_NAME);
    // The queue's word comes after: nothing left to play, nothing counted twice.
    const calls = w.n.calls;
    await vi.advanceTimersByTimeAsync(TAKE_UP_S * 1000);
    expect(await checkPage(w.env, o.id)).toEqual({ state: 'idle' });
    expect([w.n.calls, w.looks()]).toEqual([calls, 1]);
  });

  it('a phone that fails it in time refuses it, as before: nothing is kept', async () => {
    const w = world({ phone: 10_000, rest: 5000, errors: ['x is not defined'] }), { out: [m, status] } = await w.put();
    expect([status, (m as Out).error, w.count('pages'), w.count('page_checks'), w.sent]).toEqual([422, 'CHECK_FAILED', 0, 0, []]);
    expect([...w.kept.keys()].filter((k) => k.startsWith('pages/') || k.startsWith('pending/'))).toEqual([]);
  });

  it('a phone that passes it is the answer; the other screens go on, and their word is kept', async () => {
    const w = world({ phone: 10_000, rest: 20_000 }), { out: [m], ms } = await w.put(), o = m as Out;
    expect([o.checking, ms < 12_000]).toEqual(['screens', true]);
    expect(w.page(o.id).cover).toBe(COVER_NAME);
    await w.rest();
    expect(w.row(o.id)!.state).toBe('passed');
  });

  it('a look that the Worker did not live to end is taken up by the queue, and counted once', async () => {
    const w = world({ phone: 100_000, rest: 5000 }), o = (await w.put()).out[0] as Out;
    w.b.phone = 1000;
    expect(await checkPage(w.env, o.id)).toEqual({ state: 'idle' });
    await vi.advanceTimersByTimeAsync(OWN_MS);
    expect((await w.timed(() => checkPage(w.env, o.id))).out).toEqual({ state: 'passed' });
    expect(w.looks()).toBe(1);
  });

  it('a box that does not answer is asked again later, by itself', async () => {
    const w = world({ phone: 1000, rest: 1000, down: true }), o = (await w.put()).out[0] as Out;
    expect([o.checking, w.row(o.id)!.state]).toEqual(['later', 'waiting']);
    expect(w.sent).toEqual([{ look: o.id, delay: 60 }]);
  });

  it('waits for the whole look where the setting is 0, where there is no queue, and for a change', async () => {
    for (const more of [{ UPLOAD_WAIT_S: '0' }, { LOOKS: undefined }]) {
      const w = world({ phone: 40_000, rest: 5000 }, more), { out: [m], ms } = await w.put();
      expect([(m as Out).checking, ms >= 45_000, w.count('page_checks')]).toEqual([undefined, true, 0]);
    }
    const w = world({ phone: 1000, rest: 1000 }), id = ((await w.put()).out[0] as Out).id;
    await w.rest();
    Object.assign(w.b, { phone: 40_000, errors: ['x is not defined'] });
    const { out: [, status], ms } = await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Two') }));
    expect([status, ms >= 40_000, new TextDecoder().decode(w.kept.get(`pages/${id}/index.html`)).includes('Two')]).toEqual([422, true, false]);
  });
});

describe('a page changed while its look goes on', () => {
  it('is judged by the look at what it now is, and what was found of the old one is dropped', async () => {
    const w = world({ phone: 40_000, rest: 1000, errors: ['old is not defined'] }), id = ((await w.put()).out[0] as Out).id;
    Object.assign(w.b, { phone: 1000, errors: [] });
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('New') }));
    await w.rest();
    expect(w.row(id)!.state).toBe('passed');
    expect(JSON.parse((w.raw.prepare('SELECT gate FROM page_meta WHERE page_id = ?').get(id) as { gate: string }).gate)).toMatchObject({ g2: 'pass' });
  });

  it('gone back to an earlier version, is looked at again', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = ((await w.put()).out[0] as Out).id;
    await w.rest();
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Two') }));
    await w.timed(() => revertPage(w.env, 'g_1', id, 1));
    expect([w.row(id)!.state, w.sent.at(-1)]).toEqual(['waiting', { look: id, delay: 0 }]);
    const calls = w.n.calls;
    expect((await w.timed(() => checkPage(w.env, id))).out).toEqual({ state: 'passed' });
    expect(w.n.calls).toBe(calls);
  });
});

describe('asked for the Lounge as it is uploaded', () => {
  it('goes there by itself once the whole look passes, and not before', async () => {
    const w = world({ phone: 5000, rest: 20_000 }), o = (await w.put({ lounge: true })).out[0] as Out;
    expect([o.lounge, o.lounge_asked, w.page(o.id).lounge_at]).toEqual([undefined, true, null]);
    await w.rest();
    expect(w.page(o.id).lounge_at).not.toBeNull();
    // Taken back by its maker, a later look does not send it again.
    await toLounge(w.db, o.id, false);
    await askCheck(w.db, o.id);
    await w.timed(() => checkPage(w.env, o.id));
    expect(w.page(o.id).lounge_at).toBeNull();
  });

  it('never goes where the look fails, until a change of it passes; its link stands', async () => {
    const w = world({ phone: 40_000, rest: 1000, errors: ['x is not defined'] }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
    await w.rest();
    expect([w.row(id), w.page(id).lounge_at, w.count('pages')]).toEqual([{ state: 'failed', tries: 1, paid: 1, lounge: 1 }, null, 1]);
    Object.assign(w.b, { phone: 1000, errors: [] });
    await w.timed(() => updatePage(w.env, 'g_1', id, { html: html('Fixed') }));
    expect(w.page(id).lounge_at).not.toBeNull();
  });

  it('never goes where it was put in the Trash, or taken back, meanwhile', async () => {
    for (const gone of [(w: ReturnType<typeof world>, id: string) => w.raw.prepare('UPDATE pages SET deleted_at = 1 WHERE id = ?').run(id), (w: ReturnType<typeof world>, id: string) => toLounge(w.db, id, false)]) {
      const w = world({ phone: 5000, rest: 20_000 }), id = ((await w.put({ lounge: true })).out[0] as Out).id;
      await gone(w, id);
      await w.rest();
      expect(w.page(id).lounge_at).toBeNull();
    }
  });
});

describe('what the agent is told', () => {
  it('that the check goes on, and by page_status what it came to', async () => {
    const w = world({ phone: 40_000, rest: 1000, errors: ['x is not defined'] });
    const { out } = await w.call('publish_page', { subject: 'Banff', title: 'Banff', html: html(), lounge: true, model: 'gpt-5.6', thinking: 'high', category: 'travel' });
    const said = out.content[0]!.text, id = /id: (pg_\w+)/.exec(said)![1]!;
    expect(said).toContain('Its check is still going');
    expect(said).toContain('It is not in the Lounge yet: it goes there by itself once its check passes.');
    expect(out.structuredContent).toMatchObject({ kept: true, checking: 'phone', lounge_asked: true });
    expect((await w.call('page_status', { id })).out.content[0]!.text).toMatch(/is up\.\nIts check is not done/);
    await w.rest();
    const after = (await w.call('page_status', { id })).out.content[0]!.text;
    expect(after).toMatch(/Its link still works\. Fix it and send it with update_page:\n- .*x is not defined/);
  });
});

describe('the clock with a queue', () => {
  it('hands the pages due to it, and plays none itself', async () => {
    const w = world({ phone: 1000, rest: 1000, down: true }), id = ((await w.put()).out[0] as Out).id;
    await vi.advanceTimersByTimeAsync(3600_000);
    w.sent.length = 0;
    const calls = w.n.calls;
    await checksDue(w.env);
    expect([w.sent, w.n.calls]).toEqual([[{ look: id, delay: 0 }], calls]);
  });
});
