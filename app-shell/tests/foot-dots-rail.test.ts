import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * QA 12-12 (staging, external sign-in): the foot's dots did nothing, and beside the panel the tiffins' rail lay over a page's title
 * and over the gallery's first cards.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const { Info } = (await import(/* @vite-ignore */ new URL('../web/src/Rail.tsx', import.meta.url).href)) as { Info: (p: Record<string, unknown>) => null };
const pages = ['Tide', 'Ferry', 'Wall'].map((title, i) => ({ id: 'pg_' + i, title, tiffin: 'Sea', color: '#123', likes: 0 }));

describe('the dots at the foot are the way to a page', () => {
  it('each is a button with the page it goes to, the one on stage marked', () => {
    const html = renderToStaticMarkup(createElement(Info, { pages, at: 1, onAt: () => undefined }));
    expect(html.match(/<button[^>]*aria-label="Page \d: /g)).toHaveLength(3);
    expect(html).toMatch(/aria-label="Page 2: Ferry" aria-current="true"/);
  });
  it('take the touch the rest of the foot does not, with a reach wider than the 6 px dot', () => {
    expect(css).toMatch(/\.info \.dots button \{[^}]*pointer-events: auto;[^}]*padding: 12px 2px/);
    expect(css).toMatch(/\.info \{[^}]*pointer-events: none/);
  });
});

describe('the tiffins rail does not lie over the page', () => {
  it('beside the panel, the page and the gallery keep to the right of it', () => {
    expect(css).toMatch(/data-posture='expanded'\] \.face:has\(> \.tiffins\) \{ --rail-w: 204px/);
    expect(css).toMatch(/data-posture='medium'\] \.face:has\(> \.tiffins\) \{ --rail-w: 84px/);
    expect(css).toMatch(/\.face:has\(> \.tiffins\) \.pages[^{]*\{ left: var\(--rail-w\)/);
    expect(css).toMatch(/\.face:has\(> \.tiffins\) \.gallery[^{]*\{ padding-left: calc\(var\(--rail-w\)/);
  });
});
