import { describe, expect, it } from 'vitest';
import { publishPage } from '../src/page/bundle.js';
import { FLAT_CHARS, PHONE } from '../src/make/critic.js';
import { COVER_NAME } from '../src/page/covers.js';
import { askCheck, checksDue } from '../src/page/checks.js';
import { d1 } from './d1.js';

/*
 * Most uploads had no picture in Mine (owner 12-21: "미리보기 썸네일 안보이능게 대다수"): each upload was shot a second time for
 * its cover, in a box of its own, and a 3D page that never draws without a GPU waited 90 s for nothing, again and again,
 * until the day's cover time was gone by 02:00 UTC. The upload's check already plays the page on a phone and shoots its first
 * screen at 1.5 s and 6 s: that shot is its cover, and no second box is woken for it.
 */
const GOOD = '<!doctype html><html><head><title>Banff</title></head><body><section class="face front"><h1>Front</h1></section><section class="face back"><a href="https://example.com">s</a></section><script>window.tiffinTime=function(t,d){}</script></body></html>';
const PIC = (c: string) => '/9j/' + c.repeat(FLAT_CHARS);
const FLAT = '/9j/' + 'A'.repeat(100);

function box(p1: string, p2: string) {
  const boxes: string[] = [];
  const fetch = async (_u: string, init: { headers: Record<string, string>; body: string }) => {
    boxes.push(init.headers['x-box']!);
    const loads = (JSON.parse(init.body) as { loads: { viewport: { width: number }; steps: unknown[] }[] }).loads;
    const phone: Record<string, unknown> = { p1, p2, p3: 'C', p4: 'D', frames: 5 };
    return Response.json({ outs: loads.map((l) => (l.viewport.width === 390 && l.steps.length === PHONE.steps.length
      ? { ok: true, outputs: PHONE.names.map((k) => phone[k] ?? null), errors: [] }
      : l.viewport.width === 390 ? { ok: true, outputs: [4, [], []], errors: [] } : { ok: true, outputs: [true, [], true, []] })) });
  };
  return { boxes, CSIDE: { fetch } as unknown as Fetcher };
}

function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
  const kept = new Map<string, Uint8Array | string>();
  const R2 = {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new Uint8Array(v as ArrayBuffer)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => { const v = kept.get(k)!; return typeof v === 'string' ? v : new TextDecoder().decode(v); }, arrayBuffer: async () => { const v = kept.get(k)!; return (typeof v === 'string' ? new TextEncoder().encode(v) : v).buffer; }, httpMetadata: {} } : null),
    head: async (k: string) => (kept.has(k) ? {} : null),
    delete: async () => undefined,
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, size: 1 })) }),
  } as unknown as R2Bucket;
  const waits: Promise<unknown>[] = [];
  return { db, raw, R2, kept, waits, WAIT: (p: Promise<unknown>) => { waits.push(p); } };
}
const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const cover = (w: ReturnType<typeof world>, id: string) => (w.raw.prepare('SELECT cover FROM pages WHERE id = ?').get(id) as { cover: string | null }).cover;

