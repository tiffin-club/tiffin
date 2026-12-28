import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { briefPage } from '../src/make/brief.js';
import { MOTION_JS } from '../src/make/motion.js';
import { OPENING_CODE_MAX, OPENING_JS, OPENING_WORKER_JS, openingFaults } from '../src/make/opening.js';
import { dataFaults, shapeFaults } from '../src/track/character.js';

/* The opening of a brief: not one preset for every page. The model writes the choreography as layers
 * on a timeline (text split into letters, shapes, drawn paths, light sweeps, pictures); tiffin keeps only the shell's
 * rules: 2.5 to 3.5 seconds, a tap skips, reduced motion shows the end. With none written, a default of the same kind. */

/** A canvas context that records what is drawn, so a frame can be compared with another. */
function recorder() {
  const log: string[] = [];
  const g = new Proxy({}, {
    get: (_t, k: string) => k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? (s: string) => ({ width: s.length * 10 }) : k === 'canvas' ? { width: 400, height: 800 }
      : (...a: unknown[]) => { log.push(k + '(' + a.map((x) => typeof x === 'number' ? Math.round(x * 10) / 10 : typeof x).join(',') + ')'); },
    set: (_t, k: string, v: unknown) => { log.push(`${k}=${typeof v === 'number' ? Math.round(v * 100) / 100 : String(v)}`); return true; },
  });
  return { g, log };
}
function runtime() {
  const w: Record<string, unknown> = { matchMedia: () => ({ matches: false }), Path2D: class { constructor(public d: string) {} }, Image: class { complete = false; set src(_v: string) {} } };
  new Function('window', MOTION_JS)(w);
  new Function('window', OPENING_JS)(w);
  return w.tiffinOpening as { clean: (raw: unknown, assets?: string[]) => { dur: number; layers: { kind: string }[] } | null; fallback: (theme: object, subject: string, badge: string) => { dur: number; layers: { kind: string }[] }; paint: (g: unknown, spec: object, t: number, W: number, H: number, theme: object) => boolean };
}
const THEME = { ground: '#141416', ink: '#F4EFE6', accent: '#D91E2A' };
const frame = (spec: object, t: number) => { const { g, log } = recorder(); runtime().paint(g, spec, t, 400, 800, THEME); return log.join('|'); };

const SPEC = { dur: 3, layers: [
  { kind: 'text', text: 'FC Seoul', split: 'char', stagger: 0.06, size: 0.16, font: 'display', color: 'ink', keys: [[0.2, { x: 0.5, y: 0.56, o: 0 }, 'out'], [1.1, { x: 0.5, y: 0.5, o: 1 }, [0.22, 1, 0.36, 1]]] },
  { kind: 'path', d: 'M 100 500 C 300 100 700 900 900 500', draw: [0.3, 1.6], stroke: 'accent', width: 6, box: [1000, 1000], w: 0.8, keys: [[0, { x: 0.5, y: 0.7, o: 1 }, 'linear']] },
  { kind: 'sweep', angle: 20, width: 0.3, color: 'accent', keys: [[0.4, { x: -0.2, o: 0.9 }, 'out'], [1.8, { x: 1.2, o: 0 }, 'out']] },
] };

describe('openingFaults: what the server refuses of a written opening', () => {
  const at = (o: unknown) => openingFaults(o).map((f) => f.at);
  it('takes the layers above, and none at all', () => {
    expect(at(SPEC)).toEqual([]);
    expect(at(undefined)).toEqual([]);
  });
  it('sends back what is not a list of layers, too many, or a path that is more than numbers and drawing commands', () => {
    expect(at('slow fade')).toEqual(['opening']);
    expect(at({ dur: 3, layers: Array.from({ length: 13 }, () => SPEC.layers[2]) })).toEqual(['opening.layers']);
    expect(at({ dur: 3, layers: [{ ...SPEC.layers[1], d: 'M 0 0 L javascript:1' }] })).toEqual(['opening.layers.0.d']);
    expect(at({ dur: 3, layers: [{ kind: 'video' }] })).toEqual(['opening.layers.0.kind']);
  });
  it('is held with the data: a brief with a bad opening is refused, a good one passes, and a day without one keeps the shape', () => {
    const base = { asOf: '2026-12-09', lede: 'Seoul beat Ulsan 2–1 and went top', context: 'A late penalty decided it.', since: 'first', parts: ['a', 'b', 'c'], items: [1, 2, 3].map((n) => ({ title: `Seoul beat Ulsan ${n}`, why: 'It decides who leads at the break.', source: 'https://club.example/' + n, at: '2026-12-08', area: 'a' })) };
    const srcs = [{ kind: 'feed', url: 'https://club.example/rss', gives: ['x'] }] as never;
    const faults = (d: object) => dataFaults('tracking', d, srcs, Date.parse('2026-12-09T12:00:00Z')).map((f) => f.at);
    expect(faults({ ...base, opening: SPEC })).toEqual([]);
    expect(faults({ ...base, opening: 'x' })).toEqual(['opening']);
    expect(shapeFaults({ ...base, opening: SPEC }, base)).toEqual([]);
  });
});

