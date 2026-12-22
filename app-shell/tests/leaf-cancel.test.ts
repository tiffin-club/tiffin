import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * #570: a paper leaf stopped half folded when the release never came (the system took the finger: a selection, a callout),
 * the page's words got iOS's selection handles, and three pages were loaded at once. What holds each, in the source; the
 * real browser walk is tests/single-mount.e2e.mjs.
 */
const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');

describe('the bridge lets a drag go on every way a finger is taken away', () => {
  it('touch or pointer cancelled, the window blurred, the page hidden or left: one release, marked cancel', () => {
    expect(bridge).toMatch(/addEventListener\("touchcancel", cancel/);
    expect(bridge).toMatch(/addEventListener\("pointercancel", function\(e\) \{\s*if \(e\.pointerType === "touch" && !inside\(\)\) cancel\(\);/);
    expect(bridge).toMatch(/addEventListener\("blur", cancel\)/);
    expect(bridge).toMatch(/addEventListener\("pagehide", cancel\)/);
    expect(bridge).toMatch(/if \(document\.hidden\) cancel\(\);/);
    // Once: cancel forgets the axis before it speaks, so a second way out finds nothing to let go.
    expect(bridge).toMatch(/function cancel\(\) \{\s*var a = axis;\s*sy = null;\s*axis = null;/);
    expect(bridge).toMatch(/release", dy: 0, v: 0, cancel: true/);
  });
  it('says it still holds every 100 ms while the drag is the app\'s', () => {
    expect(bridge).toMatch(/setInterval\(function\(\) \{ say\(\{ tiffin: "holding" \}\); \}, 100\)/);
    expect(bridge).toMatch(/if \(axis === "x" \|\| axis === "y"\) lock\(\);/);
  });
});

describe('the app puts back a drag it lost', () => {
  it('a cancelled release goes back where it began, however far or fast', () => {
    expect(pages).toMatch(/let m: Said = said\.cancel \? \{ \.\.\.said, v: 0,/);
  });
  it('a drag it stops hearing from for 450 ms is put back as cancelled', () => {
    expect(pages).toMatch(/export const LOST_MS = 450;/);
    expect(pages).toMatch(/gestureRef\.current\(\{ tiffin: 'release', \[along\.current\]: 0, v: 0, cancel: true \}\); \}, LOST_MS\)/);
    expect(pages).toMatch(/if \(m\.tiffin === 'holding'\) \{ if \(lost\.current && keepsHolding\(performance\.now\(\), movedAt\.current\)\) watch\(\); return; \}/);
  });
  it('a settling leaf reaches where it goes on time, frames or not', () => {
    expect(pages).toMatch(/if \(settling\.current\.get\(id\) === a\) \{ settling\.current\.delete\(id\);.*a\.ms \+ 250\);/);
  });
  it('the leaves are let go on a new list of pages, not on the same list handed again', () => {
    expect(pages).toMatch(/useEffect\(\(\) => \{ settling\.current\.clear\(\); setLeaf\(\{\}\); \}, \[ids\]\);/);
  });
});

describe('the page\'s words on the stage', () => {
  it('are not selected or called out, on the stage or in focus, fields aside', () => {
    expect(bridge).toMatch(/\}:not\(input\):not\(textarea\):not\(\[contenteditable\]\)/);
    expect(bridge).toMatch(/-webkit-touch-callout:none!important/);
    expect(bridge).toMatch(/\["selectstart", "contextmenu"\]\.forEach[\s\S]{0,120}if \(!editable\(e\.target\)\) e\.preventDefault\(\);/);
    expect(bridge).toMatch(/function staged\(\) \{\s*var on = !inside\(\);/);
  });
});
