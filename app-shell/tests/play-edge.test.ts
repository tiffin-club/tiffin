import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { lies, sideUp, sidesUp, TOP_KEPT } from '../web/src/safe.js';

/*
 * Owner 12-26, a phone's picture of a game: ✕, ⋯ and "Change it" lay on its stick. Hung from the top edge instead, they were out of the
 * thumb's reach and in the way of the game's own title (owner 12-26, the same day). Over a game ✕ and ⋯ stand where they stand over any
 * work, one in each bottom corner, and up that side where the game has a control; nothing of the app's stands along the top. While
 * it is in the hands they take no press at all. In a real browser: tests/play-edge.e2e.mjs.
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const css = read('../web/src/styles.css'), app = read('../web/src/App.tsx'), pages = read('../web/src/Pages.tsx'), bridge = read('../src/play/bridge.client.js');
/** ✕ and ⋯ on a phone of 412 by 830; a stick, and two buttons one over the other, with no words. */
const exit = { x: 12, y: 766, w: 44, h: 44 }, more = { x: 354, y: 766, w: 44, h: 44 }, stick = { x: 21, y: 696, w: 94, h: 94 }, buttons = [{ x: 326, y: 658, w: 60, h: 60 }, { x: 326, y: 730, w: 60, h: 60 }], most = 766 - TOP_KEPT;
const at = (m: typeof exit, up: number): typeof exit => ({ ...m, y: m.y - up });

describe('where ✕ and ⋯ stand over a game', () => {
  it('in the two bottom corners, as over any other work, while they are free', () => {
    expect(sideUp(exit, [], most)).toBe(0); expect(sideUp(more, [{ x: 146, y: 760, w: 120, h: 20 }], most)).toBe(0);
  });
  it('up its own side, just clear of the stick or of all the buttons there', () => {
    const up = sideUp(exit, [stick], most), over = sideUp(more, buttons, most);
    expect(lies(at(exit, up), [stick])).toBe(false); expect(stick.y - (exit.y - up + exit.h)).toBeLessThanOrEqual(12);
    expect(lies(at(more, over), buttons)).toBe(false); expect(buttons[0]!.y - (more.y - over + more.h)).toBeLessThanOrEqual(12);
  });
  it('never on the top of the screen: with the whole side taken it stays in its corner, so there is always a way out', () => {
    expect(sideUp(exit, [{ x: 0, y: 150, w: 206, h: 680 }], most)).toBe(0);
  });
  it('stays where it is while that is free, so it does not hop as the game\'s words change', () => {
    expect(sideUp(exit, [], most, 122)).toBe(122); expect(sideUp(exit, [stick], most, 60)).not.toBe(60); expect(sideUp(exit, [], most, 900)).toBe(0);
  });
  it('on one line where both have to go up; where one corner is free, each by itself', () => {
    const [a, b] = sidesUp([exit, more], [stick, ...buttons], most); expect(a).toBe(b); expect(lies(at(exit, a!), [stick, ...buttons]) || lies(at(more, b!), [stick, ...buttons])).toBe(false);
    expect(sidesUp([exit, more], buttons, most)[0]).toBe(0);
    // The other has something of the game's just there: it keeps its own height.
    const badge = { x: 10, y: more.y - sideUp(more, buttons, most) - 20, w: 40, h: 30 }; expect(sidesUp([exit, more], [stick, badge, ...buttons], most)[0]).toBe(sideUp(exit, [stick, badge], most));
  });
  it('nothing of the app\'s is placed at the top for a game: no grip, no mark hung from it', () => {
    expect(css).not.toMatch(/focus-grip/); expect(app).not.toMatch(/focus-grip/);
    for (const [, body] of css.matchAll(/\.app\[data-game\][^{}]*\{([^}]*)\}/g)) expect(body).not.toMatch(/(^|[; ])top:/);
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
  it('and then nothing of the app\'s takes a press or shows; the hands off it, they come back', () => {
    expect(css).toMatch(/\.app\[data-game\]\[data-chrome='off'\]\[data-hands\] :is\(\.focus-exit, \.focus-more, \.focus-sound\)\[data-on\]:not\(:focus-visible\)[^{]*\{ opacity: 0; pointer-events: none;/);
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
  it('whatever stands in the foot\'s row is not there over a game, at any width: it comes once the work is set back', () => {
    expect(css).toMatch(/\.app\[data-focus\]:not\(\[data-back\], \[data-room\]\) :is\(\.focus-ask, \.focus-say\) \{ opacity: 0; visibility: hidden;/); expect(app).toMatch(/data-room=\{focus && page && !game && /);
    expect(css).not.toMatch(/place-says/);
  });
  it('and the page is told no box at its foot', () => {
    expect(pages).toMatch(/if \(focusRef\.current && gameRef\.current\) \{ [^}]*\}\n    else if \(focusRef\.current\) add\(app\.querySelector\('\.focus-pause'\), 'bottom', FOOT_AIR\);/);
  });
});

describe('the marks read on what plays', () => {
  const lum = (c: number[]): number => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }); return .2126 * r! + .7152 * g! + .0722 * b!; };
  const mix = (a: number[], b: number[], t: number): number[] => a.map((v, i) => v * t + b[i]! * (1 - t));
  const ratio = (a: number[], b: number[]): number => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + .05) / (y! + .05); };
  const WHITE = [255, 255, 255];
  it('over a game, 3:1 at least on snow, on sand and at night', () => {
    const ground = Number(/\.app\[data-game\] :is\(\.focus-exit, \.focus-more, \.focus-sound\) i \{[^}]*background: rgba\(22, 22, 24, ([.\d]+)\)/.exec(css)![1]);
    for (const page of [WHITE, [196, 98, 63], [10, 10, 12]]) expect(ratio(WHITE, mix([22, 22, 24], page, ground))).toBeGreaterThanOrEqual(3);
  });
  it('at the foot of a dark page, faint as they are, 3:1 on its middle tones and on white', () => {
    const faint = Number(/--faint-mark: ([.\d]+);/.exec(css)![1]);
    const root = css.slice(css.indexOf(':root {\n  --glass-fill')), fill = Number(/--glass-fill: [^;]*rgba\(255, 255, 255, ([.\d]+)\)\);/.exec(root)![1]), dims = Number(/--glass-filter: [^;]*brightness\(([.\d]+)\)/.exec(root)![1]);
    for (const page of [WHITE, [196, 98, 63], [70, 110, 90], [20, 24, 30]]) {
      // The glass there: what is under it at its share of the light, a thin white fill, and the mark in white.
      const glass = mix(WHITE, page.map((v) => v * dims), fill);
      expect(ratio(mix(WHITE, glass, .92 * faint), glass)).toBeGreaterThanOrEqual(3);
    }
  });
});
