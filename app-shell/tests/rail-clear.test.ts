import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * QA 12-12 (staging, external sign-in): beside the panel the tiffins' rail lay over a page's title and over the gallery's first cards.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('the tiffins rail does not lie over the page', () => {
  it('beside the panel, the page and the gallery keep to the right of it', () => {
    expect(css).toMatch(/data-posture='expanded'\] \.face:has\(> \.tiffins\) \{ --rail-w: 204px/);
    expect(css).toMatch(/data-posture='medium'\] \.face:has\(> \.tiffins\) \{ --rail-w: 84px/);
    expect(css).toMatch(/\.face:has\(> \.tiffins\) \.pages[^{]*\{ left: var\(--rail-w\)/);
    expect(css).toMatch(/\.face:has\(> \.tiffins\) \.gallery[^{]*\{ padding-left: calc\(var\(--rail-w\)/);
  });
});
