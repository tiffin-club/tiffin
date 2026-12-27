import { describe, expect, it } from 'vitest';
import { playSrc, readIn } from '../web/src/inplace.js';
import { tongueHere, wordsPath } from '../web/src/tongue.js';

describe('the app', () => {
  it('names the first tongue of the device that a work can be put into, in every page\'s address', () => {
    expect([['ja-JP', 'en'], ['pt-BR', 'es-MX', 'en'], ['zh-TW'], ['pt-BR'], []].map((l) => tongueHere(l))).toEqual(['ja', 'es', 'zh-Hant', null, null]);
    readIn('ja');
    try { expect(playSrc('pg_a', 'k1', '1,2,3,4', 7)).toBe('/play/pg_a?tfsafe=1,2,3,4&v=7&k=k1&hl=ja'); } finally { readIn(null); }
    expect(playSrc('pg_a')).toBe('/play/pg_a');
  });
  it('asks for a waiting page\'s words by the frame\'s own address alone', () => {
    expect(wordsPath('/play/pg_a1?tfsafe=1,2,3,4&k=g1.x%20y&hl=ja')).toBe('/api/pages/pg_a1/words?hl=ja&k=g1.x%20y');
    for (const s of ['/play/pg_a1', '/api/me?hl=ja', 'https://x.example/', '']) expect(wordsPath(s), s).toBeNull();
  });
});
