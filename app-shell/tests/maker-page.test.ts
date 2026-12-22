import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * A maker's @name page is a gallery, not a feed (owner 2026-12-21, IMG_2690: one landscape card a row, 27 works in 8,800 px,
 * a bare first count, a close button floating over the works). Two portrait tiles a row on a phone, the head one short row
 * that stays, and every count carried by a shape.
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const css = read('../web/src/styles.css');
const rule = (sel: string): string => css.match(new RegExp(`\\n${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? '';

describe("a maker's page", () => {
  it('lays the works two a row on a phone, as portrait tiles', () => {
    const grid = rule('.maker-works');
    const min = Number(grid.match(/minmax\((\d+)px, 1fr\)/)?.[1]);
    expect(min).toBeGreaterThan(0);
    expect(2 * min + 12).toBeLessThanOrEqual(390 - 32);
    expect(3 * min + 24).toBeGreaterThan(390 - 32);
    expect(rule('.maker-works .card')).toMatch(/aspect-ratio: 3 \/ 4;/);
  });
  it('keeps its head in one short row that stays, the close button in it and not over the works', () => {
    expect(rule('.maker-head')).toMatch(/position: sticky;/);
    expect(rule('.maker-close')).not.toMatch(/position: fixed/);
    const tsx = read('../web/src/Maker.tsx');
    expect(tsx).toMatch(/<header className="maker-head">[\s\S]*className="maker-close tap"[\s\S]*<\/header>/);
  });
  it('gives every count a shape, and shows remixes only when there are some', () => {
    const tsx = read('../web/src/Maker.tsx');
    expect(tsx).toMatch(/<Works \/><b>\{m\.pages\.length\}<\/b>/);
    expect(tsx).toMatch(/\{m\.remixes > 0 && <>/);
  });
});
