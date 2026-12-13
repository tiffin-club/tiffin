import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * QA 12-12 (staging, external sign-in): beside the panel the tiffins' rail lay over a page's title and over the gallery's first cards.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('the tiffins rail does not lie over the page', () => {
  it('beside the panel, the page and the gallery keep to the right of it', () => {
    // Owner 12-13 ("왼쪽 레일이 너무 두껍지 않냐?"): the room is the disks' own, 12 + 44 + 12, on every wide window.
    expect(css).toContain("html[data-posture='medium'] .face:has(> .tiffins), html[data-posture='expanded'] .face:has(> .tiffins) { --rail-w: 68px; }");
    expect(css).not.toMatch(/--rail-w: (84|204)px/);
    expect(css).toMatch(/\.face:has\(> \.tiffins\) \.pages[^{]*\{ left: var\(--rail-w\)/);
    expect(css).toMatch(/\.face:has\(> \.tiffins\) \.gallery[^{]*\{ padding-left: calc\(var\(--rail-w\)/);
  });
});
