import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

/*
 * The player's curtain is down over the page (owner 2026-12-26: pressing the page closes it). Only the bridge can tell a press from a
 * drag inside the sandboxed page: a still press is said to the app and kept from the page, which hears it was called off; anything
 * else is the page's, as before.
 */
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const code = bridge.slice(bridge.indexOf('  var below = false'), bridge.indexOf('  // A short still press (under 300 ms'));

const page = (below: boolean, focused = true) => {
  const said: string[] = [], got: string[] = [], on: Record<string, ((e: any) => void)[]> = {}, parent = {};
  class Ev { constructor(readonly type: string, o: object) { Object.assign(this, o); } }
  runInNewContext(code, { parent, focused, say: (m: { tiffin: string }) => said.push(m.tiffin), PointerEvent: Ev, TouchEvent: Ev, addEventListener: (t: string, f: (e: any) => void) => (on[t] ??= []).push(f) });
  on.message!.forEach((f) => f({ source: parent, data: { tiffin: 'under', on: below } }));
  const target = { dispatchEvent: (e: Ev) => got.push(e.type) };
  /** One event through the bridge to the page: what the page hears, and whether the browser's own answer to it was held. */
  const fire = (type: string, o: object = {}): boolean => {
    let stopped = false, held = false;
    const e = { isPrimary: true, pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 300, timeStamp: 0, cancelable: true, changedTouches: [], target, stopImmediatePropagation: () => { stopped = true; }, preventDefault: () => { held = true; }, ...o };
    for (const f of on[type] ?? []) { f(e); if (stopped) break; }
    if (!stopped) got.push(type);
    return held;
  };
  return { said, got, fire };
};

describe('a press on the page under the player', () => {
  it('by a finger closes the curtain and presses nothing: the page hears it called off, and no click follows', () => {
    const p = page(true);
    p.fire('pointerdown', { timeStamp: 10 }); p.fire('pointerup', { timeStamp: 90, clientY: 304 });
    expect(p.fire('touchend', { timeStamp: 91 })).toBe(true);
    expect(p.said).toEqual(['under']);
    expect(p.got).toEqual(['pointerdown', 'pointercancel', 'touchcancel']);
  });
  it('by a mouse too, a link or a button under it left alone', () => {
    const p = page(true), mouse = { pointerType: 'mouse' };
    p.fire('pointerdown', { ...mouse, timeStamp: 10 }); p.fire('pointerup', { ...mouse, timeStamp: 90 });
    expect(p.fire('click')).toBe(true);
    expect(p.got).toEqual(['pointerdown', 'pointercancel']);
    // the next one, by a key, is the page's
    p.fire('click'); expect(p.got.at(-1)).toBe('click');
  });
  it('that moves, or is held, is the page\'s whole', () => {
    for (const up of [{ timeStamp: 90, clientY: 340 }, { timeStamp: 900 }]) {
      const p = page(true); p.fire('pointerdown', { timeStamp: 10 }); p.fire('pointerup', up); p.fire('touchend');
      expect(p.said).toEqual([]); expect(p.got).toEqual(['pointerdown', 'pointerup', 'touchend']);
    }
  });
  it('that became a scroll is the page\'s', () => {
    const p = page(true); p.fire('pointerdown'); p.fire('pointercancel'); p.fire('touchend');
    expect(p.said).toEqual([]);
  });
  it('is the page\'s as ever with no curtain down, and out of Focus the app\'s own', () => {
    for (const p of [page(false), page(true, false)]) { p.fire('pointerdown'); p.fire('pointerup', { timeStamp: 80 }); p.fire('click'); expect(p.said).toEqual([]); expect(p.got).toEqual(['pointerdown', 'pointerup', 'click']); }
  });
  it('is heard before the app\'s tap, so the rail does not come up as well', () => {
    const at = (said: RegExp): number => { const i = bridge.search(said); expect(i).toBeGreaterThan(-1); return i; };
    expect(at(/tiffin: ["']under["'] \}\)/)).toBeLessThan(at(/tiffin: ["']tap["'],\s*touch/));
  });
});
