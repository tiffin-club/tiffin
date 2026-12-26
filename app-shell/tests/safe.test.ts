import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';
import { GUIDE } from '../src/hermes/gateway.js';
import { MAKE } from '../src/make/maker.js';
import { PLAYBOOK } from '../src/page/make.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { HEAD, boxOf, pauseAt, safeQuery } from '../web/src/safe.js';

/*
 * The safe box: games and simulators put sliders, HUDs and steering under the rail. The app now tells each page
 * how much of every edge it lies over, as --tf-safe-top|right|bottom|left, and every call that makes a page is told to keep
 * its controls inside. Held in a real browser by tests/play.e2e.mjs (the variables arrive, first by address, then by message).
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };

describe('the box the app tells a page', () => {
  // Spec 12-16 ④: the page runs under the whole screen and the app's marks float over it; the box is what they cover, measured.
  it('is the device\'s own insets when nothing is drawn over the page', () => {
    expect(boxOf([], 390, 844, NONE)).toEqual(NONE);
    expect(boxOf([], 390, 844, { top: 59, right: 0, bottom: 34, left: 0 })).toEqual({ top: 59, right: 0, bottom: 34, left: 0 });
  });
  it('grows each edge by the marks that lie nearest it: the header the top, the rail the right, the foot and tiffins the bottom', () => {
    const header = { x: 12, y: 4, w: 366, h: 44 }, rail = { x: 330, y: 552, w: 48, h: 192 }, foot = { x: 4, y: 748, w: 298, h: 44 }, tiffins = { x: 12, y: 800, w: 366, h: 44 };
    expect(boxOf([header, rail, foot, tiffins], 390, 844, NONE)).toEqual({ top: 48, right: 60, bottom: 96, left: 0 });
    // Never less than the device's own: the home bar under the tiffins.
    expect(boxOf([tiffins], 390, 844, { top: 59, right: 0, bottom: 34, left: 0 })).toEqual({ top: 59, right: 0, bottom: 44, left: 0 });
  });
  it('pushes in only the edge a mark names: Focus\'s ✕ at the foot on the left keeps the page\'s width', () => {
    expect(boxOf([{ x: 12, y: 844 - 34 - 20 - 44, w: 44, h: 44, edge: 'bottom' }], 390, 844, { top: 59, right: 0, bottom: 34, left: 0 })).toEqual({ top: 59, right: 0, bottom: 98, left: 0 });
  });
  it('keeps a corner mark clear on both edges it touches', () => {
    expect(boxOf([{ x: 334, y: 12, w: 44, h: 44, corner: true }], 390, 844, NONE)).toEqual({ top: 56, right: 56, bottom: 0, left: 0 });
  });
  // Owner 12-25: a game in Focus kept an empty strip at its right for a rail that was away. The rail comes over the page and goes, so it takes no width.
  it('measures what the app draws in the mode it is in: all its marks, in focus the button back alone, never the rail', () => {
    const pages = read('../web/src/Pages.tsx');
    expect(pages).toMatch(/if \(focusRef\.current\) add\(app\.querySelector\('\.focus-exit'\), 'bottom', FOOT_AIR\);\n/);
    expect(pages).not.toMatch(/calmRef/);
    expect(pages).toMatch(/return boxOf\(marks, at\.width, at\.height, focusRef\.current \? insets : \{ \.\.\.insets, top: 0 \}\);/);
  });
  // Staging 30 (local 12-13): a page's name on two lines lifted the caption over the box's foot. One line keeps it inside.
  it('shows the page\'s own colour round the box, not black', () => {
    // Focus's stage (the strip, owner 2026-12-19): the room round its box was black (local 12-13).
    expect(read('../web/src/styles.css')).toMatch(/\.player-stage \{[^}]*background: var\(--tone, var\(--deep\)\)/);
  });
  it('goes into the address as top,right,bottom,left', () => {
    expect(safeQuery({ top: 64, right: 72, bottom: 150, left: 0 })).toBe('64,72,150,0');
  });
  it('is told to each page as it loads, in the mode it lands in, and again whenever it changes, never by a new address', () => {
    const pages = read('../web/src/Pages.tsx');
    // The address a frame was loaded with stays its own for as long as that frame stands; loaded anew, it takes the page as it is now.
    expect(pages).toMatch(/\(frames\.current\[p\.id\] && srcs\.current\[p\.id\]\) \|\| \(srcs\.current\[p\.id\] = withAt\(playSrc\(p\.id, p\.key, now, versionOf\(p\)\)/);
    // No frame is made before the box is measured: the first frame never starts from 0,0,0,0 on a page laid over.
    expect(pages).toMatch(/\{safe && pages\.map\(/);
    expect(pages).toMatch(/tellSafe\(e\.currentTarget\.contentWindow\)/);
    expect(pages).toMatch(/useEffect\(\(\) => \{ for \(const f of Object\.values\(frames\.current\)\) tellSafe\(f\?\.contentWindow\); \}, \[now\]\)/);
  });
});

// The page has the whole width in Focus (owner 12-25), so its own words may stand in the corner the pause button keeps.
describe('the pause button stands clear of the page\'s words', () => {
  const pause = { x: 332, y: 12, w: 44, h: 44 };
  it('keeps its corner while nothing is there', () => {
    expect(pauseAt(pause, [{ x: 20, y: 18, w: 120, h: 14 }])).toEqual({ down: 0, over: false });
  });
  it('sits under a score in that corner, with room between, and past what follows it', () => {
    expect(pauseAt(pause, [{ x: 300, y: 18, w: 70, h: 14 }])).toEqual({ down: 28, over: false });
    expect(pauseAt(pause, [{ x: 300, y: 18, w: 70, h: 14 }, { x: 300, y: 50, w: 70, h: 20 }])).toEqual({ down: 66, over: false });
  });
  it('waits for the tap that calls it where the page is words all the way down', () => {
    expect(pauseAt(pause, Array.from({ length: 20 }, (_, i) => ({ x: 20, y: 10 + i * 20, w: 350, h: 18 })))).toEqual({ down: 0, over: true });
  });
});

describe('the bridge sets it', () => {
  const src = read('../src/play/bridge.client.js');
  it('reads the address and the message, and keeps --tf-top for the pages made before the box', () => {
    expect(src).toMatch(/get\("tfsafe"\)/);
    expect(src).toMatch(/e\.data\.tiffin === "safe"/);
    expect(src).toMatch(/"--tf-safe-" \+ k\[i\]/);
    expect(src).toMatch(/setProperty\("--tf-top"/);
  });
  it('takes only four numbers from 0 to 400, so a page cannot be handed anything else', () => {
    expect(src).toMatch(/typeof v !== "number" \|\| !isFinite\(v\) \|\| v < 0 \|\| v > 400/);
  });
  it('is the bridge the worker serves', () => {
    expect(bridgeModule()).toBe(read('../src/play/bridge.gen.ts'));
    expect(BRIDGE_CLIENT).toContain('--tf-safe-');
  });
});

// Owner 12-19: no call that makes a page is told to keep out of the app's marks; the page is a card below the header out of
// Focus, and has the whole screen in it (docs/INTERACTION_SPEC.md §1, §4).
describe('no call that makes a page is told to keep its words or controls in a box', () => {
  it('not the in-app playbook, the keeper\'s maker, Hermes\'s guide, nor the connector\'s make-page skill', () => {
    for (const text of [PLAYBOOK, MAKE, GUIDE, read('../../plugins/tiffin/skills/make-page/SKILL.md')]) {
      expect(text).not.toMatch(/--tf-safe-|safe box|--tf-top/);
      expect(text).not.toMatch(/header, rail and foot leave|floats? over the page/);
    }
  });
});
