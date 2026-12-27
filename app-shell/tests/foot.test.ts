import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FOCUS_BOX } from '../src/page/covers.js';
import { FOOT_AIR, FOOT_LOW, FOOT_UP_MAX, footAt, footClear, footFree, footUp } from '../web/src/safe.js';

/*
 * Owner 2026-12-22: Focus's ✕ lay on a page's own words ("Rises 4:18"). A page that keeps no safe box (safe.ts) is not
 * moved: the app's foot (✕ and the page's name) stands up clear of its words instead.
 */
const exit = { x: 26, y: 836, w: 44, h: 44 }, place = { x: 530, y: 836, w: 380, h: 44 };
const read = (f: string): string => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

describe('Focus\'s foot stands clear of what the page says', () => {
  it('stays where it is while nothing is under it', () => {
    expect(footUp(exit, [])).toBe(0);
    expect(footUp(exit, [{ x: 30, y: 780, w: 90, h: 20 }, { x: 200, y: 850, w: 120, h: 20 }])).toBe(0);
  });
  it('stands above the line it lay on, with room between', () => {
    expect(footUp(exit, [{ x: 30, y: 840, w: 70, h: 18 }])).toBe(48);
  });
  it('moves only the mark that lies on them: the name in the middle stays at the foot', () => {
    expect(footUp(place, [{ x: 30, y: 840, w: 70, h: 18 }])).toBe(0);
  });
  it('goes past every line stacked there, never onto the next one', () => {
    expect(footUp(exit, [{ x: 30, y: 840, w: 70, h: 18 }, { x: 28, y: 780, w: 180, h: 56 }])).toBe(108);
  });
  it('does not climb into a page that is words all the way up, nor trust a number that is none', () => {
    expect(footUp(exit, Array.from({ length: 20 }, (_, i) => ({ x: 20, y: 500 + i * 20, w: 300, h: 18 })))).toBe(0);
    expect(footUp(exit, [{ x: Number.NaN, y: 840, w: 70, h: 18 }])).toBe(0);
    expect(FOOT_UP_MAX).toBeLessThanOrEqual(240);
  });
  it('sits down under a last line that only brushes it, all on one line still, and stands up only where there is no room below', () => {
    const phone = [{ x: 12, y: 746, w: 44, h: 44 }, { x: 64, y: 746, w: 258, h: 44 }], rises = { x: 30, y: 758, w: 74, h: 18 }, head = { x: 28, y: 690, w: 200, h: 48 };
    expect(footAt(phone, [rises, head], 844)).toEqual([-36, -36]);
    expect(844 - 790 - 36).toBeGreaterThanOrEqual(FOOT_LOW);
    expect(footAt(phone, [{ ...rises, y: 700 }], 844)).toEqual([0, 0]);
    expect(footAt(phone, [{ ...rises, y: 790 }], 844)).toEqual([0, 0]);
    expect(footAt(phone, [{ ...rises, y: 780 }], 844)).toEqual([18, 18]);
    expect(footAt([exit, place], [{ x: 30, y: 826, w: 70, h: 18 }], 900)[1]).toBe(0);
  });
  it('keeps the two at one height where both have to stand up and both are free there; else each its own', () => {
    // A row of the page's buttons across the foot, and over the left of it alone a paragraph.
    const two = [{ x: 12, y: 780, w: 44, h: 44 }, { x: 332, y: 780, w: 44, h: 44 }], row = { x: 24, y: 740, w: 342, h: 90 }, words = { x: 24, y: 620, w: 200, h: 80 };
    expect(footAt(two, [row], 844)).toEqual([92, 92]);
    expect(footAt(two, [row, words], 844)).toEqual([212, 212]);
    expect(footAt(two, [row, words, { x: 340, y: 600, w: 26, h: 20 }], 844)).toEqual([212, 92]);
  });
  it('and a page that keeps the safe box is told of the air above ✕ too, so its last line never sits on the button', () => {
    expect(read('web/src/Pages.tsx')).toMatch(/add\(app\.querySelector\('\.focus-pause'\), 'bottom', FOOT_AIR\)/);
    expect(FOCUS_BOX.bottom).toBe(34 + 6 + 56 + FOOT_AIR);
  });
  it('is told where the words are, never what they say, and moves by transform alone', () => {
    expect(read('src/play/bridge.client.js')).toMatch(/say\(\{ tiffin: "words", at: at, named: !!called && large\.indexOf\(called\) >= 0 \}\)/);
    expect(read('web/src/styles.css')).toMatch(/\.focus-pause, \.focus-hand, \.focus-say, \.place \{ translate: 0 calc\(-1 \* var\(--foot-up, 0px\)\); \}/);
  });
});

