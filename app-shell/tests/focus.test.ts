import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';
import { GUIDE } from '../src/hermes/gateway.js';
import { MAKE } from '../src/make/maker.js';
import { PLAY } from '../src/make/safe.js';
import { PLAYBOOK } from '../src/page/make.js';
import { boxOf } from '../web/src/safe.js';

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
    expect(pages).toMatch(/useLayoutEffect\(reboxed, \[focus, size\.w, size\.h, at, pages\.length\]\)/);
    expect(pages).toMatch(/tell\(\{ tiffin: 'inside', on: focus \}\)/);
  });
});

describe('one key, one result in focus (docs/INTERACTION_SPEC.md §1)', () => {
  it('the app\'s own keys (Mine folds a page on Escape) wait while the page is in focus: Escape only leads out', () => {
    // An Escape the page hands up is dispatched on the window, where Chromium runs the listeners in the order they were added:
    // the app's key listener ran before focus's own and folded the page into its gallery as focus ended.
    const app = read('../web/src/App.tsx');
    expect(app).toMatch(/const on = \(e: KeyboardEvent\): void => \{\n\s*\/\/[^\n]*\n\s*if \(focusNow\.current\) return;/);
  });
});

describe('the app lets go of the page in focus', () => {
  const pages = read('../web/src/Pages.tsx');
  it('turns nothing on a drag, a release or a tap, and no page on a key, and plays no next one', () => {
    expect(pages).toMatch(/const gesture = \(said: Said\): void => \{\n    if \(focusRef\.current\) return;/);
    // A tap is the page's in and out of focus (owner 12-13): the app does nothing with it at all.
    expect(pages).toMatch(/focusRef\.current && \(m\.tiffin === 'drag' \|\| m\.tiffin === 'release'\)/);
    expect(pages).toMatch(/const s = focusRef\.current \|\| m\.across \? 0 : keyStep/);
    expect(pages).toMatch(/covered \|\| focusRef\.current \|\| !turnsPage\(e\)/);
    expect(pages).toMatch(/!coveredRef\.current && !focusRef\.current\) loadThen\(at \+ 1, \(\) => go\(at \+ 1\)\)/);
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
    expect(src).toMatch(/e\.data\.tiffin === "inside"\) focused = e\.data\.on === true/);
  });
  it('holds back the drag, the keys but Escape, the wheel, the tap and the story\'s hold while inside', () => {
    expect(src).toMatch(/if \(sy == null \|\| inside\(\)\) return;/);
    expect(src).toMatch(/if \(inside\(\) && k !== "Escape"\) return;/);
    expect(src).toMatch(/e\.defaultPrevented \|\| inside\(\) \|\| e\.ctrlKey/);
    expect(src).toMatch(/!\(s\.d > 0\) \|\| inside\(\)|!\(T\.d > 0\) \|\| inside\(\)/);
    expect(src).toMatch(/if \(wide \|\| window\.tiffinKit \|\| inside\(\)\) return false;/);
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
  it('the rail has the button, and it shows where a page says it is played with the hands, never entering for the person', () => {
    const rail = read('../web/src/Rail.tsx');
    expect(rail).toMatch(/aria-label="Focus" onClick=\{onFocus\}/);
    expect(rail).toMatch(/data-play=\{play \? '' : undefined\}/);
    expect(app).toMatch(/onFocus=\{\(\) => setFocus\(true\)\} play=\{plays\.has\(pg\.id\)\}/);
    expect(app).not.toMatch(/onPlay=\{[^}]*setFocus\(true\)/);
  });
  it('one button back, Escape and the system\'s back lead out, and so does anything laid over the page or another page', () => {
    expect(app).toMatch(/aria-label="Exit focus"/);
    expect(app).toMatch(/addEventListener\('keydown', esc, true\)/);
    expect(app).toMatch(/backCloses\(\(\) => setFocus\(false\)\)/);
    expect(app).toMatch(/useEffect\(\(\) => \{ setFocus\(false\); \}, \[page\?\.id, tab\]\)/);
    expect(app).toMatch(/curtain !== 'closed' \|\| more \|\| said \|\| profile\) setFocus\(false\)/);
  });
  it('puts the header, rail, name and tiffins away, so nothing of them can be touched, and brings the button', () => {
    expect(css).toMatch(/\.app\[data-focus\] :is\(\.header, \.rail, \.info, \.tiffins\) \{ opacity: 0; visibility: hidden; pointer-events: none;/);
    expect(css).toMatch(/\.focus-exit\[data-on\] \{ opacity: 1; visibility: visible; pointer-events: auto;/);
  });
});

describe('every call that makes a page says how to declare one played with the hands', () => {
  it('is in the in-app playbook, the keeper\'s maker and Hermes\'s guide, once each, and in the make-page skill', () => {
    expect(PLAY).toContain('<meta name="tiffin-mode" content="play">');
    for (const text of [PLAYBOOK, MAKE, GUIDE]) expect(text.split(PLAY).length - 1).toBe(1);
    expect(read('../../plugins/tiffin/skills/make-page/SKILL.md')).toContain('<meta name="tiffin-mode" content="play">');
  });
});
