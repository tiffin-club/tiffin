import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Out of focus the stage is a box (safe.ts): the header, the foot and the rail lie round it, none over a page. Push turns
 * pose a tiffin's neighbours a screen above and below the page; with the box shorter than the screen, the next page
 * showed under the foot and the name sat over it (staging 12-13, 390x844: the next page's top at 686 of 844). The box
 * clips what lies outside it, whichever turn; focus keeps the whole screen and the turn as it was.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('the stage box', () => {
  it('clips the pages posed outside it, for every turn, out of focus', () => {
    const rule = css.match(/^\.app:not\(\[data-focus\]\) \.pages \{([^}]*)\}/m)?.[1] ?? '';
    expect(rule).toMatch(/overflow: hidden/);
  });
});
