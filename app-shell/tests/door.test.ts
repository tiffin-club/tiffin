import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { afterDoor, doorUp, THROUGH_MS } from '../web/src/door.js';

/*
 * Owner 12-24: the first time tiffin is opened, tiffin himself opens it. He comes to the club's door, is let in, and the light
 * inside is the Lounge. Played by public/look.js before the app is there; here it is run with a stand-in page.
 */
const src = (p: string): string => readFileSync(new URL(`../web/${p}`, import.meta.url), 'utf8');

type Bag = Record<string, unknown>;
function open(o: { seen?: boolean; search?: string; calm?: boolean; machine?: boolean; w?: number; plays?: boolean; ok?: boolean; slow?: boolean } = {}) {
  const kept = new Map<string, string>(o.seen ? [['tiffin.door', '1']] : []), asked: string[] = [], frames: (() => void)[] = [], on = new Map<string, () => void>();
  const has = new Set<string>(), opening = { classList: { add: (c: string) => has.add(c), contains: (c: string) => has.has(c) }, appendChild: (v: Bag) => { v.isConnected = true; }, style: { setProperty() {} }, remove() {} };
  const video: Bag = { dataset: {}, setAttribute() {}, get readyState() { return this.src ? 4 : 0; }, currentTime: 0, videoWidth: 720, videoHeight: 1080, isConnected: false, remove() {}, play: () => (o.plays === false ? Promise.reject(new Error('no')) : Promise.resolve()) };
  const html = { dataset: {} as Record<string, string>, style: { setProperty() {} } }, clock = { t: 0 };
  const g: Bag = {
    localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) }, location: { search: o.search ?? '' }, navigator: { webdriver: o.machine ?? false },
    document: { documentElement: html, querySelector: () => ({ setAttribute() {} }), getElementById: () => opening, createElement: () => video },
    matchMedia: () => ({ matches: !o.calm }), performance: { now: () => clock.t }, innerWidth: o.w ?? 390, innerHeight: 844, Image: class {}, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
    fetch: async (u: string) => { asked.push(u); if (o.slow) await new Promise(() => undefined); return { ok: o.ok ?? true, blob: async () => ({}) }; }, addEventListener: (k: string, f: () => void) => on.set(k, f), removeEventListener: (k: string) => on.delete(k),
    requestAnimationFrame: (f: () => void) => frames.push(f), setTimeout: () => 0,
  };
  new Function(...Object.keys(g), src('public/look.js'))(...Object.values(g));
  const step = async (n = 3): Promise<void> => { for (let i = 0; i < n; i++) { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); frames.splice(0).forEach((f) => f()); } await Promise.resolve(); await Promise.resolve(); };
  return { html, kept, asked, has, video, clock, step, touch: () => on.get('pointerdown')?.() };
}

describe('the door, the first time tiffin is opened', () => {
  it('plays at once over the app, and lets them in through the light once the app is there', async () => {
    const d = open(); expect(d.asked).toEqual(['/assets/door-1-tall.mp4']); expect(d.html.dataset.door).toBe('soon');
    await d.step(); expect(d.html.dataset.door).toBe('on');
    d.video.currentTime = 2.4; await d.step(); expect(d.html.dataset.door).toBe('on'); // the app is not there yet: he holds the door
    d.has.add('ready'); await d.step(); expect(d.html.dataset.door).toBe('through'); expect(d.has.has('gone')).toBe(true); expect(d.kept.get('tiffin.door')).toBe('1');
  });
  it('any touch goes straight in, and it is not played again', async () => {
    const d = open(); await d.step(); d.has.add('ready'); d.touch(); await d.step(); expect(d.html.dataset.door).toBe('skip'); expect(d.kept.get('tiffin.door')).toBe('1');
    expect(open({ seen: true }).asked).toEqual([]);
  });
  it('is the wide film on a wide window', () => { expect(open({ w: 1440 }).asked).toEqual(['/assets/door-1-wide.mp4']); });
  it('never over a work someone was sent, nor with less motion, nor for a machine that checks the app', () => {
    for (const o of [{ search: '?p=pg_1f655k1g006y3h4v6e' }, { search: '?at=pg_1f655k1g006y3h4v6e' }, { calm: true }, { machine: true }]) { const d = open(o); expect(d.asked).toEqual([]); expect(d.html.dataset.door).toBeUndefined(); }
  });
  it('is never waited for: where it cannot play or does not come, the app opens as ever and the door is kept for the next time', async () => {
    for (const o of [{ plays: false }, { ok: false }]) { const d = open(o); d.has.add('ready'); await d.step(5); expect(d.html.dataset.door).toBeUndefined(); expect(d.has.has('gone')).toBe(true); expect(d.kept.has('tiffin.door')).toBe(false); }
    const slow = open({ slow: true }); slow.has.add('ready'); await slow.step(); expect(slow.html.dataset.door).toBe('soon'); slow.clock.t = 1700; await slow.step(); expect(slow.html.dataset.door).toBeUndefined();
  });
  it('the app says it is there and leaves the film to end itself', () => { expect(src('src/App.tsx')).toMatch(/if \(doorUp\(\)\) \{ mark\?\.classList\.add\('ready'\); return; \}/); });
});

describe('the first words wait for the door', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('document', { documentElement: { dataset: {} as Record<string, string> } }); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const at = (s?: string): void => { const d = ((globalThis as unknown as { document: unknown }).document as { documentElement: { dataset: Record<string, string> } }).documentElement.dataset; if (s) d.door = s; else delete d.door; };
  it('come as ever where there is none', () => { const f = vi.fn(); afterDoor(f, 200); vi.advanceTimersByTime(200); expect(f).toHaveBeenCalledTimes(1); });
  it('and after it where there is one, unless called off', () => {
    const f = vi.fn(), g = vi.fn(); at('on'); expect(doorUp()).toBe(true); afterDoor(f, 200); const off = afterDoor(g, 200);
    vi.advanceTimersByTime(3000); expect(f).not.toHaveBeenCalled(); at('through'); expect(doorUp()).toBe(false);
    vi.advanceTimersByTime(200); off(); vi.advanceTimersByTime(THROUGH_MS); expect(f).toHaveBeenCalledTimes(1); expect(g).not.toHaveBeenCalled();
  });
});
