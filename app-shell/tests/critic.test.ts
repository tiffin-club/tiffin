import { describe, expect, it } from 'vitest';
import { SPEC } from '../src/page/make.js';
import { BACK_USE, CRITIC, CSIDE_MS, MEASURE, SPREAD, VOIDS, WIDE, critique, critiqueOf, forLook, lookAt, machineFaults, refine, type Look } from '../src/make/critic.js';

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
    ], frameMs: 6.2, errors: ['boom'], still: false, dead: false, voids: [], floor: [], wide: null });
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
  it('hands each page the machine finds keepable to be shown before the critic reads it, and never one that throws (owner 12-11)', async () => {
    const said: string[] = [];
    const r = await refine('<p>1</p>', {
      look: async (h) => { said.push('look ' + h); return look(h === '<p>1</p>' ? { errors: ['x is not defined'] } : {}); },
      critique: async () => { said.push('critic'); return said.filter((x) => x === 'critic').length < 3 ? { major: ['the title runs under the header'], minor: [] } : { major: [], minor: [] }; },
      build: async (_f, round) => `<p>${round + 1}</p>`,
      show: async (h) => { said.push('show ' + h); },
    }, 2);
    expect(said).toEqual(['look <p>1</p>', 'critic', 'look <p>2</p>', 'show <p>2</p>', 'critic', 'look <p>3</p>', 'show <p>3</p>', 'critic']);
    expect(r).toMatchObject({ html: '<p>3</p>', looked: true });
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
    expect(sent[0]!.steps.some((s) => s.eval === VOIDS)).toBe(true);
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

/*
 * The floor of the look (2026-12-11, QA of the staging make): what a machine can say of a played page without a model.
 * Measured in the same browser call as the pictures, by one more eval each, so a look costs about the same. These
 * faults are major and go back to the builder inside the rounds it already has; none of them is "never kept"
 * (that would fail pages whole again, as the 2/2 of that QA), a page that still has one is kept and says so.
 */
describe('the floor of the look: sizes, edges, fonts and the turn', () => {
  it('the look measures the turned back, then the way back to the front, after the void finder', async () => {
    const sent: { steps: Record<string, unknown>[] }[] = [];
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)).loads[0]);
      return Response.json({ outs: [{ ok: true, outputs: [null, 'S1', null, 'S2', true, 'S3', null, 'B', 4, [], [['back-hidden', '.face.back']], null, [['no-size', 'canvas#scene, 0×0 at 0,96']]] }] });
    } } as unknown as Fetcher;
    const got = await lookAt({ CSIDE }, 'b', '<html></html>');
    const steps = sent[0]!.steps, v = steps.findIndex((s) => s.eval === VOIDS);
    expect(steps[v + 1]).toEqual({ eval: MEASURE('back') });
    expect(steps[v + 3]).toEqual({ eval: MEASURE('front') });
    expect(got?.floor).toEqual([{ code: 'back-hidden', at: '.face.back' }, { code: 'no-size', at: 'canvas#scene, 0×0 at 0,96' }]);
  });
  it('what the measures could not answer is no fault', async () => {
    const got = await lookAt({ CSIDE: { fetch: async () => Response.json({ outs: [{ ok: true, outputs: [null, 'S1', null, 'S2', true, 'S3', null, 'B', 4, [], 'nope', null, [['x']]] }] }) } as unknown as Fetcher }, 'b', '<html></html>');
    expect(got?.floor).toEqual([]);
  });
  it('each goes back to the builder as one major fault, saying what and where', () => {
    const f = machineFaults(look({ floor: [
      { code: 'back-hidden', at: '.face.back' }, { code: 'front-over-back', at: '.face.front' }, { code: 'front-hidden', at: '.face.front' },
      { code: 'back-over-front', at: '.face.back' }, { code: 'no-size', at: 'canvas#scene, 0×0 at 0,96' }, { code: 'cut', at: 'h1.title, 41% shown' }, { code: 'font', at: 'Bebas Neue' },
    ] }));
    expect(f).toHaveLength(7);
    expect(f[0]).toMatch(/turn does not show the back/);
    expect(f[1]).toMatch(/front still shows after the turn/);
    expect(f[2]).toMatch(/front does not come back/);
    expect(f[3]).toMatch(/back still shows after the way back/);
    expect(f[4]).toMatch(/no size: canvas#scene, 0×0 at 0,96/);
    expect(f[5]).toMatch(/cut off by the screen's edge: h1\.title, 41% shown/);
    expect(f[6]).toMatch(/typeface did not load: Bebas Neue/);
  });
  it('a page that still has one after its last fix is kept and says so, never failed', async () => {
    const floor = look({ floor: [{ code: 'no-size', at: 'canvas#scene, 0×0 at 0,96' }] });
    const r = await refine('<p>1</p>', { look: async () => floor, critique: async () => ({ major: [], minor: [] }), build: async (_f, _n, h) => h + '.' });
    expect(r).toMatchObject({ looked: false, rounds: 2, left: [expect.stringMatching(/no size/)] });
  });
  it('a fix in flight is stopped at the budget and the page it had is kept', async () => {
    let signal: AbortSignal | undefined;
    const r = await refine('<p>1</p>', {
      look: async () => look({ floor: [{ code: 'cut', at: 'h1' }] }), critique: async () => ({ major: [], minor: [] }),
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
  it('text cut by the screen edge is named, and a parked or clipped piece is not', async () => {
    expect(await measured(shell('', '<p>f</p>', '<h1 style="position:absolute;left:200px;top:300px;font:700 60px sans-serif;white-space:nowrap">Espresso extraction</h1>'))).toContain('cut');
    expect(await measured(shell('', '<p>f</p>', '<h1 style="position:absolute;left:500px;top:300px;white-space:nowrap">parked</h1><div style="overflow:hidden;width:390px"><h2 style="white-space:nowrap;margin-left:300px">clipped by design</h2></div>'))).toEqual([]);
  });
});

/*
 * Spec 12-11: the back is where a person decides, not a text summary with the same buttons laid over it. The machine
 * turns the page to its back and taps its controls (buttons, tabs, switches, fields, up to four): a back none of whose
 * controls changes it is inert; three or more controls with the same words are one button spread around.
 */
describe('the back is a surface to decide on', () => {
  it('the look turns to the back again and taps it, last', async () => {
    const sent: { steps: Record<string, unknown>[] }[] = [];
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)).loads[0]);
      return Response.json({ outs: [{ ok: true, outputs: [null, 'S1', null, 'S2', true, 'S3', null, 'B', 4, [], [], null, [], null, [['back-inert', '1 control, none changes the back']]] }] });
    } } as unknown as Fetcher;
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
