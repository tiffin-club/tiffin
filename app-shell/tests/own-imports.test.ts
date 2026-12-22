import { describe, expect, it } from 'vitest';
import { withOwnImports } from '../src/play/imports.js';
import { pinnedThree, SERVED } from '../src/play/three.js';

const AT = '/play/pg_abc/~key/';
const page = (script: string, head = '') => `<!doctype html><html><head>${head}</head><body><script type="module">${script}</script></body></html>`;
const maps = (h: string) => [...h.matchAll(/<script type="importmap">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]!) as { imports: Record<string, string> });
/** An address as an import map reads it: the longest prefix wins. */
const read = (h: string, path: string) => {
  const i = maps(h)[0]!.imports, k = Object.keys(i).filter((p) => p.endsWith('/') && path.startsWith(p)).sort((a, b) => b.length - a.length)[0];
  return k ? i[k] + path.slice(k.length) : path;
};

/*
 * Owner 2026-12-22: "Six Forces" played in Chromium and stood black on the iPhone. Safari's engine reads import('./x.js')
 * in an inline script from the page's address, /play/<id>, and not from its <base>.
 */
describe('a page imports its own files as it plays, in Safari too', () => {
  it('sends an import read from the page\'s address to its files, and leaves a right one as it is', () => {
    const h = withOwnImports(page(`import('./fx/' + name + '.js')`), AT);
    expect(read(h, '/play/fx/swell.js')).toBe(AT + 'fx/swell.js');
    expect(read(h, AT + 'fx/swell.js')).toBe(AT + 'fx/swell.js');
    expect(read(h, '/play/pg_abc/fx/swell.js')).toBe(AT + 'fx/swell.js');
    expect(h.indexOf('importmap')).toBeLessThan(h.indexOf('type="module"'));
  });

  it('joins the map three.js is named in, and the page\'s own: a document has one', () => {
    const own = '<script type="importmap">{"imports":{"gsap":"https://cdn.jsdelivr.net/npm/gsap@3.15.1/+esm"}}</script>';
    const h = withOwnImports(pinnedThree(page(`import * as T from 'three'; import('./a.js')`, own)), AT);
    expect(maps(h)).toHaveLength(1);
    expect(maps(h)[0]!.imports).toMatchObject({ three: SERVED.core, gsap: 'https://cdn.jsdelivr.net/npm/gsap@3.15.1/+esm', '/play/': AT });
  });

  it('leaves a page that imports nothing as it plays, and a map it cannot read', () => {
    const still = page(`import { a } from './a.js'`);
    expect(withOwnImports(still, AT)).toBe(still);
    const odd = page(`import('./a.js')`, '<script type="importmap">{oops</script>');
    expect(withOwnImports(odd, AT)).toBe(odd);
  });
});
