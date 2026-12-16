import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-13 (#13): a finger on a page belongs to the page. A touch held the story for 3.5 s, the app took drags the page
 * did not mark as its own, and only Focus set the page free. Now nothing stops for a touch, a page that listens for a
 * moving finger keeps the drag without Focus, and the app turns a page (up and down, over) only by a sweep the page did not
 * use, or by its own buttons: a tap on the page is the page's.
 */
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
const owns = bridge.slice(bridge.indexOf('function owns('), bridge.indexOf('// A scroller that moved'));

describe('a touch does not stop the page', () => {
  it('holds the story on no pointer or touch: only the app\'s pause holds it', () => {
    expect(bridge).not.toMatch(/addEventListener\("pointerdown", hold/);
    expect(bridge).not.toMatch(/function letgo/);
    expect(bridge).toMatch(/if \(L\.paused\) hold\(\);/);
  });
  it('is the bridge the worker serves', async () => {
    const { bridgeModule } = await import('../scripts/build-bridge.mjs');
    expect(bridgeModule()).toBe(readFileSync(new URL('../src/play/bridge.gen.ts', import.meta.url), 'utf8'));
  });
});

describe('a drag on what the page moves with the finger is the page\'s', () => {
  it('counts an element that listens for a moving finger, or a canvas or svg it listens to, as claimed', () => {
    expect(bridge).toMatch(/MOVES = \{ pointermove: 1, touchmove: 1, mousemove: 1 \}/);
    expect(owns).toMatch(/moving\.has\(e\)/);
    expect(owns).toMatch(/e\.onpointermove \|\| e\.ontouchmove \|\| e\.onmousemove/);
    expect(owns).toMatch(/\(heard\.has\(e\) \|\| moving\.has\(e\)\) && \/\^\(CANVAS\|svg\)\$\/\.test\(e\.tagName\)/);
    // Only these, and touch-action, are the strong claim a tap into Focus asks for (tests/turn-axis.test.ts).
    expect(owns).toMatch(/!strong && \(moving\.has\(e\)/);
  });
  it('keeps such a drag on the page where nothing in it would scroll, so no pan of the app cancels the stroke', () => {
    // Only the cross axis: the axis the pages turn along is the app's (State A, docs/INTERACTION_SPEC.md §1, tests/turn-axis.test.ts).
    expect(bridge).toMatch(/axis = claimed \? \(scrolls \|\| settling \? "no" : along \? turns : "keep"\)/);
    expect(bridge).toMatch(/if \(axis === "keep"\) \{\n\s*if \(e\.cancelable\) e\.preventDefault\(\);\n\s*return;/);
  });
  it('keeps the old marks: touch-action none, pan-x or pinch-zoom', () => {
    expect(owns).toMatch(/a === "none" \|\| a\.indexOf\("pan-x"\) === 0 \|\| a === "pinch-zoom"/);
  });
  it('never counts a listener on the window or the document: the person keeps the sweep between pages', () => {
    expect(owns).toMatch(/e === document\.documentElement \|\| e === document\.body/);
  });
});

describe('the app turns a page only by a sweep or a button', () => {
  it('does nothing on a tap: no turn over, no pause', () => {
    expect(pages).not.toMatch(/m\.tiffin === 'tap' && timed\.current/);
    expect(pages).not.toMatch(/paused\.current = !paused\.current/);
  });
});
