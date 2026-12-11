import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { PLAYBOOK } from '../src/page/make.js';
import { HOSTED_FONTS, FONT_DIR, withFonts } from '../src/play/fonts.js';
import { playHeaders } from '../src/play/serve.js';
import { ASSETS } from './assets.js';

const DIR = new URL('../web/public/assets/fonts/', import.meta.url);
const ORIGIN = 'https://staging.tiffin.club';
const page = (css: string) => `<!doctype html><html><head><title>t</title><style>${css}</style></head><body>x</body></html>`;

describe('the typefaces the app hosts: a page names one and it is there', () => {
  it('links the stylesheet of each hosted family a page names, in its head, and only those', () => {
    const out = withFonts(page("h1 { font-family: 'Newsreader', serif } code { font: 12px 'IBM Plex Mono', monospace }"));
    expect(out).toContain(`<head><link rel="stylesheet" href="${FONT_DIR}newsreader-5.3.1.css"><link rel="stylesheet" href="${FONT_DIR}ibm-plex-mono-5.3.2.css"><title>`);
    expect(out).not.toContain('pretendard');
    expect(withFonts(page('body { font-family: Pretendard, sans-serif }'))).toContain(`${FONT_DIR}pretendard-1.3.9.css`);
  });
  it('leaves a page that names none as it is, and links once what is already linked', () => {
    const plain = page('body { font-family: Georgia }');
    expect(withFonts(plain)).toBe(plain);
    const once = withFonts(page('body { font-family: Pretendard }'));
    expect(withFonts(once)).toBe(once);
  });
  it('lets a page load them, and nothing else of the app', () => {
    const csp = playHeaders(ORIGIN).get('content-security-policy')!;
    expect(csp).toMatch(new RegExp(`style-src [^;]*${ORIGIN}${FONT_DIR}`));
    expect(csp).toMatch(new RegExp(`font-src [^;]*${ORIGIN}${FONT_DIR}`));
    expect(csp).not.toContain(`${ORIGIN}/;`);
    expect(csp).not.toMatch(/connect-src[^;]*assets/);
  });
  it('serves the files across origins, since a sandboxed page has none', async () => {
    const r = await handle(new Request(`${ORIGIN}${FONT_DIR}pretendard-1.3.9.css`), { ASSETS } as never);
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBe('*');
    expect(r.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
    expect(r.headers.get('cache-control')).toContain('immutable');
  });
  it('holds every file its stylesheets name, and each stylesheet is the one the page is given', () => {
    const files = new Set(readdirSync(DIR));
    for (const f of HOSTED_FONTS) {
      expect(files.has(f.css)).toBe(true);
      const css = readFileSync(new URL(f.css, DIR), 'utf8');
      const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]!);
      expect(urls.length).toBeGreaterThan(0);
      for (const u of urls) expect(files.has(u), u).toBe(true);
      expect(css).toContain(`font-family: "${f.family}"`);
    }
  });
  it('keeps each file small enough for a phone to take it at once', () => {
    for (const f of readdirSync(DIR).filter((n) => n.endsWith('.woff2'))) expect(statSync(new URL(f, DIR)).size, f).toBeLessThan(150_000);
  });
  it('tells the in-app maker so, so no page writes a font again', () => {
    expect(PLAYBOOK).toContain('Pretendard');
    expect(PLAYBOOK).toContain('no @font-face');
  });
});
