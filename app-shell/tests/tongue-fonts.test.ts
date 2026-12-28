import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { deviceHan, withoutHan } from '../src/play/fonts.js';
import { withTongue } from '../src/play/tongue.js';

/*
 * A page read in Japanese or Chinese has its characters from the person's device: tiffin's own copies of a page's typefaces
 * come in slices by character, and a translation would ask for dozens of them before the page stands.
 */
const face = (range: string): string => `@font-face {\n  font-family: 'Noto Sans KR';\n  src: url(/assets/fonts/g/f/a.woff2) format('woff2');\n  unicode-range: ${range};\n}\n`;
const page = (css: string): string => `<!doctype html><html><head><link rel="stylesheet" href="${css}"></head><body><p>말</p></body></html>`;
const given = (to: string) => ({ to, words: { 말: '言葉' }, wait: false });

describe('a page\'s typefaces in another tongue', () => {
  it('leave Chinese characters and kana to the device in Japanese and Chinese', () => {
    for (const to of ['ja', 'zh-Hans', 'zh-Hant']) for (const css of ['/assets/fonts/g/noto-sans-kr.css', '/assets/fonts/pretendard-1.3.9.css'])
      expect(withTongue(page(css), given(to)), to).toContain(`href="${css}?han=device"`);
    expect(withTongue(page('x').replace('<p>', '<style>@import url("/assets/fonts/g/u-0f.css");</style><p>'), given('ja'))).toContain('@import url("/assets/fonts/g/u-0f.css?han=device")');
  });
  it('are the page\'s own in every other', () => {
    for (const to of ['en', 'ko', 'es', 'fr', 'de']) expect(withTongue(page('/assets/fonts/g/noto-sans-kr.css'), given(to)), to).not.toContain('.css?han=device');
  });
  it('lose only those characters, and a slice of nothing else is not there to ask for', () => {
    expect(withoutHan(face('U+4e00-9fff, U+3042'))).toBe('\n');
    expect(withoutHan(face('U+0020-007e, U+3001-3003, U+ac00-ac10, U+ff01'))).toBe(face('U+0020-007e, U+ac00-ac10'));
    expect(withoutHan(face('U+30f0-3140'))).toBe(face('U+3100-3140'));
    expect(withoutHan(face('U+4??, U+b7'))).toBe(face('U+4??, U+b7'));
    const whole = "@font-face {\n  font-family: 'Own';\n  src: url(a.woff2);\n}\n";
    expect(withoutHan(whole)).toBe(whole);
  });
  it('keep all of Pretendard\'s Hangul and Latin', () => {
    const css = readFileSync(new URL('../web/public/assets/fonts/pretendard-1.3.9.css', import.meta.url), 'utf8');
    const all = (s: string): Set<number> => new Set([...s.matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/gi)].flatMap((m) => { const a = parseInt(m[1]!, 16); return Array.from({ length: parseInt(m[2] ?? m[1]!, 16) - a + 1 }, (_, i) => a + i); }));
    const had = all(css), has = all(withoutHan(css)), gone = [...had].filter((c) => !has.has(c));
    expect([has.has(0xac00), has.has(0x41), has.has(0x3042), has.has(0x4e00), has.has(0x3001)]).toEqual([true, true, false, false, false]);
    expect(gone.length).toBe(had.size - has.size);
    expect(gone.filter((c) => !/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\u3000-\u30ff\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef]/u.test(String.fromCodePoint(c)) && /\p{L}/u.test(String.fromCodePoint(c)))).toEqual([]);
  });
  it('are cut only where they are asked for so, and only a stylesheet', async () => {
    const ask = async (path: string, status = 200) => (await deviceHan(new URL('https://x' + path), new Response(face('U+4e00') + face('U+41'), { status, headers: { 'cache-control': 'public', 'content-length': '9' } })));
    expect(await (await ask('/assets/fonts/a.css?han=device')).text()).toBe('\n' + face('U+41'));
    const r = await ask('/assets/fonts/a.css?han=device'); expect([r.headers.get('cache-control'), r.headers.get('content-length')]).toEqual(['public', null]);
    for (const p of ['/assets/fonts/a.css', '/assets/fonts/a.woff2?han=device', '/assets/fonts/a.css?han=x']) expect(await (await ask(p)).text(), p).toContain('U+4e00');
    expect((await ask('/assets/fonts/a.css?han=device', 404)).status).toBe(404);
  });
});
