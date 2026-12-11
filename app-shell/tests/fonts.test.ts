import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FONT_FILES, fontFaces, withFonts } from '../src/play/fonts.js';
import { playHeaders } from '../src/play/serve.js';
import { handle } from '../src/worker.js';

/*
 * QA 2026-12-11: pages that named Pretendard, Newsreader or IBM Plex Mono fell to the system face wherever the font CDN did
 * not answer. The app serves them itself (/fonts/), every played page declares them first, and its CSP lets them in.
 */
const ORIGIN = 'https://staging.tiffin.club';
const file = (f: string): URL => new URL('../web/public/fonts/' + f, import.meta.url);

describe('the fonts every played page has', () => {
  it('declares Pretendard (under both names its stylesheets use), Newsreader and IBM Plex Mono, from the app\'s own origin', () => {
    const css = fontFaces(ORIGIN);
    for (const family of ['Pretendard', 'Pretendard Variable', 'Newsreader', 'IBM Plex Mono']) expect(css).toContain(`font-family:'${family}'`);
    expect(css).toContain(`url(${ORIGIN}/fonts/newsreader-italic.woff2)`);
    expect([...css.matchAll(/url\(([^)]+)\)/g)].every((m) => m[1]!.startsWith(ORIGIN + '/fonts/'))).toBe(true);
  });
  it('puts them first in the page\'s head, ahead of the page\'s own links, whatever shape the page has', () => {
    const html = withFonts('<!doctype html><html><head><link rel="stylesheet" href="https://cdn.jsdelivr.net/x.css"><title>t</title></head><body></body></html>', ORIGIN);
    expect(html.indexOf('id="tiffin-fonts"')).toBeGreaterThan(html.indexOf('<head>'));
    expect(html.indexOf('id="tiffin-fonts"')).toBeLessThan(html.indexOf('cdn.jsdelivr.net'));
    expect(withFonts('<p>bare</p>', ORIGIN).startsWith('<style id="tiffin-fonts">')).toBe(true);
    expect(withFonts('<html><body>x</body></html>', ORIGIN)).toMatch(/^<html><style id="tiffin-fonts">/);
  });
  it('lets them into a page that has no origin of its own, and still only from there and the font CDNs', () => {
    const csp = playHeaders(ORIGIN, true).get('content-security-policy')!;
    expect(csp).toMatch(new RegExp(`font-src[^;]* ${ORIGIN.replace(/\./g, '\\.')}/fonts/`));
    expect(csp).toContain('default-src \'none\'');
    expect(csp).toMatch(/font-src[^;]* https:\/\/fonts\.gstatic\.com/);
    expect(csp).not.toMatch(/font-src[^;]* \*/);
  });
  it('ships real woff2 files, each named in the list, with the licence beside them', () => {
    for (const f of FONT_FILES) {
      expect(existsSync(file(f)), f).toBe(true);
      expect(readFileSync(file(f)).subarray(0, 4).toString('latin1'), f).toBe('wOF2');
    }
    expect(readFileSync(file('README.txt'), 'utf8')).toContain('SIL Open Font License');
  });
  it('serves them from the worker, readable by a page with no origin, kept a year, and nothing else under /fonts/', async () => {
    const env = { ASSETS: { fetch: async () => new Response(new Uint8Array([0x77, 0x4f, 0x46, 0x32])) }, APP_ORIGIN: ORIGIN } as never;
    const r = await handle(new Request(`${ORIGIN}/fonts/newsreader.woff2`), env);
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBe('*');
    expect(r.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
    expect(r.headers.get('content-type')).toBe('font/woff2');
    expect(r.headers.get('cache-control')).toContain('immutable');
    expect((await handle(new Request(`${ORIGIN}/fonts/secret.woff2`), env)).status).toBe(404);
    expect((await handle(new Request(`${ORIGIN}/fonts/README.txt`), env)).status).toBe(404);
  });
});
