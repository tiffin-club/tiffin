import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lookOf } from '../web/src/lookOf.js';

const read = (f: string): string => readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8');

describe('light or dark', () => {
  it('starts from the phone, and a kept choice wins over it', () => {
    expect(lookOf(null, true)).toBe('light');
    expect(lookOf(null, false)).toBe('dark');
    expect(lookOf('dark', true)).toBe('dark');
    expect(lookOf('light', false)).toBe('light');
    expect(lookOf('sepia', false)).toBe('dark');
  });
  it('is read from html, not from the phone’s media query, so the switch can change it', () => {
    const css = read('src/styles.css');
    expect(css).not.toMatch(/@media \(prefers-color-scheme: light\)/);
    expect(css).toContain(":root[data-look='light'] {");
    expect(read('index.html')).not.toMatch(/media="\(prefers-color-scheme/);
    expect(read('index.html')).toContain("dataset.look = l");
  });
  it('has its switch in the profile', () => {
    expect(read('src/Profile.tsx')).toContain('chooseLook(id)');
  });
});
