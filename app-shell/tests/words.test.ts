import { describe, expect, it } from 'vitest';
import { heard } from '../web/src/heard.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';

// A page is sandboxed so that nothing it says is trusted; what it says about its words is text for the app to hold,
// and the browser's translation of that text is what comes back (tests/translate.e2e.mjs drives it in a browser).
describe('a played page tells the app its words, for the browser to translate', () => {
  it('the bridge every page gets tells them, and hears what they became', () => {
    expect(BRIDGE_CLIENT).toContain('tiffin:"words"');
    expect(BRIDGE_CLIENT).toContain('"said"');
  });
  it('the app takes numbered text and a language, and nothing else', () => {
    expect(heard({ tiffin: 'words', lang: 'ko', words: [[1, 'Low tide'], [2, '  '], ['3', 'x'], [4, 7], 'y', [5.5, 'z'], [6, '<b>x</b>']] }))
      .toEqual({ lang: 'ko', words: [[1, 'Low tide'], [6, '<b>x</b>']] });
    expect(heard({ tiffin: 'tone', words: [] })).toBeNull();
    expect(heard({ tiffin: 'words', words: 'no' })).toBeNull();
    expect(heard(null)).toBeNull();
  });
  it('a language is a language tag; the amount of words is bounded', () => {
    expect(heard({ tiffin: 'words', lang: 'zh-Hant-TW', words: [] })!.lang).toBe('zh-Hant-TW');
    expect(heard({ tiffin: 'words', lang: '"><script>', words: [] })!.lang).toBe('');
    const big = heard({ tiffin: 'words', words: Array.from({ length: 900 }, (_, i) => [i, 'a'.repeat(5000)]) })!;
    expect(big.words.length).toBe(400);
    expect(big.words[0]![1].length).toBe(2000);
  });
});
