import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SAFE } from '../src/make/safe.js';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the stage runs to the top edge and content starts below the header', () => {
  it('the shell tells each page how far down the header reaches', () => {
    expect(read('../web/src/Pages.tsx')).toMatch(/tfsafe=\$\{told\}/);
    expect(read('../web/src/Pages.tsx')).toMatch(/headerBottom/);
    expect(read('../web/src/stage.ts')).toMatch(/safe-top/);
  });
  it('the bridge turns it into --tf-top before the page paints', () => {
    expect(read('../src/play/bridge.client.js')).toMatch(/tftop[\s\S]*--tf-top/);
  });
  it('weather lays its text below the header, not at a fixed vh', () => {
    const w = read('../src/weather/weather.ts');
    expect(w).toMatch(/--ty: max\(14vh, calc\(var\(--tf-top/);
    expect(w).not.toMatch(/top: 14vh|top: 19vh/);
  });
  // Owner 12-10 (staging, Hermes): a page's top-left and top-right marks sat under the Lounge / Mine capsule. Owner 12-13: the
  // app now draws the page in the room its header, rail and foot leave, so a page is told nothing lies over it and keeps no 96 px floor.
  it('every maker is told the page is drawn in the room the app leaves, and no maker is told the header lies over it or a 96 px floor', () => {
    for (const f of ['../src/page/make.ts', '../src/make/maker.ts', '../src/hermes/gateway.ts']) {
      const text = read(f);
      expect(text, f).not.toMatch(/max\(96px/);
      expect(text, f).not.toMatch(/lays its header over/);
    }
    expect(SAFE).toMatch(/draws every page in the room its header and foot leave/);
    expect(SAFE).toMatch(/On a phone its rail of buttons floats over the page\'s right edge/);
    expect(SAFE).toContain('var(--tf-safe-top, 0px)');
  });
});
