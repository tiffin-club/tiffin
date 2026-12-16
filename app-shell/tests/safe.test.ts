import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';
import { GUIDE } from '../src/hermes/gateway.js';
import { MAKE } from '../src/make/maker.js';
import { SAFE } from '../src/make/safe.js';
import { PLAYBOOK } from '../src/page/make.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { HEAD, WIDE_FROM, boxOf, safeQuery } from '../web/src/safe.js';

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
  it('keeps a corner mark (Focus\'s button back) clear on both edges it touches', () => {
    expect(boxOf([{ x: 334, y: 12, w: 44, h: 44, corner: true }], 390, 844, NONE)).toEqual({ top: 56, right: 56, bottom: 0, left: 0 });
  });
  it('is the whole screen\'s stage: the page is not drawn inside the marks any more, but under them', () => {
    const css = read('../web/src/styles.css');
    expect(css).not.toMatch(/\.app:not\(\[data-focus\]\) \.pages \{ top:/);
    expect(css).toContain(`@media (min-width: ${WIDE_FROM}px) { .app:not([data-focus]) .pages { right: 72px; } }`);
    expect(read('../web/src/stage.ts')).toContain('safe + HEAD');
    expect(HEAD).toBe(56);
    // Beside the panel the left rail's room is kept out of focus only: in focus the page has the whole width too.
    expect(css).toContain(".app:not([data-focus]) .face:has(> .tiffins) .pages { left: var(--rail-w); }");
    expect(css).not.toMatch(/\] \.face:has\(> \.tiffins\) \.pages/);
  });
  it('measures what the app draws in the mode it is in: all its marks, stepped back what stays, in focus the button back', () => {
    const pages = read('../web/src/Pages.tsx');
    expect(pages).toMatch(/if \(focusRef\.current\) add\(app\.querySelector\('\.focus-exit'\), true\);/);
    expect(pages).toMatch(/else if \(calmRef\.current\) \{ add\(face\.querySelector\('\.info'\)\); add\(face\.querySelector\('\.rail \[aria-label="Focus"\]'\)\); \}/);
    expect(pages).toMatch(/return boxOf\(marks, at\.width, at\.height, insets\);/);
  });
  // Staging 30 (local 12-13): a page's name on two lines lifted the caption over the box's foot. One line keeps it inside.
  it('keeps the caption under the page to one line, so it stays inside the foot', () => {
    expect(read('../web/src/styles.css')).toMatch(/\.info \.title \{[^}]*white-space: nowrap|\.info \.line \{[^}]*white-space: nowrap/);
    expect(read('../web/src/styles.css')).toMatch(/^\.info \{[^}]*height: 44px;/m);
  });
  it('shows the page\'s own colour round the box, not black', () => {
    expect(read('../web/src/styles.css')).toMatch(/\.opened \{[^}]*background: var\(--tone, var\(--deep\)\)/);
    // The tab's own stage too (the weather on Mine's front): the room round its box was black (local 12-13).
    expect(read('../web/src/styles.css')).toContain('.face[data-on] { background: var(--tone, var(--deep)); }');
  });
  it('goes into the address as top,right,bottom,left', () => {
    expect(safeQuery({ top: 64, right: 72, bottom: 150, left: 0 })).toBe('64,72,150,0');
  });
  it('is told to each page as it loads, in the mode it lands in, and again whenever it changes, never by a new address', () => {
    const pages = read('../web/src/Pages.tsx');
    expect(pages).toMatch(/srcs\.current\[p\.id\] \?\?= `\/play\/\$\{p\.id\}\?tfsafe=\$\{now\}/);
    // No frame is made before the box is measured: the first frame never starts from 0,0,0,0 on a page laid over.
    expect(pages).toMatch(/\{safe && pages\.map\(/);
    expect(pages).toMatch(/tellSafe\(e\.currentTarget\.contentWindow\)/);
    expect(pages).toMatch(/useEffect\(\(\) => \{ for \(const f of Object\.values\(frames\.current\)\) tellSafe\(f\?\.contentWindow\); \}, \[now\]\)/);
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

describe('every call that makes a page is told to keep its controls in the box', () => {
  it('says the four variables, each falling back to 0: in the app nothing lies over the page but in focus', () => {
    for (const v of ['--tf-safe-top', '--tf-safe-right', '--tf-safe-bottom', '--tf-safe-left']) expect(SAFE).toContain(`var(${v}, 0px)`);
    expect(SAFE).not.toMatch(/72px|150px|96px/);
    expect(SAFE).toMatch(/Every control the person touches/);
  });
  it('is in the in-app playbook, the keeper\'s maker and Hermes\'s guide, once each', () => {
    for (const text of [PLAYBOOK, MAKE, GUIDE]) expect(text.split(SAFE).length - 1).toBe(1);
  });
  it('is in the connector\'s make-page skill too', () => {
    expect(read('../../plugins/tiffin/skills/make-page/SKILL.md')).toMatch(/var\(--tf-safe-top, 0px\)[\s\S]*var\(--tf-safe-bottom, 0px\)/);
  });
});
