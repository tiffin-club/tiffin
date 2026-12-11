import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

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
  it('made pages are told to use it', () => {
    expect(read('../src/make/maker.ts')).toMatch(/--tf-top/);
  });
  // Owner 12-10 (staging, Hermes): a page's top-left and top-right marks sat under the Lounge / Mine capsule.
  it('every maker is told the header reaches --tf-top, left, middle and right, and no maker is told a fixed 96', () => {
    for (const f of ['../src/page/make.ts', '../src/make/maker.ts', '../src/hermes/gateway.ts']) {
      expect(read(f), f).toMatch(/max\(96px, var\(--tf-top, 0px\)\)/);
    }
    expect(read('../src/page/make.ts')).not.toMatch(/over the top 96 pixels/);
    expect(read('../src/hermes/gateway.ts')).toMatch(/top left, middle or top right/);
  });
});
