import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { lies, PAIR, topAt } from '../web/src/safe.js';

/*
 * Owner 12-26, a phone's picture of a game: ✕, ⋯ and "Change it" lay on its stick. Over a game the foot of the screen is the game's, and
 * the app's marks hang from the top edge, where the game has nothing; while it is in the hands they take no press at all. On any
 * other page they keep the foot, and stand clear of its controls as of its words. In a real browser: tests/play-edge.e2e.mjs.
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const css = read('../web/src/styles.css'), app = read('../web/src/App.tsx'), pages = read('../web/src/Pages.tsx'), bridge = read('../src/play/bridge.client.js');
const phone = { left: 4, right: 408, top: 0, low: 332 };

describe('where ✕ and ⋯ stand over a game', () => {
  it('the middle of the top edge, while it is free', () => {
    expect(topAt([], phone)).toEqual({ x: 162, y: 0 });
    expect(PAIR.h).toBe(44); expect(PAIR.w / 2).toBe(44);
  });
  it('beside what the game has there, as near the middle as it can (the picture: a name, then four buttons)', () => {
    const row = [{ x: 22, y: 35, w: 116, h: 17 }, ...[232, 277, 321, 371].map((x) => ({ x, y: 33, w: 24, h: 22 }))], to = topAt(row, phone)!;
    expect(to.y).toBe(0); expect(lies({ ...to, ...PAIR }, row)).toBe(false); expect(Math.abs(to.x - 162)).toBeLessThanOrEqual(24);
  });
  it('down a side where a row fills the edge, never in the lower half; nowhere where nothing is free', () => {
    const row = { x: 0, y: 8, w: 412, h: 32 }, to = topAt([row], phone)!;
    expect(to).toEqual({ x: 4, y: 40 });
    expect(topAt([row, { x: 0, y: 40, w: 412, h: 400 }], phone)).toBeNull();
  });
  it('stays where it is while that is free, so it does not hop as the game\'s words change', () => {
    expect(topAt([], phone, { x: 100, y: 0 })).toEqual({ x: 100, y: 0 });
    expect(topAt([{ x: 100, y: 10, w: 20, h: 20 }], phone, { x: 100, y: 0 })).not.toEqual({ x: 100, y: 0 });
    expect(topAt([], phone, { x: 700, y: 0 })).toEqual({ x: 162, y: 0 });
  });
});

describe('a game in the hands', () => {
  const from = bridge.indexOf('  var held = new Set();'), code = bridge.slice(from, bridge.indexOf('  // A page that holds the mouse (pointer lock)', from));
  const play = (steps: [string, Record<string, unknown>][], game = true): unknown[] => {
    const said: unknown[] = [], on: Record<string, ((e: unknown) => void)[]> = {};
    runInNewContext(code, { say: (m: unknown) => said.push(m), played: () => game, words: () => {}, setTimeout: () => 0, addEventListener: (t: string, f: (e: unknown) => void) => { (on[t] ??= []).push(f); } });
    for (const [t, e] of steps) on[t]?.forEach((f) => f(e));
    return said.map((m) => (m as { on: boolean }).on);
  };
  const down = (pointerId: number, isPrimary = pointerId === 1): [string, Record<string, unknown>] => ['pointerdown', { pointerId, isPrimary }], up = (pointerId: number): [string, Record<string, unknown>] => ['pointerup', { pointerId }];
  it('says so until the last finger is lifted, not the first', () => {
    expect(play([down(1), down(2), up(2), up(1)])).toEqual([true, true, false]);
    expect(play([down(1), ['pointercancel', { pointerId: 1 }]])).toEqual([true, false]);
    expect(play([down(1), up(1)], false)).toEqual([]);
  });
  it('a finger the system lost never keeps the way out hidden: the next one lets it go', () => {
    expect(play([down(7, false), down(1), up(1)])).toEqual([true, true, false]);
  });
  it('a key held, and a mouse\'s button let go outside the page', () => {
    expect(play([['keydown', { key: 'w', code: 'KeyW' }], ['keyup', { code: 'KeyW' }]])).toEqual([true, false]);
    expect(play([['keydown', { key: 'Escape', code: 'Escape' }]])).toEqual([]);
    expect(play([down(1), ['pointermove', { pointerId: 1, pointerType: 'mouse', buttons: 0 }]])).toEqual([true, false]);
  });
  it('and then nothing of the app\'s takes a press or shows but the grip; the hands off it, they come back', () => {
    expect(css).toMatch(/\.app\[data-game\]\[data-chrome='off'\]\[data-hands\] :is\(\.focus-exit, \.focus-more\)\[data-on\]:not\(:focus-visible\)[^{]*\{ opacity: 0; pointer-events: none;/);
    expect(css).toMatch(/\.app\[data-game\]\[data-hands\] \.pages \.edge \{ pointer-events: none; \}/);
    expect(app).toMatch(/if \(!on\) lifted\.current = window\.setTimeout\(\(\) => setHands\(false\), HANDS_OFF\);/);
    expect(app).toMatch(/export const HANDS_OFF = 2000;/);
  });
});

describe('the foot of a game is the game\'s', () => {
  it('a game is one that says so, or is kept under Games', () => {
    expect(app).toMatch(/const game = Boolean\(focus && page && !closed && \(games\.has\(page\.id\) \|\| page\.feat\?\.cat === 'games'\)\);/);
    expect(pages).toMatch(/tell\(\{ tiffin: 'inside', on: focus, game \}\);/);
  });
  it('whatever stands in the foot\'s row is not there over a game: it is the last row of the work\'s place, at any width', () => {
    expect(css).toMatch(/\.app\[data-game\] :is\(\.focus-ask, \.focus-say\) \{ display: none; \}/);
    expect(css).toMatch(/\.app\[data-game\] \.place-says \{ display: block; \}/);
    expect(css.indexOf('.app[data-game] .place-says { display: block; }')).toBeGreaterThan(css.indexOf('  .place-says { display: none; }'));
  });
  it('and the page is told no box at its foot', () => {
    expect(pages).toMatch(/if \(focusRef\.current && gameRef\.current\) \{ [^}]*\}\n    else if \(focusRef\.current\) add\(app\.querySelector\('\.focus-exit'\), 'bottom', FOOT_AIR\);/);
  });
});

describe('the marks read on what plays', () => {
  const lum = (c: number[]): number => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }); return .2126 * r! + .7152 * g! + .0722 * b!; };
  const mix = (a: number[], b: number[], t: number): number[] => a.map((v, i) => v * t + b[i]! * (1 - t));
  const ratio = (a: number[], b: number[]): number => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + .05) / (y! + .05); };
  const WHITE = [255, 255, 255];
  it('over a game, 3:1 at least on snow, on sand and at night', () => {
    const ground = Number(/\.app\[data-game\] :is\(\.focus-exit, \.focus-more, \.focus-pause\) i \{[^}]*background: rgba\(22, 22, 24, ([.\d]+)\)/.exec(css)![1]);
    for (const page of [WHITE, [196, 98, 63], [10, 10, 12]]) expect(ratio(WHITE, mix([22, 22, 24], page, ground))).toBeGreaterThanOrEqual(3);
  });
  it('at the foot of a dark page, faint as they are, 3:1 on its middle tones', () => {
    const faint = Number(/--faint-mark: ([.\d]+);/.exec(css)![1]);
    for (const page of [[196, 98, 63], [70, 110, 90], [20, 24, 30]]) {
      // The glass there: what is under it at .72 of its light, a thin white fill, and the mark in white.
      const glass = mix(WHITE, page.map((v) => v * .72), .09), mark = mix(WHITE, glass, .92);
      expect(ratio(mix(mark, page, faint), mix(glass, page, faint))).toBeGreaterThanOrEqual(3);
    }
  });
});
