import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { softened } from '../web/src/glass.js';

/* What the app does as a work opens is done once: on a phone the works and the app share one thread, and a press waits behind all of it. */
describe('a picture is softened as it always was, at the cost of one pass', () => {
  /** The middle of each place and the `q` either side of it, added up anew for every place. */
  const slow = (s: Float32Array, w: number, h: number, dx: number, dy: number, q: number): Float32Array => {
    const t = new Float32Array(s.length);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let k = 0; k < 3; k++) {
      let v = 0; for (let r = -q; r <= q; r++) v += s[(Math.min(h - 1, Math.max(0, j + r * dy)) * w + Math.min(w - 1, Math.max(0, i + r * dx))) * 4 + k]!;
      t[(j * w + i) * 4 + k] = v / (2 * q + 1);
    }
    return t;
  };
  it.each([[72, 156, 5], [72, 40, 2], [9, 3, 5]])('%i by %i, %i either side', (w, h, q) => {
    const s = Float32Array.from({ length: w * h * 4 }, (_, i) => i * 7919 % 256), across = new Float32Array(s.length), down = new Float32Array(s.length);
    softened(s, across, w, h, 4, w * 4, q); softened(s, down, h, w, w * 4, 4, q);
    const most = (a: Float32Array, b: Float32Array): number => a.reduce((n, x, i) => Math.max(n, Math.abs(x - b[i]!)), 0);
    expect(most(across, slow(s, w, h, 1, 0, q))).toBeLessThan(.01);
    expect(most(down, slow(s, w, h, 0, 1, q))).toBeLessThan(.01);
  });
});

describe('a picture in a work is read back once for the top and both marks', () => {
  const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8'), src = bridge.match(/\/\/ pixelTone:start\n([\s\S]*?)\/\/ pixelTone:end/)![1]!;
  it('and again once the round is over', () => {
    let reads = 0; const data = Uint8ClampedArray.from({ length: 256 }, (_, i) => i % 4 === 3 ? 255 : i >> 5);
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000), g = { drawImage() {}, getImageData: () => { reads++; return { data }; } };
    const average = new Function('document', `${src}; return average;`)({ createElement: () => ({ getContext: () => g }) }) as (e: unknown, row?: number) => string, canvas = {};
    expect([average(canvas), average(canvas, 6), average(canvas, 7)]).toEqual(['rgb(4, 4, 4)', 'rgb(6, 6, 6)', 'rgb(7, 7, 7)']);
    expect(reads).toBe(1);
    now.mockReturnValue(1300); average(canvas); expect(reads).toBe(2); now.mockRestore();
  });
});

describe('the device is asked for its edges once a screen', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('again when the screen turns, and while the app is only just open', async () => {
    let asked = 0, now = 100;
    vi.stubGlobal('innerWidth', 390); vi.stubGlobal('innerHeight', 844); vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('performance', { now: () => now }); vi.stubGlobal('getComputedStyle', () => ({ paddingTop: '59px', paddingRight: '0px', paddingBottom: '34px', paddingLeft: '0px' }));
    vi.stubGlobal('document', { createElement: () => ({ style: {}, remove() {} }), body: { appendChild() { asked++; } } });
    const { deviceInsets } = await import('../web/src/stage.js');
    expect(deviceInsets()).toEqual({ top: 59, right: 0, bottom: 34, left: 0 }); deviceInsets(); expect(asked).toBe(1);
    now = 900; deviceInsets(); expect(asked).toBe(2);
    now = 5000; deviceInsets(); now = 90000; deviceInsets(); expect(asked).toBe(3);
    vi.stubGlobal('innerWidth', 844); vi.stubGlobal('innerHeight', 390); deviceInsets(); expect(asked).toBe(4);
  });
});
