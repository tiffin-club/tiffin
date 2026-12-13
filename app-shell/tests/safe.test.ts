import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';
import { GUIDE } from '../src/hermes/gateway.js';
import { MAKE } from '../src/make/maker.js';
import { SAFE } from '../src/make/safe.js';
import { PLAYBOOK } from '../src/page/make.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { FOOT, HEAD, RAIL, WIDE_FROM, safeOf, safeQuery } from '../web/src/safe.js';

/*
 * The safe box: games and simulators put sliders, HUDs and steering under the rail. The app now tells each page
 * how much of every edge it lies over, as --tf-safe-top|right|bottom|left, and every call that makes a page is told to keep
 * its controls inside. Held in a real browser by tests/play.e2e.mjs (the variables arrive, first by address, then by message).
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the box the app tells a page', () => {
  // Owner 12-13: the page's words ran under the header, the rail and the foot. The stage is drawn in the box they leave, so nothing lies over the page.
  it('is nothing, out of focus: the stage is drawn inside the header, the rail and the foot, so none of them lies over the page', () => {
    expect(safeOf(64)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect([HEAD, RAIL, FOOT, WIDE_FROM]).toEqual([56, 72, 150, 720]);
  });
  // Owner 12-13 (phone, 390): leaving the rail its own column made the page too narrow. On a narrow screen the stage keeps the
  // whole width and only the rail floats over the page's right edge, which the page is told.
  it('on a narrow screen is the rail over the right edge, and nothing else', () => {
    expect(safeOf(64, null, true)).toEqual({ top: 0, right: RAIL, bottom: 0, left: 0 });
    expect(safeOf(64, { top: 59, right: 0, bottom: 34, left: 0 }, true)).toEqual({ top: 64, right: 0, bottom: 34, left: 0 });
  });
  it('is the box the stylesheet draws the stage in, out of focus, and the whole screen in focus', () => {
    const css = read('../web/src/styles.css');
    expect(css).toContain(`.app:not([data-focus]) .pages { top: calc(var(--safe-top) + ${HEAD}px); bottom: calc(var(--safe-bottom) + ${FOOT}px); }`);
    expect(css).toContain(`@media (min-width: ${WIDE_FROM}px) { .app:not([data-focus]) .pages { right: ${RAIL}px; } }`);
    expect(read('../web/src/Pages.tsx')).toMatch(/safeOf\(top, focus \? insets : null, innerWidth < WIDE_FROM\)/);
    expect(read('../web/src/stage.ts')).toContain('safe + HEAD');
    // Beside the panel the left rail's room is kept out of focus only: in focus the page has the whole width too.
    expect(css).toContain(".app:not([data-focus]) .face:has(> .tiffins) .pages { left: var(--rail-w); }");
    expect(css).not.toMatch(/\] \.face:has\(> \.tiffins\) \.pages/);
  });
  // Staging 30 (local 12-13): a page's name on two lines lifted the caption 16 px over the box's foot. One line keeps it inside FOOT.
  it('keeps the caption under the page to one line, so it stays inside the foot', () => {
    expect(read('../web/src/styles.css')).toContain('.info .title { font-size: 16px; line-height: 22px; font-weight: 500; max-width: 32ch; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }');
  });
  it('shows the page\'s own colour round the box, not black', () => {
    expect(read('../web/src/styles.css')).toMatch(/\.opened \{[^}]*background: var\(--tone, var\(--deep\)\)/);
    // The tab's own stage too (the weather on Mine's front): the room round its box was black (local 12-13).
    expect(read('../web/src/styles.css')).toContain('.face[data-on] { background: var(--tone, var(--deep)); }');
  });
  it('goes into the address as top,right,bottom,left', () => {
    expect(safeQuery({ top: 64, right: 72, bottom: 150, left: 0 })).toBe('64,72,150,0');
  });
  it('is told to each page as it loads, and again whenever it changes, never by a new address', () => {
    const pages = read('../web/src/Pages.tsx');
    expect(pages).toMatch(/tfsafe=\$\{told\}/);
    expect(pages).toMatch(/useState\(\(\) => safeQuery\(safeOf\(top, null, innerWidth < WIDE_FROM\)\)\)/);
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
  it('says the four variables with the app\'s usual room as their fallbacks', () => {
    for (const v of ['--tf-safe-top', '--tf-safe-right', '--tf-safe-bottom', '--tf-safe-left']) expect(SAFE).toContain(v);
    expect(SAFE).toContain('var(--tf-safe-right, 72px)');
    expect(SAFE).toContain('var(--tf-safe-bottom, 150px)');
    expect(SAFE).toContain('max(96px, var(--tf-top, 0px))');
    expect(SAFE).toMatch(/Every control the person touches/);
  });
  it('is in the in-app playbook, the keeper\'s maker and Hermes\'s guide, once each', () => {
    for (const text of [PLAYBOOK, MAKE, GUIDE]) expect(text.split(SAFE).length - 1).toBe(1);
  });
  it('is in the connector\'s make-page skill too', () => {
    expect(read('../../plugins/tiffin/skills/make-page/SKILL.md')).toMatch(/var\(--tf-safe-right, 72px\)[\s\S]*var\(--tf-safe-bottom, 150px\)/);
  });
});
