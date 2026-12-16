import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SAFE } from '../src/make/safe.js';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the stage runs to the top edge and content starts below the header', () => {
  it('the shell tells each page how far down the header reaches', () => {
    // Spec 12-16 ④: measured from the header drawn over the page, not counted (safe.ts boxOf).
    expect(read('../web/src/Pages.tsx')).toMatch(/tfsafe=\$\{now\}/);
    expect(read('../web/src/Pages.tsx')).toMatch(/app\.querySelectorAll\('\.header > \*'\)/);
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
  // Owner 12-10 (staging, Hermes): a page's top-left and top-right marks sat under the Lounge / Mine capsule. Spec 12-16 ④: the page
  // runs under the whole screen and the app's marks float over it, so a maker is told the box (never a fixed 96 px floor).
  it('every maker is told the app\'s marks float over the page and the box says where, and no maker keeps a 96 px floor', () => {
    for (const f of ['../src/page/make.ts', '../src/make/maker.ts', '../src/hermes/gateway.ts']) {
      const text = read(f);
      expect(text, f).not.toMatch(/max\(96px/);
      expect(text, f).not.toMatch(/lays its header over/);
    }
    expect(SAFE).toMatch(/runs under the whole screen/);
    expect(SAFE).toMatch(/its rail of buttons floats over the page\'s right edge/);
    expect(SAFE).toContain('var(--tf-safe-top, 0px)');
  });
});
