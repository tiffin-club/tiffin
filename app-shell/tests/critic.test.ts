import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { SPEC } from '../src/page/make.js';
import { BACK_USE, CSIDE_MS, LOOK_BUDGET_MS, MEASURE, PHONE, REPAIR_MS, SPREAD, VIEWPORTS, VOIDS, WIDE, LOOK_BASE, forLook, lookAt, machineFaults, oneLine, refine, type Look } from '../src/make/critic.js';
import { GEOMETRY } from '../src/make/geometry.js';
import { GOOGLE_DIR, withGoogleHome } from '../src/play/googlefonts.js';

/*
 * Stage 3 (the zero-token floor): a page the finger moves is played on four phone screens, its
 * own layout says what is wrong (src/make/geometry.ts), the faults go back to the builder, and the page is kept once
 * nothing is left. No model reads a picture. These hold the loop and the plumbing with a fake browser: they say nothing
 * of a real page, which tests/geometry.test.ts measures in a real browser.
 */
const look = (over: Partial<Look> = {}): Look => ({ frameMs: 4, errors: [], ...over });
const defect = { kind: 'OFF_SCREEN', selector: 'div#k "FORMULA 1"', px: '8px past the side', css: 'position:static; left:auto', at: 'iPhone 16 front' };
/** What the first screen's steps answer, by step name: the rest are null. */
const phone = (o: Record<string, unknown> = {}): unknown[] => PHONE.names.map((n) => o[n] ?? null);
const same = { p1: 'S1', p2: 'S2', drag: true, p3: 'S3', p4: 'B', frames: 4 };
const fake = (outs: unknown[], seen?: (b: { page?: string; loads: { html?: string; net: string; viewport: { width: number; height: number }; steps: Record<string, unknown>[] }[] }, box: string) => void): Fetcher => ({ fetch: async (_u: string, init: RequestInit) => {
  seen?.(JSON.parse(String(init.body)), new Headers(init.headers).get('x-box')!);
  return Response.json({ outs });
} }) as unknown as Fetcher;

describe('the screens it plays', () => {
  it('are the iPhone 16 and the iPhone Duo folded and unfolded', () => {
    expect(VIEWPORTS.map((v) => [v.width, v.height])).toEqual([[390, 844], [466, 678], [626, 890], [890, 626], [820, 1180]]);
  });
  it('the oracle is one script a face, with no model and no picture', () => {
    expect(GEOMETRY('front')).toContain('"front"');
    expect(GEOMETRY('back')).toContain('"back"');
  });
});

