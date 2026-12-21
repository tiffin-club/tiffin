import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pf = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');

describe('My Tiffins in the profile', () => {
  it('gives every row its mark, so the rows line up as one list (Templates came without one)', () => {
    const group = pf.slice(pf.indexOf('<h2>My Tiffins</h2>'), pf.indexOf('</div>', pf.indexOf('<h2>My Tiffins</h2>')));
    const rows = group.match(/<Row [^\n]*/g) ?? [];
    expect(rows.map((r) => r.match(/label="([^"]+)"/)?.[1])).toEqual(['Mine', 'Favorites', 'Liked', 'Trash', 'Templates']);
    for (const r of rows) expect(r).toMatch(/^<Row icon=\{/);
  });
});
