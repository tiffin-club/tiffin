import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAX_HTML_FILE } from '../src/model/talk.js';
import { PAGE_ALL_MAX, PAGE_HTML_MAX } from '../src/page/limits.js';
import { failedOf, htmlTooBig } from '../web/src/makeWords.js';

/*
 * #558: the HTML a person attaches had three limits (the app 9 MB, the talk 12 M base64, publishing 6 MiB), so a 6.58 MB
 * page was taken in and then failed as "did not pass its screen check", and a 9.44 MB one was refused in English with a
 * line about PDFs. Spec 12-16: one page of HTML up to 10 MB, a page with its files up to 30 MB, the same everywhere.
 */
describe('one limit for a page of HTML, the same at every door', () => {
  it('is 10 MB for the page and 30 MB with its files', () => {
    expect(PAGE_HTML_MAX).toBe(10_000_000);
    expect(PAGE_ALL_MAX).toBe(30_000_000);
  });
  it('the talk takes exactly what the app sends: the page as base64', () => {
    expect(MAX_HTML_FILE).toBe(Math.ceil(PAGE_HTML_MAX / 3) * 4);
  });
  it('the app holds the same number, not one of its own', () => {
    const c = readFileSync(new URL('../web/src/Composer.tsx', import.meta.url), 'utf8');
    expect(c).toContain('PAGE_HTML_MAX');
    expect(c).not.toMatch(/RAW_HTML\s*=\s*\d/);
  });
  it('a page too large says so in the talk\'s language, with the limit and its own size', () => {
    expect(htmlTooBig(10_440_000, true)).toEqual({ title: '이 HTML은 올릴 수 없어요', line: '10MB까지 올릴 수 있어요(이 파일 10.44MB). 그림을 파일로 나누거나 페이지를 나눠 주세요.' });
    expect(htmlTooBig(10_440_000, false)).toEqual({ title: 'That page is too large', line: 'Pages go up to 10 MB (this one is 10.44 MB). Split out its pictures, or split the page.' });
  });
  it('a page refused for its size, its files or the day\'s count says that, not a failed screen check', () => {
    for (const code of ['BAD_HTML', 'ASSET_TOO_BIG', 'PAGE_LIMIT']) {
      expect(failedOf(code, true)).not.toBe(failedOf('PAGE_FAILED', true));
      expect(failedOf(code, false)).not.toBe(failedOf('PAGE_FAILED', false));
    }
    expect(failedOf('BAD_HTML', true)).toContain('10MB');
    expect(failedOf('ASSET_TOO_BIG', true)).toContain('30MB');
  });
});