describe('the opening runtime', () => {
  const rt = runtime();
  it('clamps what it is given: 2.5 to 3.5 seconds, twelve layers, a color that is a name or a hex, and a path of numbers only', () => {
    expect(rt.clean({ dur: 9, layers: [SPEC.layers[2]] })!.dur).toBe(3.5);
    expect(rt.clean({ dur: 0.1, layers: [SPEC.layers[2]] })!.dur).toBe(2.5);
    expect(rt.clean({ dur: 3, layers: Array.from({ length: 20 }, () => SPEC.layers[2]) })!.layers).toHaveLength(12);
    expect(rt.clean({ dur: 3, layers: [{ ...SPEC.layers[1], d: 'M 0 0 L x' }, SPEC.layers[2]] })!.layers.map((l) => l.kind)).toEqual(['sweep']);
    expect(rt.clean({ dur: 3, layers: [{ kind: 'image', asset: 'nope.png', keys: [] }] }, ['web-1.png'])).toBeNull();
    expect(rt.clean('nothing')).toBeNull();
  });
  it('draws something else at every moment of the written choreography, and the same thing at the same moment', () => {
    const a = frame(SPEC, 0.4), b = frame(SPEC, 1.2), c = frame(SPEC, 2.4);
    expect(new Set([a, b, c]).size).toBe(3);
    expect(frame(SPEC, 1.2)).toBe(b);
    expect(frame(SPEC, 0.4)).toBe(a);
  });
  it('lets letters arrive one after another: at a moment between the first letter and the last, they are not alike', () => {
    expect(frame({ dur: 3, layers: [SPEC.layers[0]] }, 0.5)).not.toBe(frame({ dur: 3, layers: [{ ...SPEC.layers[0], stagger: 0 }] }, 0.5));
  });
  it('keeps a line on the screen: a text wider than the canvas is set smaller, so its letters stay inside', () => {
    const wide = { dur: 3, layers: [{ kind: 'text', text: 'a headline far longer than any four hundred pixels could hold', split: 'none', size: 0.2, keys: [[0, { x: 0.5, y: 0.5, o: 1 }, 'out']] }] };
    const fonts = (spec: object) => { const { g, log } = recorder(); runtime().paint(g, spec, 1, 400, 800, THEME); return log.filter((l) => l.startsWith('font=')); };
    expect(fonts(wide).at(-1)).not.toBe(fonts({ ...wide, layers: [{ ...wide.layers[0], text: 'short' }] }).at(-1));
  });
  it('ends: after its duration it draws nothing and says it is over', () => {
    const { g, log } = recorder();
    expect(rt.paint(g, SPEC, 3.01, 400, 800, THEME)).toBe(false);
    expect(log).toEqual([]);
    expect(rt.paint(g, SPEC, 1, 400, 800, THEME)).toBe(true);
  });
  it('has a default for a page that wrote none: a badge, the subject in letters, a line of light', () => {
    const d = rt.fallback(THEME, 'FC Seoul', 'FCS');
    expect(d.dur).toBeGreaterThanOrEqual(2.5);
    expect(d.dur).toBeLessThanOrEqual(3.5);
    expect(new Set(d.layers.map((l) => l.kind))).toEqual(new Set(['shape', 'text', 'sweep']));
    expect(frame(d, 0.5)).not.toBe(frame(d, 1.8));
  });
});

describe('briefPage plays its opening', () => {
  const html = briefPage('FC Seoul', 'en');
  it('on a canvas above the cover, skipped by a tap, shown at its end when motion is reduced, and the cover sets in after it', () => {
    expect(html).toContain('data-open');
    expect(html).toContain('tiffinOpening.paint');
    expect(html).toMatch(/addEventListener\('click'[^)]*\)/);
    expect(html).toContain('prefers-reduced-motion');
    expect(html).toMatch(/t - OPEN/);
  });
});

/* The second step: a choreography the score cannot say is written as canvas code, run where it cannot reach the app. */

