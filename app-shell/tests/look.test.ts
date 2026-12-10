import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lookOf } from '../web/src/lookOf.js';

const read = (f: string): string => readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8');

describe('light or dark', () => {
  it('starts dark whatever the phone says, and only a kept choice makes it light', () => {
    expect(lookOf(null)).toBe('dark');
    expect(lookOf('dark')).toBe('dark');
    expect(lookOf('light')).toBe('light');
    expect(lookOf('sepia')).toBe('dark');
  });
  it('never reads the phone: not in the page, not before its first paint', () => {
    expect(read('src/look.ts')).not.toMatch(/matchMedia|prefers-color-scheme/);
    expect(read('index.html')).not.toMatch(/matchMedia/);
  });
  it('is read from html, not from the phone’s media query, so the switch can change it', () => {
    const css = read('src/styles.css');
    expect(css).not.toMatch(/@media \(prefers-color-scheme: light\)/);
    expect(css).toContain(":root[data-look='light'] {");
    expect(read('index.html')).not.toMatch(/media="\(prefers-color-scheme/);
    expect(read('public/look.js')).toContain('dataset.look = l');
  });
  it('keeps no inline script in the shell page: the CSP is script-src \'self\', so the look script is a served file', () => {
    expect(read('index.html')).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/);
    expect(read('index.html')).toMatch(/<script src="\/look\.js"><\/script>/);
    expect(readFileSync(new URL('../src/worker.ts', import.meta.url), 'utf8')).toContain("'/look.js'");
  });
  it('has its switch in the profile', () => {
    expect(read('src/Profile.tsx')).toContain('chooseLook(id)');
  });
});
