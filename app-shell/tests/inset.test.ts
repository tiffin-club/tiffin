import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the stage runs to the top edge and content starts below the header', () => {
  it('the shell tells each page how far down the header reaches', () => {
    expect(read('../web/src/Pages.tsx')).toMatch(/tftop=\$\{top\}/);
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
});
