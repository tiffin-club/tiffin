import { describe, expect, it } from 'vitest';
import { htmlFaults } from '../src/track/character.js';

/*
 * 12-21: claude.ai copies of Explore works were refused at publish for scripts at their own paths. Draw Anything named
 * js/fonts.js, js/core.js and js/ui.js; Good Company named color.js at its root. A page's own file plays at any path it
 * names (#783, src/page/paths.ts), so the gate takes a script at any of those paths too.
 */
const refused = (src: string): boolean => htmlFaults(`<script src="${src}"></script>`, null).some((f) => f.code === 'NOT_GRANTED');

describe('a script that is one of the page\'s own files', () => {
  it('is taken at any path the page names it by, as it plays', () => {
    for (const src of ['js/fonts.js', 'color.js', './color.js', 'assets/js/fonts.js', 'assets/index-a1b2.js', '_astro/page.mjs', 'js/core.js?v=3']) expect(refused(src), src).toBe(false);
  });

  it('is still refused where it climbs out, starts at the root, or is not a script', () => {
    for (const src of ['../x.js', 'js/../../x.js', '/js/fonts.js', '//evil.example/x.js', 'https://evil.example/x.js', '.hidden/x.js', 'js/x.txt', 'data:text/javascript,1']) expect(refused(src), src).toBe(true);
  });
});
