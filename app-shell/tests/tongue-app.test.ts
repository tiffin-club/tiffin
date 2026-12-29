import { describe, expect, it, vi } from 'vitest';
import { playSrc, readIn } from '../web/src/inplace.js';
import { hearsWaiting, onWords, tongueHere, wordsPath } from '../web/src/tongue.js';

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
  it('is told when a work\'s words have all come, and names it and offers its original from then on', async () => {
    vi.useFakeTimers();
    const got = [{ words: {}, wait: true }, { words: { a: 'b' }, wait: true }, { words: { a: 'b', c: 'd' }, wait: false }], told: unknown[] = [], heard: string[] = [];
    const frame = { isConnected: true, contentWindow: { postMessage: (m: unknown) => told.push(m) }, getAttribute: () => '/play/pg_a1?hl=ja' };
    let say = (_e: unknown): void => undefined;
    vi.stubGlobal('addEventListener', (_t: string, f: typeof say) => { say = f; }); vi.stubGlobal('document', { querySelectorAll: () => [frame] }); vi.stubGlobal('fetch', async () => Response.json(got.shift()));
    const off = onWords((id) => heard.push(id));
    try {
      hearsWaiting();
      // One that asks to be loaded anew waits for no words.
      say({ data: { tiffin: 'tongue', anew: true }, source: frame.contentWindow });
      await vi.advanceTimersByTimeAsync(12_000); expect(got.length).toBe(3);
      say({ data: { tiffin: 'tongue' }, source: frame.contentWindow });
      await vi.advanceTimersByTimeAsync(12_000); expect([told.length, heard]).toEqual([1, []]);
      await vi.advanceTimersByTimeAsync(12_000); expect([told.length, heard, got]).toEqual([2, ['pg_a1'], []]);
    } finally { off(); vi.useRealTimers(); vi.unstubAllGlobals(); }
  });
});