describe('the look', () => {
  it('plays the page with its own files beside it and the meter first, on the phones, the upright iPad and a wide screen, at once', async () => {
    const sent: { body: { page?: string; files?: unknown[]; loads: { html?: string; net: string; viewport: { width: number; height: number }; steps: Record<string, unknown>[] }[] }; box: string }[] = [];
    const CSIDE = fake([{ ok: true, outputs: phone({ ...same, p1: 'S1', p2: 'S2', frames: 6.24 }), errors: ['boom'] }], (body, box) => sent.push({ body, box }));
    const got = await lookAt({ CSIDE }, 'look-run_1', '<!doctype html><html><head><title>x</title></head><body><img src="assets/web-1.jpg"></body></html>', [{ name: 'web-1.jpg', base64: 'QUJD' }]);
    const loads = sent[0]!.body.loads;
    expect(sent[0]!.box).toBe('look-run_1');
    expect(loads.map((l) => [l.viewport.width, l.viewport.height])).toEqual([[390, 844], [466, 678], [626, 890], [890, 626], [820, 1180], [1440, 900]]);
    expect(loads[0]!.net).toBe('work');
    // The page goes once, beside the loads, and no load carries a copy of it.
    const page = sent[0]!.body.page!;
    expect(page).toContain('src="assets/web-1.jpg"');
    expect(sent[0]!.body.files).toEqual([{ name: 'web-1.jpg', type: 'image/jpeg', base64: 'QUJD' }]);
    expect(page.indexOf('__tiffinFrames')).toBeLessThan(page.indexOf('<title>'));
    expect(loads.every((l) => l.html === undefined)).toBe(true);
    expect(loads[0]!.steps.filter((s) => s.shot)).toHaveLength(4);
    expect(got).toMatchObject({ frameMs: 6.2, errors: ['boom'], still: false, dead: false, voids: [], floor: [], wide: null, defects: [] });
    expect(got?.ms).toBeGreaterThanOrEqual(0);
  });
  it('gives the browser time for a 3D page on a box that starts cold, and a look that runs over is no look', async () => {
    // Measured 2026-12-19 with the box's own server and the phone look: the heaviest 3D page took 92 s at 0.5 vCPU
    // (standard-1) and up to 65 s at 2 vCPU (standard-3). One vCPU (standard-2) is the least that still fits the clock
    // with the 30 s a box may wait to start: standard-1 does not (92 + 30 > CSIDE_MS).
    expect(fs.readFileSync(new URL('../../cside/wrangler.toml', import.meta.url), 'utf8')).toMatch(/^instance_type = "standard-2"$/m);
    expect(CSIDE_MS).toBeGreaterThanOrEqual(65_000 + 30_000);
    expect(CSIDE_MS).toBeLessThan(92_000 + 30_000);
    expect(LOOK_BUDGET_MS).toBeGreaterThanOrEqual(2 * CSIDE_MS);
    let signal: AbortSignal | undefined;
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => { signal = init.signal ?? undefined; throw new DOMException('timed out', 'TimeoutError'); } } as unknown as Fetcher;
    expect(await lookAt({ CSIDE }, 'b', '<html></html>')).toBeNull();
    expect(signal).toBeDefined();
  });
  it('no browser, or one that does not answer, is no look', async () => {
    expect(await lookAt({}, 'b', '<html></html>')).toBeNull();
    expect(await lookAt({ CSIDE: { fetch: async () => new Response('down', { status: 502 }) } as unknown as Fetcher }, 'b', '<html></html>')).toBeNull();
  });
  it('sends a page of eight large photos in one body under the box\'s 24 MB, where five copies passed it (C-Side 413, 2026-12-17)', async () => {
    const photo = 'A'.repeat(Math.ceil(400_000 / 3) * 4);
    const files = Array.from({ length: 8 }, (_, i) => ({ name: `p${i}.jpg`, base64: photo }));
    const html = `<!doctype html><html><body>${files.map((f) => `<img src="assets/${f.name}">`).join('')}</body></html>`;
    let size = 0, body: { page?: string; files?: unknown[]; loads: { html?: string }[] } | undefined;
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => { size = String(init.body).length; body = JSON.parse(String(init.body)); return Response.json({ outs: [{ ok: true, outputs: phone(same) }] }); } } as unknown as Fetcher;
    expect(await lookAt({ CSIDE }, 'b', html, files)).not.toBeNull();
    expect(body!.files).toHaveLength(8);
    expect(body!.loads.every((l) => l.html === undefined)).toBe(true);
    expect(size).toBeGreaterThan(8 * photo.length);
    expect(size).toBeLessThan(24_000_000);
  });
  it('logs a box that refuses the look, with its status and why, before the look is given up', async () => {
    const logged: string[] = [], was = console.error;
    console.error = (m: string) => { logged.push(m); };
    try {
      const too = { fetch: async () => Response.json({ error: 'body too large', max: 24_000_000 }, { status: 413 }) } as unknown as Fetcher;
      expect(await lookAt({ CSIDE: too }, 'publish-u_1', '<html></html>')).toBeNull();
      const cold = { fetch: async () => { throw new DOMException('The operation was aborted due to timeout', 'TimeoutError'); } } as unknown as Fetcher;
      expect(await lookAt({ CSIDE: cold }, 'look-run_2', '<html></html>')).toBeNull();
    } finally { console.error = was; }
    const lines = logged.map((l) => JSON.parse(l));
    expect(lines[0]).toEqual({ level: 'warn', event: 'page.look.down', box: 'publish-u_1', status: 413, why: '{"error":"body too large","max":24000000}' });
    expect(lines[1]).toMatchObject({ level: 'warn', event: 'page.look.down', box: 'look-run_2', status: 0, why: expect.stringMatching(/timeout/) });
  });
  it('the meter goes in even without a head, and a WebGL canvas is made to keep what it drew', () => {
    expect(forLook('<body>x</body>').startsWith(`<base href="${LOOK_BASE}"><script>`)).toBe(true);
    expect(forLook('<body>x</body>')).toMatch(/preserveDrawingBuffer:true/);
  });
  it('a Google Fonts stylesheet tiffin keeps is not asked of the box, which answers only under its base and 404s the rest', async () => {
    // Seen on staging 2026-12-21: Kudos Garden links Google Fonts; the upload points it at /assets/fonts/g/<name>.css, which
    // under the look's base resolves outside it, so the box answered 404 and the look refused the page as throwing.
    const r2 = { head: async () => ({}) } as unknown as R2Bucket;
    const sent = `<html><head><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..700&display=swap"><style>@import url("https://fonts.googleapis.com/css2?family=Inter");h1{font-family:'Bricolage Grotesque'}</style></head><body><h1>Thanks</h1></body></html>`;
    const kept = (await withGoogleHome(r2, sent)).html;
    expect(kept).toContain(GOOGLE_DIR);
    const looked = forLook(kept);
    expect(looked).not.toContain(GOOGLE_DIR);
    expect(looked).toContain("h1{font-family:'Bricolage Grotesque'}");
    expect(looked).toContain('<h1>Thanks</h1>');
  });
});

describe('the bar is an editorial page in motion, not a widget or a still card', () => {
  it('the look says when the front did not move, and when a drag changed nothing', async () => {
    const at = (o: Record<string, unknown>) => lookAt({ CSIDE: fake([{ ok: true, outputs: phone(o) }]) }, 'b', '<html></html>');
    expect(await at({ p1: 'S', p2: 'S', drag: true, p3: 'S', p4: 'B' })).toMatchObject({ still: true, dead: true });
    expect(await at(same)).toMatchObject({ still: false, dead: false });
    expect(await at({ ...same, drag: false, p3: 'S2' })).toMatchObject({ dead: false });
  });
  it('a front that stands still, or a touch that changes nothing, is a fault the machine names', () => {
    expect(machineFaults(look({ still: true }))).toEqual([expect.stringMatching(/front does not move/)]);
    expect(machineFaults(look({ dead: true }))).toEqual([expect.stringMatching(/drag .* changed nothing/)]);
  });
  it('the work order holds the page to room, type and motion in numbers', () => {
    expect(SPEC).toMatch(/side margins of 24 pixels or more/);
    expect(SPEC).toMatch(/at most three blocks of text a face/);
    expect(SPEC).toMatch(/something on the front moves in every second/);
    expect(SPEC).toMatch(/follows the finger and settles with inertia or a spring/);
  });
});