/** The worker as the page makes it: its source run with a `self` of ours, and what the page posts to it. */
function worker() {
  const sent: unknown[] = [], self: Record<string, unknown> = {};
  new Function('self', 'postMessage', OPENING_WORKER_JS)(self, (m: unknown) => sent.push(m));
  const post = (data: object) => (self.onmessage as (e: { data: object }) => void)({ data });
  return { post, sent, self };
}
const canvasStub = () => { const { g, log } = recorder(); return { cv: { width: 0, height: 0, getContext: () => g }, log }; };

describe('opening as code: what is accepted of it', () => {
  const at = (o: unknown) => openingFaults(o).map((f) => f.at);
  it('takes code as a string in place of layers, up to a size, and nothing else in its place', () => {
    expect(at({ dur: 3, code: 'ctx.fillRect(0, 0, W * t / 3, 10);' })).toEqual([]);
    expect(at({ dur: 3, code: 42 })).toEqual(['opening.code']);
    expect(at({ dur: 3, code: 'x'.repeat(OPENING_CODE_MAX + 1) })).toEqual(['opening.code']);
    expect(at({ dur: 3 })).toEqual(['opening']);
  });
});

describe('the opening worker', () => {
  it('draws the model’s code at the time it is given, over the ground, and says when it is done', () => {
    const w = worker(), { cv, log } = canvasStub();
    w.post({ init: 1, canvas: cv, code: 'ctx.fillStyle = th.accent; ctx.fillRect(0, 0, W * M.ease.out(M.span(t, 0, 2)), 10);' });
    expect(w.sent).toEqual([{ ready: 1 }]);
    w.post({ t: 1, W: 400, H: 800, th: THEME });
    const one = log.join('|'); log.length = 0;
    w.post({ t: 2, W: 400, H: 800, th: THEME });
    expect(log.join('|')).not.toBe(one);
    expect(one).toContain('fillRect(0,0,400,800)');
    expect(w.sent.at(-1)).toEqual({ done: 2 });
  });
  it('says so when the code does not parse or throws, so the page plays its fallback', () => {
    const a = worker(); a.post({ init: 1, canvas: canvasStub().cv, code: 'this is not code (' });
    expect(a.sent[0]).toMatchObject({ error: expect.any(String) });
    const b = worker(); b.post({ init: 1, canvas: canvasStub().cv, code: 'throw new Error("no")' });
    b.post({ t: 1, W: 10, H: 10, th: THEME });
    expect(b.sent.at(-1)).toMatchObject({ error: 'no' });
  });
  it('has easing and nothing of the page: the code gets M, and no window, document or tiffin', () => {
    const w = worker(), { cv } = canvasStub();
    w.post({ init: 1, canvas: cv, code: 'if (typeof document !== "undefined" || typeof tiffin !== "undefined" || typeof parent !== "undefined") throw new Error("reached"); M.bez(.22, 1, .36, 1)(.5);' });
    w.post({ t: 1, W: 10, H: 10, th: THEME });
    expect(w.sent.at(-1)).toEqual({ done: 1 });
  });
});

describe('briefPage runs the code only in a worker, and falls back', () => {
  const html = briefPage('FC Seoul', 'en');
  it('makes a worker from a blob, hands it an offscreen canvas, ends it with the opening, and plays the score or the default if it fails', () => {
    expect(html).toContain('new Worker(');
    expect(html).toContain('transferControlToOffscreen');
    expect(html).toContain('.terminate()');
    expect(html).toContain('data-open-code');
  });
});

describe('the mark covers the whole screen but the status bar band, which is the app\u2019s own from the first frame', () => {
  const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  // The mark may stand on the colour of the work it opens on (data-ground, a link's front): the bar took it (owner 12-26).
  it('sits just under the band, and on its own ground the two are one colour from the top edge', () => {
    const band = Number(/\.status-strip \{[^}]*z-index: (\d+)/.exec(css)![1]);
    const mark = Number(/#opening \{[^}]*z-index: (\d+)/.exec(html)![1]);
    expect(mark).toBe(band - 1);
    const deep = (sel: string): string => css.slice(css.indexOf(`\n${sel}`)).match(/--deep: (#[0-9a-f]{6})/)![1]!;
    expect(/#opening \{[^}]*background: (#[0-9a-f]{6})/.exec(html)![1]).toBe(deep(':root, .header'));
    expect(/html\[data-look='light'\] #opening \{ background: (#[0-9a-f]{6})/.exec(html)![1]).toBe(deep(":root[data-look='light']"));
  });
});
