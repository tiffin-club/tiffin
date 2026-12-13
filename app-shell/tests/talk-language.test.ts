import { describe, expect, it } from 'vitest';
import { firstWords } from '../web/src/first.js';
import { badgeLabel } from '../web/src/hello.js';
import { talksKorean } from '../web/src/talked.js';

/*
 * The app's own words follow the talk's language, not the browser's (integrated prompt 12-13, axis 4): the first ask
 * and the greeting's source marks say nothing in English while the talk is Korean.
 */
describe('the app speaks the talk\'s language', () => {
  it('reads the talk as Korean from the person\'s last words, and the phone only when those have no letters', () => {
    expect(talksKorean('매일 반도체 소식', 'en-US')).toBe(true);
    expect(talksKorean('semis every day', 'ko-KR')).toBe(false);
    expect(talksKorean('', 'ko-KR')).toBe(true);
    expect(talksKorean('', 'en-US')).toBe(false);
  });

  it('asks for the first page in Korean while the talk is Korean', () => {
    const ko = firstWords(true);
    expect(`${ko.ask} ${ko.go}`).not.toMatch(/[a-z]{2,}/i);
    expect(firstWords(false)).toEqual({ ask: 'What should I keep first?', go: 'Show me' });
  });

  it('names the greeting\'s sources in Korean while the greeting is Korean, keeping only the name Hermes', () => {
    for (const k of ['calendar', 'drive', 'gmail', 'tiffins']) expect(badgeLabel(k, true)).not.toMatch(/[a-z]{2,}/i);
    expect(badgeLabel('hermes', true)).toBe('Hermes');
    expect(badgeLabel('calendar', false)).toBe('Today');
  });
});

describe('the curtain speaks the talk\'s language too (iPhone, 12-13: "Tell me what to keep" over a Korean talk)', () => {
  it('names its hint, its docked call and its reply box in Korean while the talk is Korean', async () => {
    const { chromeWords } = await import('../web/src/first.js');
    for (const w of Object.values(chromeWords(true))) expect(w).not.toMatch(/[a-z]{2,}/i);
    expect(chromeWords(false)).toEqual({ hint: 'Tell me what to keep', ask: 'Ask me', reply: 'Reply...' });
    const curtain = (await import('node:fs')).readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
    expect(curtain).not.toMatch(/'Tell me what to keep'|'Ask me'/);
  });
});