describe('the work\'s one line at the foot', () => {
  const screen = 844, button = { x: 158, y: 784, w: 200, h: 52 }, card = { x: 16, y: 516, w: 358, h: 184 };
  const full = { x: 64, y: 704, w: 256, h: 112 }, short = { x: 64, y: 772, w: 256, h: 44 };
  it('has no room between a page\'s card and its button, where the short form has', () => {
    expect(footClear([full], footAt([full], [card, button], screen), [card, button])).toBe(false);
    expect(footClear([short], footAt([short], [card, button], screen), [card, button])).toBe(true);
  });
  it('has none at all once the page fills that gap too: it waits until the work is set back', () => {
    const more = { x: 12, y: 698, w: 366, h: 64 };
    expect(footClear([short], footAt([short], [card, more, button], screen), [card, more, button])).toBe(false);
    expect(readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8')).toMatch(/place\.setAttribute\('data-short', ''\); if \(!fits\(\)\) place\.setAttribute\('data-short', 'none'\);/);
    expect(readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8')).toMatch(/\.app\[data-focus\]:not\(\[data-back\]\) \.place\[data-short='none'\]:not\(:has\(:focus-visible\)\) \{ opacity: 0; pointer-events: none; \}/);
  });
  it('is told where the page\'s words are often enough while it is up: no more than 600 ms apart, from .9 s to 4.5 s', () => {
    const at = /\[([\d, ]+)\]\.forEach\(function\(ms\) \{ setTimeout\(function\(\) \{ if \(Date\.now\(\) - wordsAt > 250\) words\(\); \}, ms\); \}\)/.exec(readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8'))![1]!.split(',').map(Number).filter((ms) => ms >= 900 && ms <= 4500);
    expect([at[0], at.at(-1)]).toEqual([900, 4500]);
    expect(Math.max(...at.slice(1).map((ms, i) => ms - at[i]!))).toBeLessThanOrEqual(600);
  });
  it('is left out there until the work is set back', () => {
    expect(readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8')).toMatch(/place\.removeAttribute\('data-short'\); if \(!fits\(\)\) \{ place\.setAttribute\('data-short', ''\);/);
    expect(readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8')).toMatch(/\.app\[data-focus\]:not\(\[data-back\]\) \.place\[data-short\] \.place-say \{ display: none; \}/);
  });
});

describe('the line is over the work only where the page leaves the foot to it (owner 12-26: it lay on the page\'s own buttons)', () => {
  // ✕ with the line beside it, and ⋯, on a phone of 402 by 874.
  const row = { x: 14, y: 806, w: 280, h: 48 }, more = { x: 344, y: 808, w: 44, h: 44 }, at = [row, more];
  const button = (x: number, y: number) => ({ x, y, w: 88, h: 42 });
  it('a page with nothing there, or a last line it can sit down under, has room', () => {
    expect(footFree(at, [{ x: 24, y: 600, w: 340, h: 120 }], 874)).toBe(true);
    expect(footFree(at, [{ x: 24, y: 784, w: 340, h: 18 }], 874)).toBe(true);
  });
  it('one with two rows of its own buttons there has none, though there were a free place higher up', () => {
    expect(footFree(at, [button(73, 763), button(170, 763), button(268, 763)], 874)).toBe(true);
    expect(footFree(at, [button(73, 763), button(268, 763), button(73, 812), button(170, 812), button(268, 812)], 874)).toBe(false);
  });
  it('then it waits behind the ⋯, which tells of it, and is there with the work set back', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8'), app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8'), pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(css).toMatch(/\.app\[data-focus\]:not\(\[data-back\], \[data-room\]\) :is\(\.focus-ask, \.focus-say\) \{ opacity: 0; visibility: hidden; pointer-events: none; \}/);
    expect(app).toMatch(/data-room=\{focus && page && !game && roomy === page\.id \? '' : undefined\}/);
    expect(app).toMatch(/data-news=\{\(turn && dotOf\(turn, lineSeen, sawThing\)\) \|\| \(spoken && !withHermes && ais\?\.some\(\(a\) => a\.noticed\)\) \? '' : undefined\}/);
    // Found so once, it stays so for that work on that screen: what comes and goes on the page does not make the line come and go.
    expect(pages).toMatch(/if \(gameRef\.current \|\| !footFree\(stand\(true\), words, tall\)\) footFull\.current = its;/);
  });
});
