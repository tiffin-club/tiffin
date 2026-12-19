import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAX_HTML_FILE } from '../src/model/talk.js';
import { PAGE_ALL_MAX, PAGE_HTML_MAX } from '../src/page/limits.js';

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
});
