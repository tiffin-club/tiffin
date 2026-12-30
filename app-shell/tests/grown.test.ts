import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

const { Grown } = (await import(/* @vite-ignore */ new URL('../web/src/Grown.tsx', import.meta.url).href)) as { Grown: (p: Record<string, unknown>) => null };
const twig = (id: string, title: string) => ({ id, title, color: '#000', maker: 'Bo' });
const html = (n: number, still = false): string => renderToStaticMarkup(createElement(Grown, { of: 'Storm', still, onPlay: () => {}, onAll: () => {}, branch: { n, kids: [{ ...twig('pg_a', 'Shore'), next: twig('pg_b', 'Sand') }, twig('pg_c', 'Snow')] } }));

/** What grew of a work stands under it in the Lounge, every picture a way to play, the rest behind their number. */
describe('the branch under a work', () => {
  it('draws each work made from it, and the one made from that, as a press that plays', () => {
    expect([...html(3).matchAll(/aria-label="(Play [^"]+)"/g)].map((m) => m[1])).toEqual(['Play Shore, Bo', 'Play Sand, Bo', 'Play Snow, Bo']);
    expect(html(3)).not.toContain('more');
  });
  it('says how many are past the ones drawn, and takes no key while covered', () => {
    expect(html(9)).toContain('>6 more<');
    expect(html(9, true).match(/tabindex="-1"/g)).toHaveLength(4);
  });
});
