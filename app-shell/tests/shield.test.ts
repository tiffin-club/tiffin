import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BACK_MS, HOLD_MS, SLOP, depthOf, pressOf } from '../web/src/shield.js';

/*
 * The shield over a Lounge card (owner 2026-12-19/20: a slow press breaks through into Focus, a quick tap opens the card menu;
 * dense and weighty, never a thin cheap ripple). Feel standard from the home research (2026-12-20): give under the finger
 * within 100 ms, a release springs back in 240 ms and opens the menu, a hold commits at about 600 ms, 10 px of travel cancels.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const css = read('styles.css');

describe('the shield\'s timing', () => {
  it('commits at about 600 ms, just past a phone\'s 0.5 s long press', () => {
    expect(HOLD_MS).toBe(600);
    expect(pressOf(599, 0, false)).toBe('hold');
    expect(pressOf(600, 0, false)).toBe('focus');
  });
  it('a release before that is the card menu, even a 120 ms tap; a finger that travels is a scroll', () => {
    expect(pressOf(120, 2, true)).toBe('menu');
    expect(pressOf(480, 4, true)).toBe('menu');
    expect(pressOf(300, SLOP + 1, false)).toBe('none');
    expect(pressOf(700, SLOP + 1, true)).toBe('none');
  });
  it('deepens slowly at first and gathers weight, from 0 to 1', () => {
    expect(depthOf(0)).toBe(0);
    expect(depthOf(HOLD_MS)).toBe(1);
    expect(depthOf(HOLD_MS / 4)).toBeLessThan(0.25);
    expect(depthOf(HOLD_MS * 3 / 4)).toBeGreaterThan(0.75);
    expect(BACK_MS).toBe(240);
  });
});

describe('how it looks and answers', () => {
  it('gives at once: the card sinks as one body within 90 ms of the press, and springs back in 240 ms', () => {
    expect(css).toMatch(/\.shelf \.card\[data-held\] \{ transform: scale\(calc\(\.97 - \.025 \* var\(--p, 0\)\)\); transition: transform 90ms/);
    expect(css).toMatch(/\.shelf \.card \{[^}]*transition: transform 240ms cubic-bezier\(\.22, 1, \.36, 1\)/);
  });
  it('gathers tight at the fingertip and grows only with the press: no ring spreads by itself', () => {
    const field = css.match(/\.shelf \.card\[data-held\]::after \{[\s\S]*?\}\n/)?.[0] ?? '';
    expect(field).toMatch(/circle at var\(--sx, 50%\) var\(--sy, 50%\)/);
    expect(field).toMatch(/mask-image: radial-gradient/);
    expect(field).not.toMatch(/animation/);
  });
  it('writes the depth every frame and the press is the card\'s own, with no selection or callout', () => {
    const strip = read('Strip.tsx');
    expect(strip).toMatch(/el\.style\.setProperty\('--p', String\(depthOf\(ms\)\)\)/);
    expect(strip).toMatch(/onContextMenu=\{\(e\) => e\.preventDefault\(\)\}/);
    expect(css).toMatch(/\.shelf \.card \{ -webkit-touch-callout: none; user-select: none;/);
  });
  it('has a key: Enter or Space opens the menu, and the menu\'s first row opens the page', () => {
    expect(read('Strip.tsx')).toMatch(/onClick=\{\(e\) => \{ if \(e\.detail === 0\) onMenu\(p\.id, s\); \}\}/);
    expect(read('App.tsx')).toMatch(/setFocused\(\{ line: q\.shelf, id: q\.id \}\); \}\}><span className="row-mark"><FocusMark \/><\/span>Open<\/button>/);
  });
  it('honours reduced motion: no sink, no breach, a plain veil that deepens', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\n  \.shelf \.card, \.shelf \.card\[data-held\] \{ transform: none; transition: none; \}/);
  });
  it('names no film or brand in the code', () => {
    expect(read('shield.ts') + read('Strip.tsx')).not.toMatch(/dune|arrakis|atreides/i);
  });
});
