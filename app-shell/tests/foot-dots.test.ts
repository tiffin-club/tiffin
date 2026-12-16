import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * QA 12-12 (staging, external sign-in): the foot's dots did nothing.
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
  // #569: the whole foot takes the touch now (tests/foot-turn.test.ts); each dot's reach is wider and taller than the 6 px dot.
  it('reach wider and taller than the 6 px dot', () => {
    expect(css).toMatch(/\.info \.dots button \{[^}]*width: var\(--pitch, 24px\); height: 44px/);
  });
});
