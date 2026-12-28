import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { lensModule } from '../scripts/build-bridge.mjs';
import { withBridge } from '../src/play/bridge.js';
import { dragged, kept, type Lens, lensOf, nearer, REST } from '../web/src/Camera.js';
import { Pause } from '../web/src/Pause.js';

/*
 * The camera of a work (owner 12-23: "줌 인, 줌 아웃 뭔가 그런 카메라 무빙이라든지 뭐 자유도"): opened from the pause menu, the work is
 * turned, brought near and moved aside. In a browser, with a real picture: tests/camera.e2e.mjs.
 */
const read = (f: string): string => readFileSync(new URL(f, import.meta.url), 'utf8');
const orbit: Lens = { kind: 'orbit', lo: -0.2, hi: 1.1, least: 0.35, most: 4, w: 390, h: 844 }, head: Lens = { ...orbit, kind: 'head', lo: -1.4, hi: 1.4, least: 0.6 }, flat: Lens = { kind: 'flat', lo: -1, hi: 1, least: 1, most: 4, w: 390, h: 220 };

describe('the hand', () => {
  it('a drag turns round a thing: to the right, the eye goes to its left; down, over it, and never past what the work can follow', () => {
    const e = dragged(REST, 100, 40, false, orbit);
    expect(e.yaw).toBeLessThan(0); expect(e.pitch).toBeGreaterThan(0);
    expect(dragged(REST, 0, 9000, false, orbit).pitch).toBe(1.1); expect(dragged(REST, 0, -9000, false, orbit).pitch).toBe(-0.2);
  });
  it('inside a world it turns the head the way the picture is drawn', () => {
    const e = dragged(REST, 100, 40, false, head);
    expect(e.yaw).toBeGreaterThan(0); expect(e.pitch).toBeLessThan(0);
  });
  it('a flat picture is moved, and never shows past its edge', () => {
    expect(dragged(REST, 100, 40, false, flat)).toMatchObject({ x: 0, y: 0, yaw: 0 });
    expect(dragged({ ...REST, near: 2 }, 100, 40, false, flat)).toMatchObject({ x: 100, y: 40 });
    expect(dragged({ ...REST, near: 2 }, 900, 900, false, flat)).toMatchObject({ x: 195, y: 110 });
  });
  it('nearer keeps what is under the fingers there, and stops at both ends', () => {
    const e = nearer(REST, 2, flat, 50, 20);
    expect(e.near).toBe(2);
    expect((50 - e.x) / 2).toBe(50); expect((20 - e.y) / 2).toBe(20);
    expect(nearer(REST, 99, orbit).near).toBe(4); expect(nearer(REST, 0.01, orbit).near).toBe(0.35);
    expect(kept({ ...REST, near: 1, x: 80 }, flat).x).toBe(0);
  });
  it('a page\'s word on its lens is read, never trusted', () => {
    expect(lensOf({ kind: 'orbit', lo: 'x', hi: Infinity })).toMatchObject({ kind: 'orbit', lo: -1, hi: 1 });
    expect(lensOf({ kind: null })).toBeNull(); expect(lensOf({ kind: 'script' })).toBeNull();
  });
});

describe('where it is', () => {
  const rows = (onCamera?: () => void): (string | undefined)[] => [...renderToStaticMarkup(createElement(Pause, { onResume: () => {}, onCamera, onRestart: () => {}, onLeave: () => {} })).matchAll(/<button[^>]*aria-label="([^"]*)"/g)].map((m) => m[1]);
  it('a button of the pause screen, only where the work can be looked round', () => {
    expect(rows(() => {})).toEqual(['Play', 'From the start', 'Camera', 'Back']); expect(rows()).toEqual(['Play', 'From the start', 'Back']);
  });
  it('every page played carries the lens after the bridge, as built from its source', () => {
    expect(read('../src/play/lens.gen.ts')).toBe(lensModule());
    const html = withBridge('<html><head></head><body></body></html>');
    expect(html.indexOf('tiffindraw')).toBeGreaterThan(-1); expect(html.indexOf('__THREE_DEVTOOLS__')).toBeGreaterThan(html.indexOf('tiffincalm'));
  });
  it('a button and a key for every gesture, 44 px, and nothing scrolls under the hand', () => {
    const tsx = read('../web/src/Camera.tsx'), css = read('../web/src/styles.css');
    for (const l of ['Zoom in', 'Zoom out', 'Back to its own view', 'Back to the menu']) expect(tsx).toContain(`aria-label="${l}"`);
    expect(tsx).toMatch(/ArrowLeft[\s\S]*ArrowDown/);
    expect(css).toMatch(/\.camera-ground \{[^}]*touch-action: none/); expect(css).toMatch(/\.camera-keys button \{ width: 48px; height: 44px/);
  });
});