describe('what a machine sees is said by the machine', () => {
  it('a layout defect goes back as the kind, where it is, by how much, and the CSS that makes it so', () => {
    const [said] = machineFaults(look({ defects: [defect] }));
    expect(said).toMatch(/^layout defect /);
    expect(JSON.parse(said!.slice('layout defect '.length))).toEqual({ kind: 'OFF_SCREEN', selector: 'div#k "FORMULA 1"', px: '8px past the side', css: 'position:static; left:auto', at: 'iPhone 16 front' });
  });
  it('a script error, and a frame\'s own work over the budget', () => {
    expect(machineFaults(look())).toEqual([]);
    expect(machineFaults(look({ errors: ['THREE is not defined'], frameMs: 14.2 }))).toEqual([
      'the page throws: THREE is not defined',
      expect.stringMatching(/^advice: the page's own work in a frame is 14.2 ms at the 95th percentile, over the 11 ms budget, measured in tiffin's browser without a GPU/),
    ]);
  });
});

describe('the loop: look, fix what the look found, until nothing is left', () => {
  it('a page the look finds nothing wrong with is kept as it is, after one look, and no fix is asked', async () => {
    let built = 0;
    const r = await refine('<p>1</p>', { look: async () => look(), build: async () => { built += 1; return null; } });
    expect(r).toEqual({ html: '<p>1</p>', rounds: 0, looked: true });
    expect(built).toBe(0);
  });
  it('faults go back to the builder, and the fixed page is looked at again', async () => {
    const told: string[][] = [], looked: string[] = [];
    const r = await refine('<p>1</p>', {
      look: async (h) => { looked.push(h); return look(looked.length === 1 ? { defects: [defect] } : {}); },
      build: async (f) => { told.push(f); return '<p>2</p>'; },
    });
    expect(told).toHaveLength(1);
    expect(told[0]![0]).toMatch(/^layout defect \{"kind":"OFF_SCREEN"/);
    expect(looked).toEqual(['<p>1</p>', '<p>2</p>']);
    expect(r).toMatchObject({ html: '<p>2</p>', rounds: 1, looked: true });
  });
  it('a page still wrong after the last fix is kept, with what it was left with', async () => {
    // Staging 2026-12-11: two runs built a page, were sent back twice and then failed whole after 3 to 4 minutes.
    let built = 0;
    const r = await refine('<p>1</p>', { look: async () => look({ frameMs: 30, defects: [defect] }), build: async () => { built += 1; return `<p>${built + 1}</p>`; } }, 2);
    expect(built).toBe(2);
    expect(r).toEqual({ html: '<p>3</p>', rounds: 2, looked: false, left: [expect.stringMatching(/^layout defect /), expect.stringMatching(/30 ms/)] });
  });
  it('hands each page the machine finds keepable to be shown, and never one that throws', async () => {
    const said: string[] = [];
    const r = await refine('<p>1</p>', {
      look: async (h) => { said.push('look ' + h); return look(h === '<p>1</p>' ? { errors: ['x is not defined'] } : h === '<p>2</p>' ? { defects: [defect] } : {}); },
      build: async (_f, round) => `<p>${round + 1}</p>`,
      show: async (h) => { said.push('show ' + h); },
    }, 2);
    // The look after the one repair decides: kept, with its advice left, and no third look.
    expect(said).toEqual(['look <p>1</p>', 'look <p>2</p>', 'show <p>2</p>']);
    expect(r).toMatchObject({ html: '<p>2</p>', looked: true, left: [expect.stringMatching(/^layout defect /)] });
  });
  it('a page still throwing, holding a void, a broken picture or a blank canvas after its one repair is not kept', async () => {
    const thrown = await refine('<p>1</p>', { look: async () => look({ errors: ['x is not defined'] }), build: async () => '<p>2</p>' }, 2);
    expect(thrown).toMatchObject({ failed: [expect.stringMatching(/x is not defined/)], rounds: 1 });
    const void_ = await refine('<p>1</p>', { look: async () => look({ voids: ['an empty box (div.a, 300×200 at 0,0)'] }), build: async () => '<p>2</p>' }, 2);
    expect(void_).toMatchObject({ failed: [expect.stringMatching(/an empty box/)], rounds: 1 });
    for (const kind of ['IMG_BROKEN', 'CANVAS_BLANK']) {
      const r = await refine('<p>1</p>', { look: async () => look({ defects: [{ ...defect, kind }] }), build: async () => '<p>2</p>' }, 2);
      expect(r, kind).toMatchObject({ failed: [expect.stringContaining(kind)], rounds: 1 });
    }
  });
  it('past its time the loop keeps the page it has, built to the order, instead of failing it', async () => {
    let clock = 0, built = 0;
    const r = await refine('<p>1</p>', {
      look: async () => { clock += 30_000; return look({ defects: [defect] }); },
      build: async () => { built += 1; clock += 50_000; return '<p>2</p>'; },
      until: 60_000, now: () => clock,
    });
    expect(built).toBe(1);
    expect(r).toEqual({ html: '<p>2</p>', rounds: 1, looked: false });
  });
  it('a fix that comes back unusable after its time is up keeps the page it had', async () => {
    // Staging 2026-12-11: the page met its order, the look sent it back, the fix came back at 410 s (the loop's time
    // was up at 296 s) and did not hold the order, and the whole page was failed.
    let clock = 0;
    const r = await refine('<p>1</p>', {
      look: async () => { clock += 20_000; return look({ defects: [defect] }); },
      build: async () => { clock += 180_000; return null; },
      until: 90_000, now: () => clock,
    });
    expect(r).toEqual({ html: '<p>1</p>', rounds: 1, looked: false });
    // Within its time, a fix that could not be made keeps the page too, unless the machine found it throwing or empty.
    const early = await refine('<p>1</p>', { look: async () => look({ defects: [defect] }), build: async () => null, until: Infinity });
    expect(early).toMatchObject({ html: '<p>1</p>', rounds: 1, looked: false, left: [expect.stringMatching(/^layout defect /)] });
    const empty = await refine('<p>1</p>', { look: async () => look({ voids: ['an empty box (div.a, 300×200 at 0,0)'] }), build: async () => null, until: Infinity });
    expect(empty).toMatchObject({ failed: [expect.stringMatching(/an empty box/)] });
  });
  it('tells each look and each fix as it starts, with its round', async () => {
    const said: [string, number][] = [];
    let n = 0;
    await refine('<p>1</p>', {
      look: async (_h, round) => { said.push(['look', round]); return look(n++ === 0 ? { defects: [defect] } : {}); },
      build: async (_f, round) => { said.push(['fix', round]); return '<p>2</p>'; },
    });
    expect(said).toEqual([['look', 1], ['fix', 1], ['look', 2]]);
  });
  it('no eyes keep the page as the machine check left it', async () => {
    expect(await refine('<p>1</p>', { look: async () => null, build: async () => null })).toEqual({ html: '<p>1</p>', rounds: 0, looked: false });
  });
});

/*
 * Owner 12-11: a page left with an empty canvas, a wireframe box where a picture or a widget should be, or a broken
 * picture is never kept. The machine finds them in the played page (both faces, by layout), not the critic by eye.
 */
describe('a void on the page is a fault the machine names', () => {
  it('the look runs the void finder, and reads what it found', async () => {
    const sent: { steps: Record<string, unknown>[] }[] = [];
    const CSIDE = fake([{ ok: true, outputs: phone({ ...same, voids: ['an empty box (div.globe-slot, 340×220 at 25,610)'] }) }], (b) => sent.push(b.loads[0]!));
    const got = await lookAt({ CSIDE }, 'b', '<html></html>');
    expect(sent[0]!.steps.some((s) => s.eval === VOIDS)).toBe(true);
    expect(got).toMatchObject({ voids: ['an empty box (div.globe-slot, 340×220 at 25,610)'] });
  });
  it('what the finder could not answer is no void', async () => {
    const got = await lookAt({ CSIDE: fake([{ ok: true, outputs: phone({ ...same, voids: 'nope' }) }]) }, 'b', '<html></html>');
    expect(got).toMatchObject({ voids: [] });
  });
  it('each void goes back to the builder as a major fault, saying where it is', () => {
    expect(machineFaults(look({ voids: ['an empty box (div.globe-slot, 390×390 at 0,420)'] }))).toEqual([
      expect.stringMatching(/^nothing shows where something should: an empty box \(div\.globe-slot, 390×390 at 0,420\); fill it/),
    ]);
  });
  it('the finder looks for empty boxes; pictures that did not load and canvases that never drew are the geometry\'s', () => {
    expect(VOIDS).toMatch(/an empty box/);
    expect(VOIDS).toMatch(/parseFloat\(s\.opacity\)<1/);
    expect(VOIDS).not.toMatch(/getImageData|naturalWidth/);
    expect(GEOMETRY('front')).toMatch(/IMG_BROKEN/);
    expect(GEOMETRY('front')).toMatch(/CANVAS_BLANK/);
  });
});

/*
 * Owner 12-11, hermes "비 오는 날, 한남의 세 장면" at 1440 wide: the front was a phone column on the left and the right 70%
 * dark. The look played the page only on a phone, so nothing saw it. It plays the front on a wide screen too, measures
 * how much of the width what it shows spans (words by their own extent, pictures, drawings), and a front that keeps to
 * one side is a fault the builder fixes.
 */
describe('the front fills a wide screen', () => {
  it('the look also plays the page at 1440 by 900 and measures the front there', async () => {
    const sent: { loads: { viewport: { width: number }; steps: Record<string, unknown>[] }[] }[] = [];
    const CSIDE = fake([{ ok: true, outputs: phone(same) }, { ok: true, outputs: [] }, { ok: true, outputs: [] }, { ok: true, outputs: [] }, { ok: true, outputs: [] }, { ok: true, outputs: [null, { span: 0.31, from: 24, to: 470 }] }], (b) => sent.push(b));
    const got = await lookAt({ CSIDE }, 'b', '<html></html>');
    expect(WIDE).toEqual({ width: 1440, height: 900 });
    expect(sent[0]!.loads[5]!.viewport).toMatchObject(WIDE);
    expect(sent[0]!.loads[5]!.steps[1]).toEqual({ eval: SPREAD });
    expect(sent[0]!.loads[5]!.steps.at(-1)).toEqual({ eval: GEOMETRY('front') });
    expect(got).toMatchObject({ wide: { span: 0.31, from: 24, to: 470 } });
  });
  it('a wide look that did not answer is no fault', async () => {
    const got = await lookAt({ CSIDE: fake([{ ok: true, outputs: phone(same) }, { ok: false }, { ok: false }, { ok: false }]) }, 'b', '<html></html>');
    expect(got).toMatchObject({ wide: null });
    expect(machineFaults(look({ wide: null }))).toEqual([]);
  });
  it('a front spanning under half the width goes back as a fault, saying where it sits', () => {
    expect(machineFaults(look({ wide: { span: 0.31, from: 24, to: 470 } }))).toEqual([
      expect.stringMatching(/^on a wide screen \(1440 by 900\) the front shows something only from x 24 to x 470, 31% of the width/),
    ]);
    expect(machineFaults(look({ wide: { span: 0.62, from: 120, to: 1010 } }))).toEqual([]);
  });
  it('words are measured by their own extent, not their box', () => {
    expect(SPREAD).toMatch(/createRange/);
  });
});

/*
 * Spec 12-11: the Duo folded and unfolded are played too, with the geometry of each face; what each screen found is told
 * once, with the screens it was found on.
 */
describe('the iPhone Duo screens', () => {
  it('each Duo screen (folded, unfolded, on its side) plays the front at 6 s and the back at the end, with the geometry of each, and no pictures', async () => {
    const sent: { loads: { steps: Record<string, unknown>[] }[] }[] = [];
    await lookAt({ CSIDE: fake([{ ok: true, outputs: phone(same) }], (b) => sent.push(b)) }, 'b', '<html></html>');
    for (const n of [1, 2, 3]) {
      const steps = sent[0]!.loads[n]!.steps;
      expect(steps.map((s) => s.eval === GEOMETRY('front') ? 'front' : s.eval === GEOMETRY('back') ? 'back' : s.shot ? 'shot' : 'other')).toEqual(['other', 'front', 'other', 'back']);
    }
  });
  it('a defect found on several screens is told once, with the screens', async () => {
    const d = { kind: 'OFF_SCREEN', selector: 'b#wb "3400 mm"', px: '48px past the side', css: 'position:static' };
    const got = await lookAt({ CSIDE: fake([
      { ok: true, outputs: phone({ ...same, front: [d] }) },
      { ok: true, outputs: [null, [d], null, []] },
      { ok: true, outputs: [null, [d, { kind: 'TEXT_OVERLAP', selector: 'span "COMBUSTION"', px: '94×14px over "battery"', css: '' }], null, []] },
      { ok: false },
    ]) }, 'b', '<html></html>');
    expect(got?.defects).toEqual([
      { ...d, at: 'iPhone 16 front, Duo folded front, Duo unfolded front' },
      { kind: 'TEXT_OVERLAP', selector: 'span "COMBUSTION"', px: '94×14px over "battery"', css: '', at: 'Duo unfolded front' },
    ]);
  });
  it('a screen that did not answer, or answered nonsense, adds nothing', async () => {
    const got = await lookAt({ CSIDE: fake([{ ok: true, outputs: phone({ ...same, front: 'nope' }) }, { ok: false }, { ok: true, outputs: [null, [{ kind: 3 }, null], null, 'x'] }]) }, 'b', '<html></html>');
    expect(got?.defects).toEqual([]);
  });
});

/*
 * The floor of the look (2026-12-11, QA of the staging make): what a machine can say of a played page without a model.
 * Measured in the same browser call as the pictures, by one more eval each, so a look costs about the same. These
 * faults are major and go back to the builder inside the rounds it already has; none of them is "never kept"
 * (that would fail pages whole again, as the 2/2 of that QA), a page that still has one is kept and says so.
 */
describe('the floor of the look: sizes, fonts and the turn', () => {
  it('the look measures the turned back, then the way back to the front, after the void finder', async () => {
    const sent: { steps: Record<string, unknown>[] }[] = [];
    const CSIDE = fake([{ ok: true, outputs: phone({ ...same, voids: [], mback: [['back-hidden', '.face.back']], mfront: [['no-size', 'canvas#scene, 0×0 at 0,96']] }) }], (b) => sent.push(b.loads[0]!));
    const got = await lookAt({ CSIDE }, 'b', '<html></html>');
    const steps = sent[0]!.steps, v = steps.findIndex((s) => s.eval === VOIDS);
    expect(steps[v + 1]).toEqual({ eval: MEASURE('back') });
    expect(steps[v + 3]).toEqual({ eval: MEASURE('front') });
    expect(got?.floor).toEqual([{ code: 'back-hidden', at: '.face.back' }, { code: 'no-size', at: 'canvas#scene, 0×0 at 0,96' }]);
  });
  it('what the measures could not answer is no fault', async () => {
    const got = await lookAt({ CSIDE: fake([{ ok: true, outputs: phone({ ...same, mback: 'nope', mfront: [['x']] }) }]) }, 'b', '<html></html>');
    expect(got?.floor).toEqual([]);
  });
  it('each goes back to the builder as one major fault, saying what and where', () => {
    const f = machineFaults(look({ floor: [
      { code: 'back-hidden', at: '.face.back' }, { code: 'front-over-back', at: '.face.front' }, { code: 'front-hidden', at: '.face.front' },
      { code: 'back-over-front', at: '.face.back' }, { code: 'no-size', at: 'canvas#scene, 0×0 at 0,96' }, { code: 'font', at: 'Bebas Neue' },
    ] }));
    expect(f).toHaveLength(6);
    expect(f[0]).toMatch(/turn does not show the back/);
    expect(f[1]).toMatch(/front still shows after the turn/);
    expect(f[2]).toMatch(/front does not come back/);
    expect(f[3]).toMatch(/back still shows after the way back/);
    expect(f[4]).toMatch(/no size: canvas#scene, 0×0 at 0,96/);
    expect(f[5]).toMatch(/typeface did not load: Bebas Neue/);
  });
  it('a page that still has one after its last fix is kept and says so, never failed', async () => {
    const floor = look({ floor: [{ code: 'no-size', at: 'canvas#scene, 0×0 at 0,96' }] });
    const r = await refine('<p>1</p>', { look: async () => floor, build: async (_f, _n, h) => h + '.' });
    expect(r).toMatchObject({ looked: false, rounds: 2, left: [expect.stringMatching(/no size/)] });
  });
  it('a fix in flight is stopped at the budget and the page it had is kept', async () => {
    let signal: AbortSignal | undefined;
    const r = await refine('<p>1</p>', {
      look: async () => look({ floor: [{ code: 'no-size', at: 'h1' }] }),
      build: (_f, _n, _h, stop) => { signal = stop; return new Promise<string | null>((done) => stop!.addEventListener('abort', () => done(null))); },
      until: Date.now() + 20, grace: 20,
    });
    expect(signal?.aborted).toBe(true);
    expect(r).toMatchObject({ html: '<p>1</p>', looked: false });
  });
});

/* The measures run for real, in Chromium, where it is installed: on small pages that break each rule and on pages that must not. */
const chromium = await import('node:module').then(({ createRequire }) => (createRequire(import.meta.url)('playwright') as { chromium: { launch(): Promise<unknown> } }).chromium).catch(() => null);
const launch = chromium ? await (chromium.launch() as Promise<{ newPage(o: unknown): Promise<{ setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; close(): Promise<void> }>; close(): Promise<void> }>).catch(() => null) : null;
const TURN = `var d=3,t=0;function draw(){document.body.classList.toggle('turned',t>=d)}
addEventListener('tiffinseek',function(e){t=e.detail.t;draw()});draw();`;
const shell = (css: string, front: string, back: string, js = TURN): string => `<!doctype html><html><head><style>html,body{margin:0;overflow:hidden;height:100%}.face{position:absolute;inset:0;transition:none}.back{opacity:0;visibility:hidden}.turned .front{opacity:0;visibility:hidden}.turned .back{opacity:1;visibility:visible}${css}</style></head><body><section class="face front">${front}</section><section class="face back">${back}</section><script>${js}</script></body></html>`;
async function measured(html: string): Promise<string[]> {
  const page = await launch!.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.setContent(html);
    const run = async (s: string) => page.evaluate(s) as Promise<[string, string][]>;
    const go = (t: number) => page.evaluate(`dispatchEvent(new CustomEvent('tiffinseek',{detail:{t:${t}}})), new Promise(function(r){setTimeout(r,800)})`);
    await go(999);
    const turn = await run(MEASURE('back'));
    await go(0);
    const back = await run(MEASURE('front'));
    return [...turn, ...back].map(([c]) => c);
  } finally { await page.close(); }
}
describe.skipIf(!launch)('the measures, in a real browser', { timeout: 30_000 }, () => {
  const ok = shell('h1{margin:120px 32px;font:700 40px sans-serif}', '<canvas width="300" height="300" style="width:300px;height:300px"></canvas>', '<h1>Brew</h1><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="40" height="40">');
  it('a page that turns, comes back and fits is clean', async () => { expect(await measured(ok)).toEqual([]); });
  // Staging 2026-12-17: a daily puzzle was refused (G3) for "an empty box (div.grade, 390×844 at 0,0)", the colour grade
  // the stage's rules ask every front to lay over itself (src/make/stage.ts rule 4): a flat fill seen through by its own
  // alpha or its blend mode is a layer over the page, not a box where something should be.
  it('a colour grade laid over the page is no void; an empty solid or framed box still is', async () => {
    const voids = async (body: string): Promise<unknown> => {
      const page = await launch!.newPage({ viewport: { width: 669, height: 951 } });
      try { await page.setContent(`<!doctype html><html><body style="margin:0"><main style="position:relative;width:390px;height:844px"><h1>오늘의 색 암호</h1>${body}</main></body></html>`); return await page.evaluate(VOIDS); } finally { await page.close(); }
    };
    expect(await voids('<div class="grade" style="position:absolute;inset:0;background:rgba(16,22,20,.2)"></div>')).toEqual([]);
    expect(await voids('<div class="grade" style="position:absolute;inset:0;background:#1F3A3D;mix-blend-mode:multiply;pointer-events:none"></div>')).toEqual([]);
    expect(await voids('<div class="slot" style="width:200px;height:120px;border:1px solid #999"></div>')).toEqual([expect.stringMatching(/^an empty box \(div\.slot, 20\d×12\d/)]);
    // Sticker Pack (12-23) was refused for the soft shapes drifting behind it: round, and marked as decoration by the page.
    const blob = (radius: string, hidden = ' aria-hidden="true"'): string => `<div${hidden}><span class="blob" style="display:block;width:200px;height:120px;background:#fcf1d8;border-radius:${radius}"></span></div>`;
    for (const r of ['62% 38% 46% 54% / 55% 41% 59% 45%', '55% 45% 35% 65% / 62% 38% 55% 45%', '50%', '200px']) expect(await voids(blob(r)), r).toEqual([]);
    // Either alone is not enough: a round box no one marked is a picture's place, and a marked box with corners is a slab.
    expect(await voids(blob('50%', ''))).toEqual([expect.stringMatching(/^an empty box \(span\.blob/)]);
    expect(await voids(blob('24px'))).toEqual([expect.stringMatching(/^an empty box \(span\.blob/)]);
    expect(await voids('<div class="slab" style="width:200px;height:200px;background:#222"></div>')).toEqual([expect.stringMatching(/^an empty box \(div\.slab/)]);
  });
  it('the three pages made for the tests are clean', async () => {
    const { readFileSync } = await import('node:fs');
    for (const n of ['first', 'pour', 'ridge']) expect(await measured(readFileSync(new URL(`./fixtures/pages/${n}.html`, import.meta.url), 'utf8')), n).toEqual([]);
  });
  it('a back that never shows is named', async () => { expect(await measured(shell('', '<p>front</p>', '<p>back</p>', 'addEventListener("tiffinseek",function(){})'))).toContain('back-hidden'); });
  it('a front that stays over the back is named', async () => { expect(await measured(shell('.turned .front{opacity:1;visibility:visible}', '<p>front</p>', '<p>back</p>'))).toContain('front-over-back'); });
  it('a front that does not come back is named, and so is a back that stays', async () => {
    expect(await measured(shell('.gone .front{opacity:0}', '<p>front</p>', '<p>back</p>', 'var d=3;addEventListener("tiffinseek",function(e){var u=e.detail.t>=d;document.body.classList.toggle("turned",u);if(u)document.body.classList.add("gone")});'))).toContain('front-hidden');
    expect(await measured(shell('.gone .back{opacity:1;visibility:visible}', '<p>front</p>', '<p>back</p>', 'var d=3;addEventListener("tiffinseek",function(e){var u=e.detail.t>=d;document.body.classList.toggle("turned",u);if(u)document.body.classList.add("gone")});'))).toContain('back-over-front');
  });
  it('a canvas with no size is named', async () => { expect(await measured(shell('', '<div style="height:0"><canvas id="scene" style="width:100%;height:100%"></canvas></div>', '<p>back</p>'))).toContain('no-size'); });
});

/*
 * Spec 12-11: the back is where a person decides, not a text summary with the same buttons laid over it. The machine
 * turns the page to its back and taps its controls (buttons, tabs, switches, fields, up to four): a back none of whose
 * controls changes it is inert; three or more controls with the same words are one button spread around.
 */
describe('the back is a surface to decide on', () => {
  it('the look turns to the back again and taps it, last', async () => {
    const sent: { steps: Record<string, unknown>[] }[] = [];
    const CSIDE = fake([{ ok: true, outputs: phone({ ...same, use: [['back-inert', '1 control, none changes the back']] }) }], (b) => sent.push(b.loads[0]!));
    const got = await lookAt({ CSIDE }, 'b', '<html></html>');
    expect(sent[0]!.steps.at(-1)).toEqual({ eval: BACK_USE });
    expect(got).toMatchObject({ floor: [{ code: 'back-inert', at: '1 control, none changes the back' }] });
  });
  it('an inert back and a spread button go back to the builder as faults', () => {
    expect(machineFaults(look({ floor: [{ code: 'back-inert', at: 'no control' }] }))).toEqual([expect.stringMatching(/^the back cannot be used: no control/)]);
    expect(machineFaults(look({ floor: [{ code: 'back-same', at: '"Book" ×4' }] }))).toEqual([expect.stringMatching(/^the back repeats one button: "Book" ×4/)]);
  });
  it('a control counts only if tapping it changes the back', () => {
    expect(BACK_USE).toMatch(/\.click\(\)/);
    expect(BACK_USE).toMatch(/role="tab"/);
  });
});

/*
 * Spec G1~G5 (2026-12-16): a page a gate fails is given one repair of exactly one line, then one look decides it.
 * Staging: one thrown line fed back turned G2 and G3 from fail to pass in one repair; a list of every fault did not.
 */
describe('one line back to the builder, one repair, and the screen before and after it', () => {
  const blank = { kind: 'CANVAS_BLANK', selector: 'canvas#scene', px: 'nothing was drawn: 390×844px of a see-through buffer', css: 'width:390px', at: 'iPhone 16 front' };
  it('says one line: what was thrown, else the defect never kept and the way out of it, else the first gate\'s line', () => {
    const thrown = oneLine(look({ errors: ['TypeError: Cannot set properties of undefined (setting \'visible\')\n at line 105 in ringAt; line 105 reads: "m.visible = on"' + ' x'.repeat(200)], defects: [blank, defect] }))!;
    expect(thrown).toMatch(/^the page throws: TypeError: Cannot set properties of undefined/);
    expect(thrown.length).toBeLessThanOrEqual(240);
    expect(thrown).not.toMatch(/\n/);
    expect(oneLine(look({ defects: [defect, blank] }))).toMatch(/^nothing reaches the canvas.*; layout defect \{"kind":"CANVAS_BLANK"/);
    expect(oneLine(look({ defects: [defect] }))).toMatch(/^keep it inside the screen.*; layout defect \{"kind":"OFF_SCREEN"/);
    expect(oneLine(look({ frameMs: 40 }))).toBeNull();
  });
  it('a gate that fails gets exactly one line, one build, and one look after it: passing, it is kept', async () => {
    const told: string[][] = [];
    const r = await refine('<p>1</p>', {
      look: async (h) => look(h === '<p>1</p>' ? { errors: ['TypeError: m is undefined at line 105'], defects: [blank, defect], frameMs: 40, front: 'A', back: 'a' } : { front: 'B', back: 'b' }),
      build: async (f) => { told.push(f); return '<p>2</p>'; },
    });
    expect(told).toEqual([['the page throws: TypeError: m is undefined at line 105']]);
    expect(r).toMatchObject({ html: '<p>2</p>', rounds: 1, looked: true, repair: { tried: true, changed: true }, before: { front: 'A', back: 'a' }, after: { front: 'B', back: 'b' } });
  });
  it('failing again after the repair is not kept, and nothing is built twice', async () => {
    let built = 0;
    const r = await refine('<p>1</p>', { look: async () => look({ errors: ['boom'] }), build: async () => { built++; return '<p>2</p>'; } }, 2);
    expect(built).toBe(1);
    expect(r).toMatchObject({ failed: ['the page throws: boom'], repair: { line: 'the page throws: boom' } });
  });
  it('a repair of the pixels is proven by the screen: the same bytes, or no picture, are not kept', async () => {
    const same = await refine('<p>1</p>', { look: async (h) => look(h === '<p>1</p>' ? { defects: [blank], front: 'A' } : { front: 'A' }), build: async () => '<p>2</p>' });
    expect(same).toMatchObject({ failed: ['the screen is the same after the repair, so nothing was shown to change'], repair: { changed: false } });
    const none = await refine('<p>1</p>', { look: async (h) => look(h === '<p>1</p>' ? { defects: [blank] } : {}), build: async () => '<p>2</p>' });
    expect(none).toMatchObject({ failed: ['no before and after picture at 390 by 844, so the repair is not proven'], repair: { changed: null } });
    const shown = await refine('<p>1</p>', { look: async (h) => look(h === '<p>1</p>' ? { defects: [blank], front: 'A' } : { front: 'B' }), build: async () => '<p>2</p>' });
    expect(shown).toMatchObject({ html: '<p>2</p>', repair: { changed: true } });
  });
  it('the repair has its own time: past REPAIR_MS the page is not kept, though the loop\'s own time was long up', async () => {
    let clock = 0;
    const r = await refine('<p>1</p>', {
      look: async () => { clock += 10_000; return look(clock === 10_000 ? { errors: ['boom'] } : {}); },
      build: async (_f, _r, _h, stop) => { expect(stop).toBeDefined(); clock += REPAIR_MS; return '<p>2</p>'; },
      until: 15_000, now: () => clock,
    });
    expect(r).toMatchObject({ failed: ['the repair ran past its time'] });
    let t = 0;
    const inTime = await refine('<p>1</p>', { look: async () => { t += 10_000; return look(t === 10_000 ? { errors: ['boom'] } : {}); }, build: async () => { t += 60_000; return '<p>2</p>'; }, until: 15_000, now: () => t });
    expect(inTime).toMatchObject({ html: '<p>2</p>', repair: { tried: true } });
  });
});

describe('where the before and after of a repair are kept', () => {
  it('by the page it made, else by the run, never where a visitor reaches (pages/{id}/assets)', async () => {
    const { gateKey } = await import('../src/page/make.js');
    expect(gateKey('pg_1', 'run_1', 'before', 'front')).toBe('pages/pg_1/gate/1-before-front.jpg');
    expect(gateKey('pg_1', 'run_1', 'after', 'back')).toBe('pages/pg_1/gate/1-after-back.jpg');
    expect(gateKey(null, 'run_1', 'after', 'front')).toBe('runs/run_1/gate/1-after-front.jpg');
  });
});
