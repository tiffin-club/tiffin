import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';
import { GUIDE } from '../src/hermes/gateway.js';
import { MAKE } from '../src/make/maker.js';
import { PLAY } from '../src/make/safe.js';
import { PLAYBOOK } from '../src/page/make.js';
import { boxOf } from '../web/src/safe.js';
import { FRAME } from '../src/connector/frame.js';

/*
 * Focus: a game or a 3D simulator is steered with the hands, and the rail, the header and the app's own swipes
 * took the controls and the drags. A page played so takes the whole screen: header, rail, name and tiffins gone, every drag, key
 * and tap its own, one button back. Held in a real browser by tests/play.e2e.mjs (a drag in focus turns nothing and nothing
 * covers the page; out of it the same drag turns the page).
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('what a page in focus is told', () => {
  it('keeps clear of the device\'s own edges and the one button back, not of the rail or the foot', () => {
    expect(boxOf([{ x: 334, y: 59 + 4, w: 44, h: 44, corner: true }], 390, 844, { top: 59, right: 0, bottom: 34, left: 0 })).toEqual({ top: 107, right: 56, bottom: 34, left: 0 });
  });
  it('is told by message, the address never changing', () => {
    const pages = read('../web/src/Pages.tsx');
    expect(pages).toMatch(/useLayoutEffect\(reboxed, \[focus, size\.w, size\.h, at, pages\.length, game\]\)/);
    expect(pages).toMatch(/tell\(\{ tiffin: 'inside', on: focus, game \}\)/);
  });
});

describe('the app lets go of the page in focus', () => {
  const pages = read('../web/src/Pages.tsx');
  it('turns nothing on the page\'s drag, release or tap, and no page on a key, and plays no next one', () => {
    // Only the app's own edges turn in Focus, to the next work (focus-cube.test.ts).
    expect(pages).toMatch(/const gesture = \(said: Said, edge = false\): void => \{\n    if \(focusRef\.current && !edge\) return;/);
    // A tap is the page's in and out of focus (owner 12-13): the app does nothing with it at all.
    expect(pages).toMatch(/focusRef\.current && \(m\.tiffin === 'drag' \|\| m\.tiffin === 'release'\)/);
    expect(pages).toMatch(/const s = focusRef\.current \|\| m\.across \? 0 : keyStep/);
    expect(pages).toMatch(/covered \|\| focusRef\.current \|\| !turnsPage\(e\)/);
    expect(pages).not.toMatch(/autoNext|NEXT_AFTER/);
  });
  it('still hands up the page\'s Escape, which leads out', () => {
    expect(pages).toMatch(/else dispatchEvent\(new KeyboardEvent\('keydown', \{ key: m\.key, ctrlKey: m\.across === true \}\)\)/);
  });
});

describe('the bridge lets the page keep everything in focus', () => {
  const src = read('../src/play/bridge.client.js');
  it('asks one question, `inside`, for the page\'s own flag and the app\'s, and never overwrites the page\'s', () => {
    expect(src.split('\n').filter((l) => !l.trim().startsWith('//') && l.includes('window.tiffinInside'))).toHaveLength(1);
    expect(src).toMatch(/return focused \|\| !!window\.tiffinInside/);
    expect(src).toMatch(/if \(e\.source !== parent \|\| !e\.data \|\| e\.data\.tiffin !== "inside"\) return;\n\s*var was = focused;\n\s*focused = e\.data\.on === true;/);
  });
  it('holds back the drag, the keys but Escape, the wheel, the tap and the story\'s hold while inside', () => {
    // The drag says nothing to the app inside; it only keeps the finger on what the page claims (focus-stroke.test.ts).
    expect(src).toMatch(/if \(inside\(\)\) \{\n[^}]*e\.preventDefault\(\);\n\s*return;\n\s*\}/);
    expect(src).toMatch(/if \(inside\(\) && k !== "Escape"\) return;/);
    expect(src).toMatch(/e\.defaultPrevented \|\| inside\(\) \|\| e\.ctrlKey/);
    expect(src).toMatch(/!\(s\.d > 0\) \|\| inside\(\)|!\(T\.d > 0\) \|\| inside\(\)/);
    // Out of Focus no press of the page reaches it; a tap asks the app in (State A is looked at, owner 12-19).
    expect(src).toMatch(/return focused \? !move && performance\.now\(\) - since < SECOND : !inside\(\);/);
    expect(src).toMatch(/if \(k === "click" && !focused && !e\.button && Math\.abs\(e\.clientX - px\) <= 10 && Math\.abs\(e\.clientY - py\) <= 10\) say\(\{ tiffin: "enter" \}\);/);
  });
  it('says a page declared as played with the hands, and only that', () => {
    expect(src).toMatch(/meta\[name="tiffin-mode"\]/);
    expect(src).toMatch(/getAttribute\("content"\) === "play"\) say\(\{ tiffin: "play" \}\)/);
  });
  it('is the bridge the worker serves', () => {
    expect(bridgeModule()).toBe(read('../src/play/bridge.gen.ts'));
  });
});

describe('the way in and the way out', () => {
  const app = read('../web/src/App.tsx'), css = read('../web/src/styles.css');
  it('a slow press on the work in the reel is the way in, and a tap in the grid only opens the reel: the page comes on stage in Focus, never entering for the person', () => {
    expect(app).toMatch(/onOpen: \(id, torn\) => setFocused\(\{ line: 'lounge', id, torn \}\)/);
    expect(readFileSync(new URL('../web/src/Strip.tsx', import.meta.url), 'utf8')).toMatch(/onClick=\{\(e\) => open\(m\.key, e\.currentTarget\.parentElement!\)\}/);
    // That a page is a game leads nobody in: it only puts a grip at the game's top edge in Focus (12-23).
    expect(app).toMatch(/onPlay=\{\(id\) => setGames\(/);
    expect(app.match(/onPlay=/g)).toHaveLength(1);
  });
  it('one button back, Escape and the system\'s back lead out, and so does the curtain or the profile laid over it; the reel under it is left the same three ways, one step later', () => {
    expect(app).toMatch(/aria-label="Back" data-on=\{focus \|\| reeling \? '' : undefined\} tabIndex=\{focus \|\| reeling \? 0 : -1\} aria-hidden=\{!focus && !reeling\} onClick=\{\(\) => \(focus \? setFocused\(null\) : setReel\(null\)\)\}/);
    expect(app).toMatch(/addEventListener\('keydown', esc, true\)/);
    expect(app).toMatch(/backCloses\(\(\) => setFocused\(null\)\)/);
    expect(app).toMatch(/if \(reeling\) return backCloses\(\(\) => setReel\(null\)\)/);
    expect(app).toMatch(/if \(!reeling \|\| focus \|\| profile \|\| railUp \|\| sheet\.current\) return false; setReel\(null\); return true;/);
    expect(app).toMatch(/if \(\(curtain !== 'closed' && !over\) \|\| profile\) setFocused\(null\);/);
  });
  it('puts the header away, so nothing of it can be touched, and brings ✕ and the rail', () => {
    expect(css).toMatch(/\.app:is\(\[data-focus\], \[data-reel\]\) \.header \{ opacity: 0; visibility: hidden; pointer-events: none;/);
    expect(css).toMatch(/\.held\[data-on\], \.focus-hand \{ opacity: 1; visibility: visible; pointer-events: auto;/);
    expect(app).toMatch(/\{focus && page && !closed && <Rail page=\{page\}/);
  });
});

describe('every call that makes a page says how to declare one played with the hands', () => {
  it('is in the in-app playbook, the keeper\'s maker and Hermes\'s guide, once each, and in find_capabilities\' frame', () => {
    expect(PLAY).toContain('<meta name="tiffin-mode" content="play">');
    for (const text of [PLAYBOOK, MAKE, GUIDE]) expect(text.split(PLAY).length - 1).toBe(1);
    expect(FRAME.in_the_page.played).toBe(PLAY);
  });
});
