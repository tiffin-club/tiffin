import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aloneNow, followsHands, LEFT_MS, movingNow, moves, onceStill, onAlone, setAlone, SETTLES_MS } from '../web/src/moving.js';

/* The app moves first: what the works and the glass may do a moment later waits while a finger is on it (owner 2026-12-29, a phone's Safari). */
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.advanceTimersByTime(9999); setAlone(false); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('the app moves', () => {
  it('from the finger until a moment after the last word of it, and what waited goes on once', () => {
    let went = 0; onceStill(() => went++); expect(went).toBe(1);
    moves(); onceStill(() => went++); vi.advanceTimersByTime(SETTLES_MS - 10); moves(); vi.advanceTimersByTime(SETTLES_MS - 10);
    expect([movingNow(), went]).toEqual([true, 1]);
    vi.advanceTimersByTime(20); expect([movingNow(), went]).toEqual([false, 2]);
    moves(); const off = onceStill(() => went++); off(); vi.advanceTimersByTime(SETTLES_MS); expect(went).toBe(2);
  });
  it('is told to the works on the screen, and a phone left keeps only the one looked at', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const on = new Map<string, (e: unknown) => void>(), said: unknown[] = [], doc = { hidden: false, addEventListener: (k: string, f: (e: unknown) => void) => on.set(k, f), querySelectorAll: () => [{ contentWindow: { postMessage: (m: unknown) => said.push(m) } }] };
    followsHands({ document: doc, addEventListener: (k: string, f: (e: unknown) => void) => on.set(k, f) } as never);
    on.get('pointermove')!({ buttons: 0 }); expect(said).toEqual([]);
    on.get('pointerdown')!({}); on.get('scroll')!({}); expect(said).toEqual([{ tiffin: 'ease', on: true }]);
    vi.advanceTimersByTime(SETTLES_MS); expect(said.at(-1)).toEqual({ tiffin: 'ease', on: false });
    let told = 0; onAlone(() => told++);
    doc.hidden = true; on.get('visibilitychange')!({}); expect(aloneNow()).toBe(true);
    doc.hidden = false; on.get('visibilitychange')!({}); expect(aloneNow()).toBe(true);
    vi.advanceTimersByTime(SETTLES_MS); expect([aloneNow(), told]).toEqual([false, 2]);
  });
  it('a covered screen keeps its neighbours for a look, not for good', () => {
    expect(LEFT_MS).toBeGreaterThanOrEqual(10_000);
    expect(readFileSync(new URL('../web/src/InPlace.tsx', import.meta.url), 'utf8')).toMatch(/liveOf\(staged, quiet, still\.current, alone \|\| \(left && quiet\) \? 0 : reachOf\(wide\)\)/);
  });
});

describe('a work while the app moves', () => {
  const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8'), part = src.slice(src.indexOf('  function frame(f) {'), src.indexOf('  window.requestAnimationFrame = frame;'));
  /** How many of ten of the screen's frames a work draws that takes `ms` of each. */
  const drawn = (ms: number, easing: boolean): number => {
    let queue: ((t: number) => void)[] = [], now = 0, n = 0;
    const frame = new Function('RAF', 'NOW', 'window', 'gate', 'gid', 'gated', 'still', 'lost', 'ease', `${part}\neasing = ease; return frame;`)((f: (t: number) => void) => queue.push(f), () => now, { setTimeout: (f: () => void) => f() }, () => false, 0, [], false, 0, easing) as (f: () => void) => void;
    const draw = (): void => { n++; now += ms; frame(draw); }; frame(draw);
    for (let i = 0; i < 10; i++) { const q = queue; queue = []; for (const f of q) f(now); }
    return n;
  };
  it('draws every second frame where it takes much of one, and every one otherwise', () => {
    // Its first tells what it costs.
    expect([drawn(12, false), drawn(12, true), drawn(2, true)]).toEqual([10, 6, 10]);
  });
});

describe('what is not seen is not painted', () => {
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('a work on its way out of its card is cut at its edge, and casts nothing till it is there', async () => {
    const { goes } = await import('../web/src/sidework.js'); let steps: Keyframe[] = [];
    const at = { x: 10, y: 20, w: 100, h: 150, r: 16 }; goes({ animate: (k: Keyframe[]) => { steps = k; return { cancel() {} }; } } as never, at, { ...at, w: 300, h: 450 }, at, 'open');
    expect(steps.length).toBeGreaterThan(2); expect(steps.every((k) => k.boxShadow === 'none' && /^inset\(/.test(String(k.clipPath)))).toBe(true);
  });
  it('the shadow of a hundred small works is a picture of one, never blurred for each', () => {
    const rule = css.match(/\.old-hand > i\.pile-back, \.old-hand > \.pile-front \{[^}]*\}/)![0];
    expect(rule).toContain("border-image: url('./soft-old.png') 80 / 40px / 16px"); expect(rule.match(/box-shadow:[^;]*/)![0]).toBe('box-shadow: 0 0 0 1.5px var(--deep)');
  });
});
