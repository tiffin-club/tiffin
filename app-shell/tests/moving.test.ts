import { readFileSync } from 'node:fs';
import { parseAst } from 'vite';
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
  const drawn = (ms: number, easing: boolean, unseen = false, waits: number[] = []): number => {
    let queue: ((t: number) => void)[] = [], now = 0, n = 0;
    const frame = new Function('RAF', 'NOW', 'window', 'gate', 'gid', 'gated', 'still', 'lost', 'ease', 'unseen', 'offStage', 'yields', `${part}\neasing = ease; return frame;`)((f: (t: number) => void) => queue.push(f), () => now, { setTimeout: (f: () => void, t: number) => { waits.push(t); f(); } }, () => false, 0, [], false, 0, easing, unseen, false, () => false) as (f: () => void) => void;
    const draw = (): void => { n++; now += ms; frame(draw); }; frame(draw);
    for (let i = 0; i < 10; i++) { const q = queue; queue = []; for (const f of q) f(now); }
    return n;
  };
  it('draws every second frame where it takes much of one, and every one otherwise', () => {
    // Its first tells what it costs.
    expect([drawn(12, false), drawn(12, true), drawn(2, true)]).toEqual([10, 6, 10]);
  });
  it('one that is long at a frame leaves room between them, and one not looked at more, for the press that may come', () => {
    const seen: number[] = [], beside: number[] = []; drawn(100, false, false, seen); drawn(100, false, true, beside);
    expect([seen[0], beside[0]]).toEqual([16, 200]);
    // It hears that it is beside as it begins to listen, not only once its files are in.
    expect(readFileSync(new URL('../web/src/InPlace.tsx', import.meta.url), 'utf8')).toMatch(/m\.tiffin === 'here'\) \{ if \(takenFrame\(\) !== frame\.current\) hold\(frame\.current\);/);
  });
  it('one beside the one looked at draws nothing, and goes on from there once the app is still or it is come to', () => {
    const gate = new Function('still', 'drewOnce', 'L', 'inside', 'easing', 'unseen', 'cost', 'LONG', `${src.slice(src.indexOf('  function gate() {'), src.indexOf('  function frame(f) {'))} return gate();`);
    const at = (easing: boolean, unseen: boolean, cost = 3, focus = false): boolean => gate(false, true, { paused: false }, () => focus, easing, unseen, cost, 40);
    expect([at(true, true), at(true, false), at(false, true)]).toEqual([true, false, false]);
    // One that takes the thread whole for each frame waits too, but never in the person's hands.
    expect([at(true, false, 300), at(false, false, 300), at(true, false, 300, true)]).toEqual([true, false, false]);
    for (const k of ['ease', 'away']) expect(src.split('\n').find((l) => l.includes(`e.data.tiffin === "${k}"`))).toContain('if (!gate()) ungate();');
  });
  it('one beside it is laid out anew only once the app is still, and fits its place again as it is come to', async () => {
    const { pins } = await import('../web/src/moving.js'); let tell = (): void => undefined, watching = true;
    vi.stubGlobal('ResizeObserver', class { constructor(f: () => void) { tell = f; } observe() {} disconnect() { watching = false; } });
    const place = { clientWidth: 369, clientHeight: 407 }, style: Record<string, unknown> = { removeProperty: (k: string) => { delete style[k]; } }, size = (): unknown => [style.width, style.height];
    let hand = null as ((e: unknown) => void) | null; vi.stubGlobal('addEventListener', (_: string, f: (e: unknown) => void) => { hand = f; }); vi.stubGlobal('removeEventListener', () => { hand = null; });
    // As a browser has it: the size it was given, else its place's.
    const off = pins({ parentElement: place, style, get offsetWidth() { return parseInt(String(style.width)) || place.clientWidth; }, get offsetHeight() { return parseInt(String(style.height)) || place.clientHeight; } } as never); expect(size()).toEqual(['369px', '407px']);
    moves(); Object.assign(place, { clientWidth: 393, clientHeight: 659 }); tell(); expect(size()).toEqual(['369px', '407px']);
    vi.advanceTimersByTime(SETTLES_MS); expect(size()).toEqual(['393px', '659px']);
    // Gone and back before the app was still: nothing is laid out at all.
    moves(); Object.assign(place, { clientWidth: 369, clientHeight: 407 }); tell(); Object.assign(place, { clientWidth: 393, clientHeight: 659 }); tell();
    vi.advanceTimersByTime(SETTLES_MS); expect(size()).toEqual(['393px', '659px']);
    // It has room it does not fill, and a finger begins to draw it in: it fills it now.
    moves(); Object.assign(place, { clientWidth: 400, clientHeight: 700 }); tell(); hand!({ buttons: 1, clientX: 5, clientY: 300 }); expect(size()).toEqual(['393px', '659px']);
    hand!({ buttons: 1, clientX: 5, clientY: 280 }); expect([size(), hand]).toEqual([['400px', '700px'], null]);
    off(); expect([size(), watching]).toEqual([[undefined, undefined], false]);
  });
  it('one laid out anew as it waits draws the one frame of it, and waits on', () => {
    const one = src.slice(src.indexOf('  function run(id, f, t) {'), src.indexOf('  window.requestAnimationFrame = frame;'));
    let queue: ((t: number) => void)[] = [], n = 0; const RAF = (f: (t: number) => void): number => queue.push(f), turn = (): void => { const q = queue; queue = []; for (const f of q) f(0); };
    const w = new Function('RAF', 'NOW', 'yields', `var still = false, lost = 0, cost = 0, gated = [];\n${one}\nreturn { drawsLaid, run, held: function() { return gated.length; } };`)(RAF, () => 0, () => true) as { drawsLaid(): void; run(id: number, f: () => void, t: number): void; held(): number };
    const f = (): void => { n++; w.run(1, f, 0); };
    w.run(1, f, 0); expect([n, w.held()]).toEqual([0, 1]);
    w.drawsLaid(); turn(); turn(); expect([n, w.held()]).toEqual([1, 1]);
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

describe('the bridge is one function', () => {
  // A second `var laid` beside `function laid` is no error, and the first is gone: what a live pipe says never reached the page (12-29).
  it('in which no name is given twice', () => {
    type Node = { type: string; expression?: Node; callee?: Node; body?: Node[] | { body: Node[] }; id?: { name: string }; declarations?: { id: { name: string } }[] };
    const file = parseAst(readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8')) as unknown as { body: Node[] }, whole = file.body[0]!.expression!.callee!.body as { body: Node[] };
    const names = whole.body.flatMap((s) => s.type === 'FunctionDeclaration' ? [s.id!.name] : s.type === 'VariableDeclaration' ? s.declarations!.map((d) => d.id.name) : []);
    expect(names.length).toBeGreaterThan(100); expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
});
