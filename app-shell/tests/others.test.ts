import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const { Others } = (await import(/* @vite-ignore */ new URL('../web/src/Others.tsx', import.meta.url).href)) as { Others: (p: Record<string, unknown>) => null };
const work = (id: string, title: string, name: string) => ({ id, title, tiffin: '', color: '#123', likes: 0, maker: { name, picture: '' } });
const row = (key: string, name: string, works: unknown[]) => ({ key, name, works, go: () => {}, onPlay: () => {} });
const draw = (rows: unknown[], made: unknown[] = []) => renderToStaticMarkup(createElement(Others, { rows, made, onYours: () => {} }));

describe('what of others stands in Mine', () => {
  const made = [{ id: 'pg_b', title: 'Shore', maker: 'Cy', color: '#1', of: { id: 'pg_a', title: 'Storm' } }, { id: 'pg_c', title: 'Cove', maker: 'Di', color: '#1', of: { id: 'pg_a', title: 'Storm' }, asked: true }, { id: 'pg_d', title: 'Quay', maker: 'Di', color: '#1', of: { id: 'pg_a', title: 'Storm' }, brought: true }];
  it('what was made from theirs comes first, each a press that plays it and one that brings it in', () => {
    const h = draw([row('of:yours', 'Made from yours', [work('pg_b', 'Shore', 'Cy'), work('pg_c', 'Cove', 'Di'), work('pg_d', 'Quay', 'Di')]), row('of:others', 'From others', [work('pg_e', 'Owl', 'Ed')])], made);
    expect(h.indexOf('Made from yours')).toBeLessThan(h.indexOf('From others'));
    for (const l of ['Shore, Cy', 'Bring in Shore, Cy', 'Brought in Quay, play Storm', 'Owl, Ed']) expect(h).toContain(`aria-label="${l}"`);
    expect(h).toMatch(/disabled=""[^>]*aria-label="Asked to bring in Cove, Di"/);
    expect(h).not.toContain('Bring in Owl');
  });
  it('says as many as its name opens, and a row with nothing in it is not there', () => {
    expect(draw([row('of:yours', 'Made from yours', []), row('of:others', 'From others', [work('pg_e', 'Owl', 'Ed'), work('pg_f', 'Fox', 'Ed')])])).toMatch(/aria-label="From others, 2"/);
    expect(draw([row('of:yours', 'Made from yours', [])])).toBe('');
  });
  it('Settings holds what is set, and no works', () => {
    const tsx = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
    expect(tsx).not.toMatch(/Favorites|Liked|onPlayed|<Agents/);
  });
});
