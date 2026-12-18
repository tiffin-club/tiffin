import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cubeAngle, cubeMs, faceAngle, framesOn, leanAngle, slotOf } from '../web/src/cube.js';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
const line = (re: RegExp): string => css.split('\n').find((l) => re.test(l)) ?? '';

// Owner 12-10: Lounge and Mine are two faces of a cube; a tap on the tab turns it a quarter.
describe('the tabs are a cube', () => {
  it('Mine is on the front, the Lounge a quarter turn to its right, and the cube turns the other way to show it', () => {
    expect(faceAngle('mine')).toBe(0);
    expect(faceAngle('lounge')).toBe(90);
    expect(cubeAngle('mine')).toBe(0);
    expect(cubeAngle('lounge')).toBe(-90);
    expect(slotOf('like')).toBe('mine');
    expect(slotOf('favorite')).toBe('mine');
  });
  it('the cube is pushed back half its width under a 1200px perspective, and turns in 450ms on the app\'s ease', () => {
    expect(line(/^\.stage \{/)).toMatch(/perspective: 1200px/);
    expect(line(/^\.cube \{/)).toMatch(/transform-style: preserve-3d/);
    expect(line(/^\.cube \{/)).toMatch(/transition: transform 450ms var\(--ease\)/);
    expect(readFileSync(new URL('../web/src/cube.ts', import.meta.url), 'utf8')).toContain('translateZ(-50cqw) rotateY(');
  });
  it('the face turned away takes no touch, hides once turned, and holds its pages', () => {
    expect(line(/^\.face \{/)).toMatch(/pointer-events: none/);
    expect(line(/^\.face\[data-on\] \{/)).toMatch(/pointer-events: auto/);
    expect(app).toMatch(/inert=\{!on\}/);
    expect(app).toMatch(/covered=\{!on \|\|/);
  });
  // Held means held: the face turned away is told to hold before its page has loaded, so the page is told again when it
  // comes in. Else it plays behind the cube (measured 12-10: 283 'time' in 5 s from the hidden weather page, 285 from the front's).
  it('a page that comes in on the face turned away is held from its first frame, and is not the page told as shown', () => {
    expect(pages).toMatch(/if \(p\.id !== current\?\.id \|\| coveredRef\.current\) e\.currentTarget\.contentWindow\?\.postMessage\(\{ tiffin: 'pause', on: true \}, '\*'\)/);
    expect(pages).toMatch(/tabIndex=\{i === at && !covered \? 0 : -1\} aria-hidden=\{i !== at \|\| covered\}/);
  });
  // `load` comes after a page's pictures: on staging a store's page had played 2.9 s of its 16 behind the cube before it
  // was held (12-10). A page that tells its time while it should hold has not heard the hold, and is told again.
  it('a page that should hold is held when it begins to tell its time, not when its pictures are in', () => {
    expect(pages).toMatch(/if \(m\.tiffin === 'time' && \(e\.source !== win\(\) \|\| coveredRef\.current\) && moved\(e\.source, m\.t\)\) \(e\.source as Window\)\.postMessage\(\{ tiffin: 'pause', on: true \}, '\*'\)/);
  });
  it('the header stays outside the cube, and nothing turns under reduced motion', () => {
    const scene = app.slice(app.indexOf('<div className="stage">'));
    expect(scene.indexOf('</div></div>')).toBeLessThan(scene.indexOf('<Header '));
    expect(css).toMatch(/prefers-reduced-motion[\s\S]*\.cube, \.face \{ transition: none; \}/);
  });
});

/*
 * The cube follows the finger and lets go at the hand's speed ("mine to lounge, vice versa", "넘길때 넘기는 속도
 * 반영해줘"). A sweep along the screen that ends on the other tab turns the cube as far as it is dragged; letting go carries it
 * the rest of the way, or back, as fast as the hand let go.
 */
describe('the cube under a finger', () => {
  it('turns toward the other face as far as the sweep has gone, either way', () => {
    expect(leanAngle('mine', 1, 0)).toBe(0);
    expect(leanAngle('mine', 1, .5)).toBe(-45);
    expect(leanAngle('mine', 1, 1)).toBe(-90);
    expect(leanAngle('lounge', -1, .5)).toBe(-45);
    expect(leanAngle('lounge', -1, 1)).toBe(0);
  });
  it('never turns past a quarter, or back past where it stood', () => {
    expect(leanAngle('mine', 1, 3)).toBe(-90);
    expect(leanAngle('lounge', -1, -2)).toBe(-90);
  });
  it('takes its own 450 ms for a tap, and as long as the way left for a slow hand', () => {
    expect(cubeMs(1, undefined, 390)).toBe(450);
    expect(cubeMs(.5, 0, 390)).toBe(240);
    expect(cubeMs(.1, undefined, 390)).toBe(240);
  });
  it('goes on at the flick\'s speed, not under 160 ms nor over the slow pace', () => {
    const fast = cubeMs(.6, -2, 390), quick = cubeMs(.6, -1.2, 390);
    expect(fast).toBe(160); expect(quick).toBeCloseTo((.6 * 390) / 1.2, -1);
    expect(quick).toBeLessThan(cubeMs(.6, 0, 390));
    expect(cubeMs(.6, -.31, 390)).toBeLessThanOrEqual(cubeMs(.6, 0, 390));
  });
  it('is drawn without a transition while a finger has it, and with its own time after', () => {
    expect(app).toMatch(/transition: lean \|\| !turning \? 'none' : `transform \$\{cubeTime\}ms var\(--ease\)`/);
  });
  it('lets a sweep that falls short settle back over only the way it had gone', () => {
    expect(app).toMatch(/if \(p === null\) \{ setCubeTime\(cubeMs\(leanP\.current, undefined, innerWidth\)\);/);
  });
  it('hands each face\'s Pages one list while its view holds, so a leaf settling is not cut short by a render', () => {
    expect(app).toMatch(/const offPages = useMemo\(/);
    expect(app).toMatch(/ps = on \? pages : offPages/);
  });
  it('shows the face it turns toward while the finger is down', () => {
    expect(line(/^\.face\[data-on\], \.face\[data-lean\]/)).toMatch(/visibility: visible/);
    expect(css).toMatch(/\.face\[data-lean\]/);
  });
});

/*
 * WebKit paints no page in a face turned in 3D (release 12-11: every WebKit iPhone class blank under the header). At rest
 * the cube's quarter and its face's quarter cancel, so the face shown is drawn flat, with no 3D at all; 3D is only for
 * the turn.
 */
describe('the cube at rest is drawn flat', () => {
  it('has no transform at rest, and turns in 3D otherwise', async () => {
    const { cubeTransform, faceTransform } = await import('../web/src/cube.js');
    expect(cubeTransform(true, -90)).toBe('none');
    expect(faceTransform(true, true, 'lounge')).toBe('none');
    expect(cubeTransform(false, -90)).toBe('translateZ(-50cqw) rotateY(-90deg)');
    expect(faceTransform(false, true, 'lounge')).toBe('rotateY(90deg) translateZ(50cqw)');
    expect(faceTransform(true, false, 'mine')).toBe('rotateY(0deg) translateZ(50cqw)');
  });

  it('cancels out at rest for either tab, so lying flat changes nothing seen', async () => {
    const { cubeAngle, faceAngle, slotOf } = await import('../web/src/cube.js');
    for (const tab of ['lounge', 'mine']) expect(cubeAngle(tab) + faceAngle(slotOf(tab))).toBe(0);
  });

  it('is what the app draws', async () => {
    const { readFileSync } = await import('node:fs');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/transform: cubeTransform\(/);
    expect(app).toMatch(/transform: faceTransform\(/);
  });
});

/*
 * Staging 12-11: Mine → Lounge left the screen blank. A tab that came back to the face drawn before its turn began (two
 * taps inside a frame, a lean let go) left the cube in 3D with no turn to end it, and WebKit paints no page in a face
 * turned in 3D. A tab change now always ends flat: it turns, or it lies flat at once, or it waits for the turn underway.
 */
describe('a tab change always ends with the cube flat', () => {
  it('turns to another face, lies flat when it is back on the face drawn, and waits only for a turn or a finger underway', async () => {
    const { afterTab } = await import('../web/src/cube.js');
    expect(afterTab({ tab: 'lounge', drawn: 'mine', turning: false, leaning: false })).toBe('turn');
    expect(afterTab({ tab: 'mine', drawn: 'mine', turning: false, leaning: false })).toBe('flat');
    expect(afterTab({ tab: 'like', drawn: 'mine', turning: false, leaning: false })).toBe('flat');
    expect(afterTab({ tab: 'mine', drawn: 'mine', turning: true, leaning: false })).toBe('wait');
    expect(afterTab({ tab: 'mine', drawn: 'mine', turning: false, leaning: true })).toBe('wait');
  });
  it('the app acts on it', () => {
    expect(app).toMatch(/const next = afterTab\(\{ tab, drawn, turning, leaning: Boolean\(lean\) \}\);/);
    expect(app).toMatch(/if \(next !== 'turn'\) \{ setDrawn\(tab\); if \(next === 'flat'\) setRest\(true\); return; \}/);
  });
});

/*
 * Staging 12-11, again: after a page had sat still for half a minute, WebKit ran no animation frame after the tap. The turn
 * waited on two frames, so the cube stayed in 3D at the old angle with the Lounge face a quarter away, and the screen was blank.
 * The turn now starts on two frames or a short timer, whichever comes first, and only once.
 */
describe('a turn starts even when the browser runs no animation frame', () => {
  it('starts on the timer when no frame comes, and once when both come', async () => {
    const { vi } = await import('vitest');
    const { startTurn } = await import('../web/src/cube.js');
    vi.useFakeTimers();
    const frames: (() => void)[] = [];
    const browser = { request: (f: () => void) => frames.push(f), cancel: () => undefined };
    let ran = 0;
    startTurn(() => { ran++; }, browser);
    vi.advanceTimersByTime(200);
    expect(ran).toBe(1);
    while (frames.length) frames.shift()!();
    expect(ran).toBe(1);
    ran = 0;
    const stop = startTurn(() => { ran++; }, browser);
    stop();
    vi.advanceTimersByTime(200);
    while (frames.length) frames.shift()!();
    expect(ran).toBe(0);
    vi.useRealTimers();
  });
  it('the app starts its turn with it', () => {
    expect(app).toMatch(/return startTurn\(\(\) => \{ setTurning\(true\); setDrawn\(tab\); \}, \{ request: \(f\) => requestAnimationFrame\(f\), cancel: \(id\) => cancelAnimationFrame\(id\) \}\);/);
  });
});

// QA 12-13: at rest, the face turned away kept two full pages loaded off screen (1350x2250 and 1350x3094 at 1440x900).
describe('the face turned away loads no page while the cube rests', () => {
  it('a face plays its pages when it is on, or while the cube turns; not at rest behind it', () => {
    expect(framesOn(true, true)).toBe(true);
    expect(framesOn(false, false)).toBe(true);
    expect(framesOn(false, true)).toBe(false);
  });
  it('the app mounts a face\'s pages only then', () => {
    expect(app).toMatch(/ps\.length > 0 && framesOn\(on, rest\) && (!closed && )?page\(\)/);
    expect(app).toMatch(/rd && pg && framesOn\(on, rest\) &&/);
  });
});
