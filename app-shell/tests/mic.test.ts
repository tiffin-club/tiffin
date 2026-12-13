import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HEAR_MAX_MS, START_MS, barOf, ended } from '../web/src/mic.js';

/* Owner 12-13: one tap starts hearing; ✕ drops it, ■ keeps the words in the line, ↑ sends them; a minute stops it. */
describe('how a hearing ends', () => {
  it('✕ leaves the line as it was before the tap', () => {
    expect(ended('cancel', 'tomorrow', 'at three')).toEqual({ draft: 'tomorrow', send: null });
  });
  it('■ puts the words after what was typed, and sends nothing', () => {
    expect(ended('keep', 'tomorrow', 'at three')).toEqual({ draft: 'tomorrow at three', send: null });
    expect(ended('keep', '', '내일 세 시')).toEqual({ draft: '내일 세 시', send: null });
  });
  it('↑ sends the line with the words and empties it', () => {
    expect(ended('send', 'tomorrow', 'at three')).toEqual({ draft: '', send: 'tomorrow at three' });
  });
  it('stops by itself at a minute, at most', () => {
    expect(HEAR_MAX_MS).toBe(60_000);
    expect(START_MS).toBeLessThan(1000);
  });
  it('a wave bar is never flat and never past its line', () => {
    expect(barOf(0)).toBeGreaterThan(0);
    expect(barOf(5)).toBe(1);
  });
});

describe('the composer while it hears', () => {
  const c = readFileSync(new URL('../web/src/Composer.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('starts on a tap, not on a press held', () => {
    expect(c).toMatch(/className="icon tap hear"[\s\S]{0,400}onClick=\{begin\}><Mic \/>/);
    expect(c).not.toMatch(/onPointerDown=\{press\}/);
    expect(c).not.toMatch(/onPointerUp=\{lift\}/);
  });
  it('shows ✕, the wave, ■ and ↑, with the words in the line', () => {
    expect(c).toMatch(/aria-label="Cancel"[^>]*onClick=\{\(\) => end\('cancel'\)\}/);
    expect(c).toMatch(/className="wave"/);
    expect(c).toMatch(/aria-label="Stop"[^>]*onClick=\{\(\) => end\('keep'\)\}/);
    expect(c).toMatch(/aria-label="Send now"[^>]*onClick=\{\(\) => end\('send'\)\}/);
    expect(c).toMatch(/className="said"/);
  });
  it('a minute stops it as ■ does, keeping the words', () => {
    expect(c).toMatch(/setTimeout\(\(\) => end\('keep'\), HEAR_MAX_MS\)/);
  });
  it('the line itself stays selectable: only the buttons refuse a long press', () => {
    expect(css).not.toMatch(/\.compose(-row)? input[^{]*\{[^}]*user-select: none/);
    expect(css).not.toMatch(/\.typed[^{]*\{[^}]*user-select: none/);
  });
});
