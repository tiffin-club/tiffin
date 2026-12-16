// The CSS rules of docs/INTERACTION_SPEC.md §2–§3 that a stylesheet can show. A UI PR that breaks one fails here.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = new URL('../web/src/', import.meta.url);
const css = readFileSync(new URL('styles.css', dir), 'utf8');
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const sources = readdirSync(dir).filter((f) => /\.(tsx?|css)$/.test(f)).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');

describe('controls on a phone', () => {
  it('do not wait for a double tap, and keep the house tap colour', () => {
    expect(css).toMatch(/:where\(button, a, \[role='button'\], \[role='tab'\], summary, label, select, \.tap\) \{ touch-action: manipulation; \}/);
    expect(css).toMatch(/\* \{ box-sizing: border-box; -webkit-tap-highlight-color: transparent; \}/);
  });
  it('the header\'s Mine and Lounge are hit 44 px tall, drawn 36', () => {
    expect(css).toMatch(/\.tabs button::after \{ content: ''; position: absolute; inset: -4px 0; \}/);
  });
  it('zoom is never shut off in the page, only for the one frame viewport.ts heals iOS in', () => {
    expect(html).not.toMatch(/user-scalable=no|maximum-scale/);
    const vp = readFileSync(new URL('viewport.ts', dir), 'utf8');
    expect(vp).toMatch(/meta\.setAttribute\('content', content \+ ', maximum-scale=1'\);\n\s*requestAnimationFrame\(\(\) => meta\.setAttribute\('content', content\)\);/);
  });
});

describe('motion', () => {
  it('never transition: all', () => {
    expect(sources).not.toMatch(/transition(-property)?:\s*all\b|transitionProperty: 'all'/);
  });
  it('honours reduced motion', () => {
    expect(css.match(/@media \(prefers-reduced-motion: reduce\)/g)!.length).toBeGreaterThanOrEqual(10);
  });
  it('animates no layout property, but for the ones already there (ratchet: this list only shrinks)', () => {
    const LAYOUT = /\b(width|height|max-width|max-height|top|left|right|bottom|inset|margin|padding)\s+[\d.]+m?s|\b(width|height|max-width|max-height|top|left|right|bottom|inset|margin|padding)\s+var\(--umbrella\)/;
    const rules = [...css.matchAll(/([^{}\n]+)\{[^}]*transition:([^;}]*)/g)].filter((m) => LAYOUT.test(m[2]!)).map((m) => m[1]!.trim());
    expect(rules).toEqual([
      '.scene',
      '.info .dots i',
      '.tiffins .disk',
      '.tiffins .disk b',
      "html[data-posture='compact'] .curtain-body",
      '.visual',
      '.sc-view i',
      '.island',
      '.mini-acts b',
    ]);
  });
});
