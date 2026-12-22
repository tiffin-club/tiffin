import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P1-10 (usability audit 12-21): on a wide screen the folded lip's hit lay over the header's agents button (blocked_by_overlay);
// the dial would not hold still for a click; a copy the browser refused said nothing.
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const connect = readFileSync(new URL('../web/src/Connect.tsx', import.meta.url), 'utf8');
const header = readFileSync(new URL('../web/src/Header.tsx', import.meta.url), 'utf8');

describe('the agents curtain', () => {
  it('beside the stage, the lip is the one way in: the header\'s own button, by its present name, steps aside', () => {
    const label = header.match(/aria-label="([^"]*agents[^"]*)"/i)?.[1];
    expect(label).toBe('Connect your agents');
    expect(css).toContain(`html[data-posture='expanded'] .header [aria-label='${label}']:not([data-lit]) { display: none; }`);
    expect(css).not.toContain('Talk to your tiffin agent');
  });
  it('the dial holds still under a mouse or the keyboard\'s focus', () => {
    expect(connect).toMatch(/onPointerEnter=\{\(e\) => \{ if \(e\.pointerType === 'mouse'\) near\.current = true; \}\}/);
    expect(connect).toMatch(/else if \(armedRef\.current === null && !near\.current && !still\) pos\.current \+= dt \* \.028;/);
  });
  it('a copy the browser refuses says Not copied', () => {
    expect(connect).toMatch(/writeText\(text\)\.then\(\(\) => say\(id, done\), \(\) => say\(id === 'url' \? 'url-no' : id, 'Not copied'\)\)/);
  });
});
