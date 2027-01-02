import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { levelAt, pulled, takes } from '../web/src/Sound.js';

/* Owner 2027-01-02: a press on Sound while a work is played sets how loud it is, and is not only on and off. In a real browser, by what is heard: tests/lounge-sound.e2e.mjs. */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('how loud follows the finger', () => {
  it('one to one from where it stood, and no further than its ends', () => {
    expect(levelAt(.5, .25)).toEqual({ at: .75, pull: 0 }); expect(levelAt(.5, -.5)).toEqual({ at: 0, pull: 0 });
    expect(levelAt(.9, .4).at).toBe(1); expect(levelAt(.1, -.4).at).toBe(0);
  });
  it('past an end the glass gives, less and less, and never by more than a twentieth', () => {
    expect(pulled(0)).toBeCloseTo(0); expect(pulled(.2)).toBeGreaterThan(0); expect(pulled(-.2)).toBeLessThan(0);
    expect(pulled(.4) - pulled(.2)).toBeLessThan(pulled(.2)); expect(pulled(50)).toBeLessThan(.05);
  });
});

describe('one level for every work, kept with the switch', () => {
  const kept = new Map<string, string>(), told: { tiffin: string; at?: number; on?: unknown }[] = [], win = { postMessage: (m: { tiffin: string }) => told.push(m) }, f = { contentWindow: win } as unknown as HTMLIFrameElement;
  const fresh = async (): Promise<typeof import('../web/src/sound/heard.js')> => { vi.resetModules(); told.length = 0; return import('../web/src/sound/heard.js'); };
  beforeEach(() => { kept.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }); vi.stubGlobal('document', undefined); vi.stubGlobal('window', globalThis); });
  it('a work is told how loud before it is given its sound', async () => {
    kept.set('tiffin.volume', '0.5'); const h = await fresh(); h.hear(f);
    expect(told.map((m) => m.tiffin)).toEqual(['volume', 'sound']); expect(told[0]!.at).toBeCloseTo(h.gainOf(.5)); expect(h.gainOf(.5)).toBe(.25);
  });
  it('none of it is the switch off, and on again is as loud as before; what was kept and is no level is as loud as it goes', async () => {
    vi.stubGlobal('document', { querySelectorAll: () => [], addEventListener() {} }); vi.stubGlobal('addEventListener', () => undefined);
    const h = await fresh(); h.hear(f); h.loud(.6); h.loud(.1, .6); told.length = 0; h.loud(0, .6); expect(kept.get('tiffin.sound')).toBe('off'); expect(told).toEqual([{ tiffin: 'sound', on: false }]);
    h.mute(false); expect(kept.get('tiffin.sound')).toBe('on'); expect(told.at(-2)).toEqual({ tiffin: 'volume', at: h.gainOf(.6) }); expect(told.at(-1)).toEqual({ tiffin: 'sound', on: true });
    for (const bad of ['0', 'x', '7', '-1']) { kept.set('tiffin.volume', bad); const g = await fresh(); g.hear(f); expect(told[0]!.at).toBe(1); }
  });
});

describe('it is the finger\u2019s own, and nobody else\u2019s', () => {
  it('along the glass it is how loud; across it, the sweep that leaves the work or turns to the next, as from any button of the row', () => {
    expect(takes('right', 3, 3)).toBe(null); expect(takes('right', 9, 4)).toBe(true); expect(takes('left', -9, 4)).toBe(true); expect(takes('right', 2, 34)).toBe(false);
    expect(takes('up', 2, -9)).toBe(true); expect(takes('up', 12, 3)).toBe(false);
    expect(read('Pages.tsx')).toMatch(/closest\('\.held, \.focus-say'\)\) return;/); expect(read('Pages.tsx')).toMatch(/levels\(e\.target as Element/); expect(read('useTwain.ts')).toMatch(/levels\(q\.el/);
    expect(read('styles.css')).toMatch(/\.focus-sound \{ touch-action: none; \}/);
  });
  it('closes as the work is taken in the hands, or paused', () => { expect(read('App.tsx')).toMatch(/<Volume className="focus-sound held" way=\{[^}]*\} away=\{Boolean\(\(game && hands\) \|\| paused \|\| more \|\| every\)\}/); });
});