describe("an upload's cover is the first screen its check shot", () => {
  it('kept at once with the page, from the 1.5 s shot, and no box is woken for it', async () => {
    const w = world(), b = box(PIC('Q'), PIC('R'));
    const [out, status] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE, WAIT: w.WAIT } as never, 'g_1', { subject: 'Banff', title: 'Banff', html: GOOD }, fetch, 'person');
    expect(status).toBe(200);
    const id = (out as { id: string }).id;
    await Promise.all(w.waits);
    expect(cover(w, id)).toBe(COVER_NAME);
    expect(w.kept.get(`pages/${id}/assets/${COVER_NAME}`)).toEqual(bytes(PIC('Q')));
    expect((out as { cover?: string }).cover).toContain(COVER_NAME);
    expect(b.boxes.filter((x) => x === 'covers')).toEqual([]);
  });
  it('a first screen of one colour (a page still starting) gives way to the 6 s shot', async () => {
    const w = world(), b = box(FLAT, PIC('R'));
    const [out] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE, WAIT: w.WAIT } as never, 'g_1', { subject: 'Banff', title: 'Banff', html: GOOD }, fetch, 'person');
    await Promise.all(w.waits);
    expect(w.kept.get(`pages/${(out as { id: string }).id}/assets/${COVER_NAME}`)).toEqual(bytes(PIC('R')));
  });
  it('a page the check shot blank (3D with no GPU) is not shot again at upload: no box waits 90 s for nothing', async () => {
    const w = world(), b = box(FLAT, FLAT);
    const [out] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE, WAIT: w.WAIT } as never, 'g_1', { subject: 'Banff', title: 'Banff', html: GOOD }, fetch, 'person');
    await Promise.all(w.waits);
    expect(cover(w, (out as { id: string }).id)).toBeNull();
    expect(b.boxes.filter((x) => x === 'covers')).toEqual([]);
  });
  it('the same upload sent again reuses its check and its picture: its cover too, with no look and no box woken', async () => {
    const w = world(), b = box(PIC('Q'), PIC('R'));
    const env = { DB: w.db, R2: w.R2, CSIDE: b.CSIDE, WAIT: w.WAIT } as never;
    await publishPage(env, 'g_1', { subject: 'Banff', title: 'Banff', html: GOOD }, fetch, 'person');
    const asked = b.boxes.length;
    const [again] = await publishPage(env, 'g_1', { subject: 'Lake', title: 'Lake', html: GOOD }, fetch, 'person');
    await Promise.all(w.waits);
    const id = (again as { id: string }).id;
    expect(b.boxes.length).toBe(asked);
    expect(cover(w, id)).toBe(COVER_NAME);
    expect(w.kept.get(`pages/${id}/assets/${COVER_NAME}`)).toEqual(bytes(PIC('Q')));
  });
  it("a look reused by another person's same html keeps the cover that html has: no box is woken for a second shot", async () => {
    const w = world(), b = box(PIC('Q'), PIC('R'));
    w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run();
    const env = { DB: w.db, R2: w.R2, CSIDE: b.CSIDE, WAIT: w.WAIT } as never;
    const [first] = await publishPage(env, 'g_1', { subject: 'Banff', title: 'Banff', html: GOOD }, fetch, 'person');
    expect((first as { cover?: string }).cover).toContain(COVER_NAME);
    const asked = b.boxes.length;
    const [second] = await publishPage(env, 'g_2', { subject: 'Banff', title: 'Banff', html: GOOD }, fetch, 'person');
    await Promise.all(w.waits);
    const id = (second as { id: string }).id;
    expect(b.boxes.length).toBe(asked);
    expect(cover(w, id)).toBe(COVER_NAME);
    expect(w.kept.get(`pages/${id}/assets/${COVER_NAME}`)).toEqual(bytes(PIC('Q')));
  });
  it('a cover its maker chose stays', async () => {
    const w = world(), b = box(PIC('Q'), PIC('R'));
    const [out] = await publishPage({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE, WAIT: w.WAIT } as never, 'g_1', { subject: 'Banff', title: 'Banff', html: GOOD, assets: [{ name: 'mine.png', base64: 'iVBORw0KGgo=' }], cover: 'mine.png' }, fetch, 'person');
    await Promise.all(w.waits);
    expect(cover(w, (out as { id: string }).id)).toBe('mine.png');
  });
  it('a page that waits for its look takes its cover when it is played', async () => {
    const w = world(), b = box(PIC('Q'), PIC('R'));
    w.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_1', 'banff', 'Banff', 1, 1)").run();
    w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, cover, made_at, updated_at) VALUES ('pg_due', 'tr_1', 'g_1', 'Banff', NULL, 1, 1)").run();
    w.raw.prepare("INSERT INTO page_meta (page_id, source, at) VALUES ('pg_due', 'person', 1)").run();
    await w.R2.put('pages/pg_due/index.html', GOOD);
    await askCheck(w.db, 'pg_due', {}, 1);
    await checksDue({ DB: w.db, R2: w.R2, CSIDE: b.CSIDE } as never, 4, 10);
    expect(cover(w, 'pg_due')).toBe(COVER_NAME);
    expect(w.kept.get(`pages/pg_due/assets/${COVER_NAME}`)).toEqual(bytes(PIC('Q')));
  });
});
