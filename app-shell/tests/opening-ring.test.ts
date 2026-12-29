import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ring } from '../web/src/opening/ring.js';

/*
 * The sign-in's scene run whole, on a page and on graphics that only keep count: how many pictures are drawn and how large, and which
 * shadows are drawn again. `slow` is what a million points of a picture take on that computer (ms).
 */
const W = 1440, H = 900;
type Hand = (e: object) => void;
let now = 0, slow = 0, busy = 0, frames: ((t: number) => void)[] = [], on: Record<string, Hand[]> = {};
let shadow = false, pictures: { points: number; shadows: number }[] = [], shadows = 0;
const canvas = { width: 0, height: 0, hidden: false, style: {} as Record<string, string>, setPointerCapture: () => undefined, getContext: () => gl };
/** Every constant is its own name, and what is not listed does nothing. */
const did: Record<string, (...a: never[]) => unknown> = {
  getProgramParameter: (_p: unknown, k: string) => (k === 'ACTIVE_UNIFORMS' ? 0 : true), getExtension: () => null, getParameter: () => 'fast', isContextLost: () => false,
  bindFramebuffer: (_t: unknown, f: unknown) => { shadow = f !== null; },
  clear: () => { if (shadow) shadows++; else { const points = canvas.width * canvas.height; pictures.push({ points, shadows }); shadows = 0; busy += points / 1e6 * slow; } },
  readPixels: () => { now += busy; busy = 0; },
};
const gl: unknown = new Proxy({}, { get: (_o, k: string) => (/^[A-Z]/.test(k) ? k : did[k] ?? (() => ({}))) });
const listens = { addEventListener: (k: string, f: Hand) => { (on[k] ??= []).push(f); }, removeEventListener: () => undefined };

/** So many seconds go by; a picture that takes longer than a frame of the screen holds the next one up. What was drawn meanwhile. */
function pass(seconds: number, each?: () => void): typeof pictures {
  pictures = [];
  for (const end = now + seconds * 1000; now < end;) { now += Math.max(1000 / 60, busy); busy = 0; each?.(); const q = frames; frames = []; for (const f of q) f(now); }
  return pictures;
}
const hand = (kind: string, x: number, y: number): void => { for (const f of on[kind] ?? []) f({ clientX: x, clientY: y, pointerType: 'mouse', pointerId: 1, timeStamp: now, type: kind }); };
const whole = { points: W * H };
function begin(ms: number): ReturnType<typeof ring> {
  slow = ms;
  return ring({ page: { clientWidth: W, clientHeight: H, ...listens }, canvas: Object.assign(canvas, listens), name: { style: {} }, copy: { offsetHeight: 200 }, title: { style: {} } } as never, { whole: true, calm: false, onReady: () => undefined, onCue: () => undefined });
}

beforeEach(() => {
  now = busy = shadows = 0; frames = []; on = {}; shadow = false; Object.assign(canvas, { width: 0, height: 0 });
  vi.stubGlobal('window', { ...listens }); vi.stubGlobal('document', { hidden: false, documentElement: { dataset: { look: 'dark' } } });
  vi.stubGlobal('devicePixelRatio', 1); vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => frames.push(f)); vi.stubGlobal('cancelAnimationFrame', () => { frames = []; });
  vi.stubGlobal('getComputedStyle', () => ({ paddingTop: '0px', bottom: '60px' }));
  for (const o of ['MutationObserver', 'ResizeObserver']) vi.stubGlobal(o, class { observe(): void { /* nothing changes here */ } disconnect(): void { /* nor here */ } });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('the sign-in on a computer that keeps up', () => {
  it('is drawn as finely as the screen shows it, and goes on moving a little when nothing else does', () => {
    begin(2); pass(6);
    const seen = pass(4);
    expect(seen.length).toBeGreaterThan(100);
    for (const p of seen) expect(p.points).toBe(whole.points);
  });
  it('draws again only the shadows of what turned or changed', () => {
    begin(2); pass(8);
    const seen = pass(12), again = seen.reduce((n, p) => n + p.shadows, 0) / seen.length;
    expect(again).toBeGreaterThan(0); expect(again).toBeLessThan(4.5);
  });
});

describe('the sign-in on a computer without graphics', () => {
  const SLOW = 150;
  it('is drawn coarsely while something moves, and in one sharp picture when it comes to rest, after which the computer is free', () => {
    begin(SLOW); pass(8);
    const seen = pass(16), sharp = seen.filter((p) => p.points > whole.points * .9);
    // Twice in that time the ring goes on by itself; each time it comes to rest.
    expect(sharp.length).toBe(2);
    for (const p of seen) if (!sharp.includes(p)) expect(p.points).toBeLessThan(whole.points * .35);
    expect(seen.reduce((t, p) => t + p.points / 1e6 * SLOW, 0)).toBeLessThan(16000 * .5);
  });
  it('answers a hand at once, coarsely again, and rests again after it', () => {
    begin(SLOW); pass(8);
    let x = 500;
    const stirred = pass(1, () => hand('pointermove', x += 12, 560 + x % 40));
    expect(stirred.length).toBeGreaterThan(9);
    expect(stirred.at(-1)!.points).toBeLessThan(whole.points * .35);
    expect(pass(14).filter((p) => p.points > whole.points * .9).length).toBeGreaterThanOrEqual(1);
  });
  it('still sends rings out from a touch', () => {
    begin(SLOW); pass(5);
    expect(pass(1)).toEqual([]);
    hand('pointerdown', 700, 600);
    expect(pass(.6).length).toBeGreaterThan(4);
  });
});
