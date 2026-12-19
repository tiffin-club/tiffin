import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lineThread, threadOf } from '../web/src/talked.js';

/*
 * Owner spec 2026-12-13 ("티핀(채널) · 페이지(스레드) 대화 1:1 격리"): the curtain shows the talk of the page on screen
 * alone; another page, another tiffin or Home never shows in it, and a page with no talk opens on a clean curtain.
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('the thread the curtain stands in', () => {
  it('is the page on screen in its tiffin, on Mine', () => {
    expect(threadOf('mine', 'Sea', 'pg_a')).toBe('Sea/pg_a');
    expect(threadOf('mine', 'Sea', 'pg_a')).not.toBe(threadOf('mine', 'Sea', 'pg_b'));
  });
  it('is Home anywhere else', () => {
    expect(threadOf('lounge', 'Sea', 'pg_a')).toBe('');
    expect(threadOf('mine', undefined, undefined)).toBe('');
  });
  it('a Hermes line is shown only in the thread it was said in', () => {
    expect(lineThread({ room: 'Sea', thread: 'pg_a' })).toBe(threadOf('mine', 'Sea', 'pg_a'));
    expect(lineThread({ room: 'Sea', thread: 'pg_a' })).not.toBe(threadOf('mine', 'Sea', 'pg_b'));
    expect(lineThread({ room: null })).toBe('');
  });
});

