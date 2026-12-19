import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * On a computer the hand is a mouse, and it is seldom pressed: the header and the rail that stepped back (App.tsx calm) come back
 * when the mouse moves, over the app or over the page. Over the page the app hears nothing of the mouse, so the bridge tells it ('stir').
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');

describe('the calm app wakes to a moving mouse', () => {
  it('over the app itself: a mouse pointermove wakes it, a finger does not', () => {
    expect(app).toMatch(/addEventListener\('pointermove', stir, true\)/);
    expect(app).toMatch(/const stir = \(e: PointerEvent\): void => \{ if \(e\.pointerType === 'mouse'\) wake\(\); \}/);
  });
  it('over the page: the bridge says stir for a moving mouse, and the app wakes to it', () => {
    expect(bridge).toMatch(/k === "pointermove" && e\.pointerType === "mouse"[^\n]*say\(\{ tiffin: "stir" \}\)/);
    expect(app).toMatch(/\.tiffin === 'stir'\) wake\(\)/);
  });
});
