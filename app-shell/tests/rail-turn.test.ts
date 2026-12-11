import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * The page's back was reached only through More → Turn over (owner 12-11: never hide the flip in More). The front shows
 * the way over on the rail itself, beside share, and More keeps what is about the page (favorite, report).
 */
// Rail is .tsx, outside the worker's tsconfig: imported at run time, as profile-signedout does.
const { Rail } = (await import(/* @vite-ignore */ new URL('../web/src/Rail.tsx', import.meta.url).href)) as { Rail: (p: Record<string, unknown>) => null };
const page = { id: 'p', title: 'Pit wall', tiffin: 'F1', color: '#123', likes: 0 } as never;
const noop = (): void => undefined;

describe('the way to the back is on the front', () => {
  it('the rail carries a turn-over button, before More', () => {
    const html = renderToStaticMarkup(createElement(Rail, { page, liked: false, onLike: noop, onShare: noop, onMore: noop, onTurn: noop }));
    expect(html).toMatch(/aria-label="Turn over"/);
    expect(html.indexOf('aria-label="Turn over"')).toBeLessThan(html.indexOf('aria-label="More"'));
  });

  it('More no longer carries it', () => {
    const more = readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8');
    expect(more).not.toMatch(/Turn over/);
  });
});
