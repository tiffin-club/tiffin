import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { awayModule } from '../scripts/build-bridge.mjs';
import { away } from '../src/play/away.js';

/*
 * A page in an AI app's message has no <base> (the app's frame refuses one) and stands on another origin, so a picture, a
 * sound or a script it names beside itself was asked of the AI app and never came. Each is named in full instead. What the
 * page says as it runs is held in a real browser: tests/away.e2e.mjs.
 */
const AT = 'https://t.test/play/pg_1/~v0123456789/', page = (body: string, head = ''): string => `<!doctype html><html><head><base href="${AT}">${head}</head><body>${body}</body></html>`;
const bare = (html: string): string => away(html, AT).replace(/<script data-at=[\s\S]*?<\/script>/, '');

describe('a page played in an AI app\'s message', () => {
  it('names its own files in full, and takes no <base>', () => {
    const out = bare(page('<img src="a/p.webp"><video poster=\'p.jpg\' src=loop.mp4></video><script src="./app.js?v=1&amp;w=2"></script><img srcset="a.png 1x, b.png 2x">'));
    expect(out).not.toContain('<base');
    for (const f of ['a/p.webp', 'p.jpg', 'loop.mp4', 'app.js?v=1&amp;w=2', 'a.png 1x', 'b.png 2x']) expect(out).toContain(AT + f);
  });
  it('names tiffin\'s own files, from the root, in full', () => {
    expect(bare(page('', '<link rel="stylesheet" href="/assets/fonts/pretendard-1.3.9.css">'))).toContain('href="https://t.test/assets/fonts/pretendard-1.3.9.css"');
  });
  it('reads its styles too', () => {
    const out = bare(page('<div style="background:url(b.jpg)">x</div>', '<style>@import "more.css";@font-face{font-family:F;src:url("f.woff2")}.a{mask:url(#m)}</style>'));
    expect(out).toContain(`url("${AT}f.woff2")`); expect(out).toContain(`url(${AT}b.jpg)`); expect(out).toContain(`@import "${AT}more.css"`); expect(out).toContain('url(#m)');
  });
  it('leaves what is whole already, a link the person follows, and the page\'s own words', () => {
    const body = '<img src="https://x.test/a.png"><img src="data:image/gif;base64,R0"><a href="next">n</a><svg><use href="#i"></use></svg><script>var s = \'<img src="k.png">\'; if (a < b) c("url(q.png)");</script><!-- <img src="old.png"> -->';
    expect(bare(page(body))).toContain(body.replace(/ {2}/g, ' '));
  });
  it('sends a module\'s ./ and / home, beside the page\'s own import map', () => {
    const map = (html: string): { imports: Record<string, string> } => JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)![1]!) as { imports: Record<string, string> };
    expect(map(bare(page('<script type="module">import x from "./x.js"</script>'))).imports).toEqual({ './': AT, '/': 'https://t.test/' });
    expect(map(bare(page('<script type="module">import "k"</script>', '<script type="importmap">{"imports":{"k":"./k.js","three":"https://cdn.jsdelivr.net/npm/three"}}</script>'))).imports)
      .toEqual({ './': AT, '/': 'https://t.test/', k: AT + 'k.js', three: 'https://cdn.jsdelivr.net/npm/three' });
    expect(bare(page('<script>1</script>'))).not.toContain('importmap');
  });
  it('puts its script before every other, told where the page\'s files are', () => {
    const out = away(page('', '<script>first()</script>'), AT);
    expect(out.indexOf(`<script data-at="${AT}">`)).toBeGreaterThan(-1);
    expect(out.indexOf('data-at=')).toBeLessThan(out.indexOf('first()'));
  });
  it('is the readable source, minified', () => {
    expect(readFileSync(new URL('../src/play/away.gen.ts', import.meta.url), 'utf8')).toBe(awayModule());
  });
});
