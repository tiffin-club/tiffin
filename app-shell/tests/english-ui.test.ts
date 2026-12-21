import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chromeWords } from '../web/src/first.js';
import { forkLabel } from '../web/src/fork.js';

// P1-1, P2-1 (usability audit 12-21): on a Korean phone, "에이전트", "넘김 / 밀기", "내 티핀에 담기" and "12월 20일 오후 02:34"
// stood in the English app. Its chrome, settings, rail and dates are English everywhere; only the talk follows the person.
const dir = new URL('../web/src/', import.meta.url);
const read = (f: string): string => readFileSync(new URL(f, dir), 'utf8');
/** The source without its comments, where the owner's own words are quoted. */
const code = (f: string): string => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

describe('the app\'s own words, on a Korean phone', () => {
  it('are English', () => {
    expect(chromeWords(true)).toEqual(chromeWords(false));
    expect(forkLabel('ko-KR')).toBe('Save');
  });
  it('write dates in US English, never by the phone\'s own locale', () => {
    expect(read('madeby.ts')).toMatch(/toLocaleString\('en-US', \{ month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' \}\)/);
    for (const f of readdirSync(dir).filter((x) => /\.tsx?$/.test(x))) {
      expect(read(f), f).not.toMatch(/toLocale(Date|Time)?String\((undefined)?\)|toLocaleString\(undefined/);
    }
  });
  it('carry no Hangul in the chrome, settings or rail', () => {
    for (const f of ['Turnings.tsx', 'Rail.tsx', 'Profile.tsx', 'Header.tsx', 'More.tsx']) expect(code(f), f).not.toMatch(/[\uac00-\ud7a3]/);
  });
});
