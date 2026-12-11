import { describe, expect, it } from 'vitest';
import { SPEC } from '../src/page/make.js';
import { CRITIC, CSIDE_MS, SPREAD, VOIDS, WIDE, critique, critiqueOf, forLook, lookAt, machineFaults, refine, type Look } from '../src/make/critic.js';

/*
 * Stage 3 (owner 12-11): a page the finger moves is played on a phone's screen, a critic that sees only its pictures
 * names what is wrong, the major faults go back to the builder, and the page is kept once only minor ones are left.
 * These hold the loop and the plumbing with a fake browser and fake critic: they say nothing of a real critic's eye.
 */
const look = (over: Partial<Look> = {}): Look => ({ shots: [{ at: 'the front at 1.5 s', b64: 'AAA' }], frameMs: 4, errors: [], ...over });

describe('the critic sees the screen, never the code', () => {
  it('is told it sees pictures only, the app\'s zones, and what is major', () => {
    expect(CRITIC).toMatch(/You see only pictures of its screen/);
    expect(CRITIC).toMatch(/You never see its code/);
    expect(CRITIC).toMatch(/a drag that changed nothing on the screen/);
  });
  it('its answer is read strictly', () => {
    expect(critiqueOf('ok {"major":["the title runs under the header"],"minor":[]}')).toEqual({ major: ['the title runs under the header'], minor: [] });
    for (const bad of ['', 'no', '{"major":"x"}', '{"minor":[]}']) expect(critiqueOf(bad)).toBeNull();
  });
});

describe('the look', () => {
  it('plays the page with its own files inline and the meter first, at 390 by 844, and takes four pictures', async () => {
    const sent: { body: { loads: { html: string; net: string; viewport: { width: number; height: number }; steps: Record<string, unknown>[] }[] }; box: string }[] = [];
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => {
      sent.push({ body: JSON.parse(String(init.body)), box: new Headers(init.headers).get('x-box')! });
      return Response.json({ outs: [{ ok: true, outputs: [null, 'S1', null, 'S2', true, 'S3', null, 'S4', 6.24], errors: ['boom'] }] });
    } } as unknown as Fetcher;
    const got = await lookAt({ CSIDE }, 'look-run_1', '<!doctype html><html><head><title>x</title></head><body><img src="assets/web-1.jpg"></body></html>', [{ name: 'web-1.jpg', base64: 'QUJD' }]);
    const load = sent[0]!.body.loads[0]!;
    expect(sent[0]!.box).toBe('look-run_1');
    expect(load.net).toBe('work');
    expect(load.viewport).toMatchObject({ width: 390, height: 844 });
    expect(load.html).toContain('src="data:image/jpeg;base64,QUJD"');
    expect(load.html.indexOf('__tiffinFrames')).toBeLessThan(load.html.indexOf('<title>'));
    expect(load.steps.filter((s) => s.shot)).toHaveLength(4);
    expect(got).toEqual({ shots: [
      { at: 'the front at 1.5 s', b64: 'S1' }, { at: 'the front at 6 s', b64: 'S2' },
      { at: 'the same screen after a finger dragged across its largest touchable part', b64: 'S3' }, { at: 'the back, once the front has played', b64: 'S4' },
    ], frameMs: 6.2, errors: ['boom'], still: false, dead: false, voids: [], wide: null });
  });
  it('gives the browser 25 seconds, and a look that runs over is no look', async () => {
    expect(CSIDE_MS).toBe(25_000);
    let signal: AbortSignal | undefined;
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => { signal = init.signal ?? undefined; throw new DOMException('timed out', 'TimeoutError'); } } as unknown as Fetcher;
    expect(await lookAt({ CSIDE }, 'b', '<html></html>')).toBeNull();
    expect(signal).toBeDefined();
  });
  it('a critic that does not answer in 25 seconds is no critique, and the call is stopped', async () => {
    let stopped = false;
    const rails = { house: { chat: (_q: unknown, _h: unknown, stop?: AbortSignal) => new Promise<never>((_, no) => stop!.addEventListener('abort', () => { stopped = true; no(new Error('aborted')); })) } };
    expect(await critique(rails as never, look(), 20)).toBeNull();
    expect(stopped).toBe(true);
  });
  it('no browser, or one that does not answer, is no look', async () => {
    expect(await lookAt({}, 'b', '<html></html>')).toBeNull();
    expect(await lookAt({ CSIDE: { fetch: async () => new Response('down', { status: 502 }) } as unknown as Fetcher }, 'b', '<html></html>')).toBeNull();
  });
  it('the meter goes in even without a head', () => {
    expect(forLook('<body>x</body>').startsWith('<script>')).toBe(true);
  });
});

