import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P1-10 (usability audit 12-21): on a wide screen the folded lip's hit lay over the header's agents button (blocked_by_overlay);
// the dial would not hold still for a click; a copy the browser refused said nothing.
const connect = readFileSync(new URL('../web/src/Connect.tsx', import.meta.url), 'utf8');
const header = readFileSync(new URL('../web/src/Header.tsx', import.meta.url), 'utf8');

describe('the agents curtain', () => {
  it('is opened by the header\'s button, at every width (docked-panel.test.ts holds that nothing hides it)', () => {
    expect(header).toMatch(/aria-label="Connect your agents"/);
  });
  it('the dial holds still under a mouse or the keyboard\'s focus', () => {
    expect(connect).toMatch(/onPointerEnter=\{\(e\) => \{ if \(e\.pointerType === 'mouse'\) near\.current = true; \}\}/);
    expect(connect).toMatch(/else if \(armedRef\.current === null && !near\.current && !still\) pos\.current \+= dt \* \.028;/);
  });
  it('a copy the browser refuses says Not copied', () => {
    expect(connect).toMatch(/writeText\(text\)\.then\(\(\) => say\(id, done\), \(\) => say\(id === 'url' \? 'url-no' : id, 'Not copied'\)\)/);
  });
});