describe('the bar is an editorial page in motion, not a widget or a still card (owner 12-10)', () => {
  it('the critic sends back a crowded face, cramped type and a still card as major, in what a picture shows', () => {
    expect(CRITIC).toMatch(/Major:[\s\S]*side margin[\s\S]*24 pixels/);
    expect(CRITIC).toMatch(/more than three blocks of text/);
    expect(CRITIC).toMatch(/still card or a widget/);
    expect(CRITIC).toMatch(/nothing moved between the front at 1\.5 s and at 6 s/);
  });
  it('the look says when the front did not move, and when a drag changed nothing', async () => {
    const at = (outputs: unknown[]) => lookAt({ CSIDE: { fetch: async () => Response.json({ outs: [{ ok: true, outputs }] }) } as unknown as Fetcher }, 'b', '<html></html>');
    expect(await at([null, 'S', null, 'S', true, 'S', null, 'B', 4])).toMatchObject({ still: true, dead: true });
    expect(await at([null, 'S1', null, 'S2', true, 'S3', null, 'B', 4])).toMatchObject({ still: false, dead: false });
    expect(await at([null, 'S1', null, 'S2', false, 'S2', null, 'B', 4])).toMatchObject({ dead: false });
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
  it('a script error, and a frame\'s own work over the budget', () => {
    expect(machineFaults(look())).toEqual([]);
    expect(machineFaults(look({ errors: ['THREE is not defined'], frameMs: 14.2 }))).toEqual([
      'the page throws: THREE is not defined',
      expect.stringMatching(/^the page's own work in a frame is 14.2 ms at the 95th percentile, over the 11 ms budget/),
    ]);
  });
});

describe('the loop: look, criticise, fix, until only minor faults are left', () => {
  it('a page with only minor faults is kept as it is, after one look', async () => {
    let built = 0;
    const r = await refine('<p>1</p>', { look: async () => look(), critique: async () => ({ major: [], minor: ['the accent could be warmer'] }), build: async () => { built += 1; return null; } });
    expect(r).toEqual({ html: '<p>1</p>', rounds: 0, minor: ['the accent could be warmer'], looked: true });
    expect(built).toBe(0);
  });
  it('major faults go back to the builder, and the fixed page is looked at again', async () => {
    const told: string[][] = [], looked: string[] = [];
    const r = await refine('<p>1</p>', {
      look: async (h) => { looked.push(h); return look(); },
      critique: async () => (looked.length === 1 ? { major: ['the title runs under the header'], minor: [] } : { major: [], minor: [] }),
      build: async (f) => { told.push(f); return '<p>2</p>'; },
    });
    expect(told).toEqual([['the title runs under the header']]);
    expect(looked).toEqual(['<p>1</p>', '<p>2</p>']);
    expect(r).toMatchObject({ html: '<p>2</p>', rounds: 1 });
  });
  it('a page still wrong after the last fix is kept where only the critic\'s eye or its frame time faults it', async () => {
    // Staging 2026-12-11: two runs built a page, were sent back twice by the critic and then failed whole after 3 to 4 minutes.
    let built = 0;
    const r = await refine('<p>1</p>', { look: async () => look({ frameMs: 30 }), critique: async () => ({ major: ['the title runs under the header'], minor: [] }), build: async () => { built += 1; return `<p>${built + 1}</p>`; } }, 2);
    expect(built).toBe(2);
    expect(r).toEqual({ html: '<p>3</p>', rounds: 2, minor: [], looked: false, left: [expect.stringMatching(/30 ms/), 'the title runs under the header'] });
  });
  it('a page still throwing, or still holding a void, after the last fix is not kept (owner 12-11)', async () => {
    const thrown = await refine('<p>1</p>', { look: async () => look({ errors: ['x is not defined'] }), critique: async () => ({ major: [], minor: [] }), build: async () => '<p>2</p>' }, 2);
    expect(thrown).toMatchObject({ failed: [expect.stringMatching(/x is not defined/)], rounds: 2 });
    const void_ = await refine('<p>1</p>', { look: async () => look({ voids: ['an empty box (div.a, 300×200 at 0,0)'] }), critique: async () => ({ major: [], minor: [] }), build: async () => '<p>2</p>' }, 2);
    expect(void_).toMatchObject({ failed: [expect.stringMatching(/an empty box/)], rounds: 2 });
  });
  it('past its time the loop keeps the page it has, built to the order, instead of failing it', async () => {
    let clock = 0, built = 0;
    const r = await refine('<p>1</p>', {
      look: async () => { clock += 30_000; return look(); },
      critique: async () => ({ major: ['the title runs under the header'], minor: [] }),
      build: async () => { built += 1; clock += 50_000; return '<p>2</p>'; },
      until: 60_000, now: () => clock,
    });
    expect(built).toBe(1);
    expect(r).toEqual({ html: '<p>2</p>', rounds: 1, minor: [], looked: false });
  });
  it('a fix that comes back unusable after its time is up keeps the page it had', async () => {
    // Staging 2026-12-11: the page met its order, the critic sent it back, the fix came back at 410 s (the loop's time
    // was up at 296 s) and did not hold the order, and the whole page was failed.
    let clock = 0;
    const r = await refine('<p>1</p>', {
      look: async () => { clock += 20_000; return look(); },
      critique: async () => ({ major: ['the title runs under the header'], minor: [] }),
      build: async () => { clock += 180_000; return null; },
      until: 90_000, now: () => clock,
    });
    expect(r).toEqual({ html: '<p>1</p>', rounds: 1, minor: [], looked: false });
    // Within its time, a fix that could not be made keeps the page too, unless the machine found it throwing or empty.
    const early = await refine('<p>1</p>', { look: async () => look(), critique: async () => ({ major: ['x'], minor: [] }), build: async () => null, until: Infinity });
    expect(early).toEqual({ html: '<p>1</p>', rounds: 1, minor: [], looked: false, left: ['x'] });
    const empty = await refine('<p>1</p>', { look: async () => look({ voids: ['an empty box (div.a, 300×200 at 0,0)'] }), critique: async () => ({ major: [], minor: [] }), build: async () => null, until: Infinity });
    expect(empty).toMatchObject({ failed: [expect.stringMatching(/an empty box/)] });
  });
  it('tells each look and each fix as it starts, with its round', async () => {
    const said: [string, number][] = [];
    let n = 0;
    await refine('<p>1</p>', {
      look: async (_h, round) => { said.push(['look', round]); return look(); },
      critique: async () => (n++ === 0 ? { major: ['x'], minor: [] } : { major: [], minor: [] }),
      build: async (_f, round) => { said.push(['fix', round]); return '<p>2</p>'; },
    });
    expect(said).toEqual([['look', 1], ['fix', 1], ['look', 2]]);
  });
  it('no eyes keep the page as the machine check left it', async () => {
    expect(await refine('<p>1</p>', { look: async () => null, critique: async () => null, build: async () => null })).toEqual({ html: '<p>1</p>', rounds: 0, minor: [], looked: false });
    expect(await refine('<p>1</p>', { look: async () => look(), critique: async () => null, build: async () => null })).toMatchObject({ html: '<p>1</p>', looked: false });
  });
});

/*
 * Owner 12-11: a page left with an empty canvas, a wireframe box where a picture or a widget should be, or a broken
 * picture is never kept. The machine finds them in the played page (both faces, by layout), not the critic by eye.
 */
describe('a void on the page is a fault the machine names', () => {
  it('the look runs the void finder last, and reads what it found', async () => {
    const sent: { steps: Record<string, unknown>[] }[] = [];
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)).loads[0]);
      return Response.json({ outs: [{ ok: true, outputs: [null, 'S1', null, 'S2', true, 'S3', null, 'B', 4, ['an empty box (div.globe-slot, 340×220 at 25,610)']] }] });
    } } as unknown as Fetcher;
    const got = await lookAt({ CSIDE }, 'b', '<html></html>');
    expect(sent[0]!.steps.at(-1)).toEqual({ eval: VOIDS });
    expect(got).toMatchObject({ voids: ['an empty box (div.globe-slot, 340×220 at 25,610)'] });
  });
  it('what the finder could not answer is no void', async () => {
    const got = await lookAt({ CSIDE: { fetch: async () => Response.json({ outs: [{ ok: true, outputs: [null, 'S1', null, 'S2', true, 'S3', null, 'B', 4, 'nope'] }] }) } as unknown as Fetcher }, 'b', '<html></html>');
    expect(got).toMatchObject({ voids: [] });
  });
  it('each void goes back to the builder as a major fault, saying where it is', () => {
    expect(machineFaults(look({ voids: ['a canvas that was never drawn (canvas#earth, 390×390 at 0,420)'] }))).toEqual([
      expect.stringMatching(/^nothing shows where something should: a canvas that was never drawn \(canvas#earth, 390×390 at 0,420\); fill it/),
    ]);
  });
  it('the finder looks for empty boxes, undrawn canvases and broken pictures', () => {
    expect(VOIDS).toMatch(/naturalWidth/);
    expect(VOIDS).toMatch(/getImageData/);
    expect(VOIDS).toMatch(/an empty box/);
    expect(VOIDS).toMatch(/parseFloat\(s\.opacity\)<1/);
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
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return Response.json({ outs: [{ ok: true, outputs: [null, 'S1', null, 'S2', true, 'S3', null, 'B', 4, []] }, { ok: true, outputs: [null, { span: 0.31, from: 24, to: 470 }] }] });
    } } as unknown as Fetcher;
    const got = await lookAt({ CSIDE }, 'b', '<html></html>');
    expect(WIDE).toEqual({ width: 1440, height: 900 });
    expect(sent[0]!.loads[1]!.viewport).toMatchObject(WIDE);
    expect(sent[0]!.loads[1]!.steps.at(-1)).toEqual({ eval: SPREAD });
    expect(got).toMatchObject({ wide: { span: 0.31, from: 24, to: 470 } });
  });
  it('a wide look that did not answer is no fault', async () => {
    const got = await lookAt({ CSIDE: { fetch: async () => Response.json({ outs: [{ ok: true, outputs: [null, 'S1', null, 'S2', true, 'S3', null, 'B', 4, []] }, { ok: false }] }) } as unknown as Fetcher }, 'b', '<html></html>');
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
