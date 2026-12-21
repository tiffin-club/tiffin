import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { followedFirst, magazinesOf } from '../web/src/magazine.js';

/* The Lounge brings a followed maker's unread works first (owner 12-21, Follow), after the work prepared for the person. */
const page = (id: string, tr: string, made: number, followed?: true) => ({ id, tr, made, title: id, tiffin: tr, ...(followed ? { followed } : {}) });

describe('the Lounge, followed makers first', () => {
  it('moves magazines with an unread followed work up, keeps the lead first and the rest in order', () => {
    const mags = magazinesOf([page('a', 't1', 1), page('b', 't2', 1), page('c', 't3', 1, true), page('d', 't4', 1), page('e', 't5', 1, true)], {}, 'b');
    expect(followedFirst(mags, {}, 'b').map((m) => m.key)).toEqual(['t2', 't3', 't5', 't1', 't4']);
  });
  it("leaves a followed maker's works where they were once they are read", () => {
    const mags = magazinesOf([page('a', 't1', 1), page('c', 't3', 1, true)], { c: 1 });
    expect(followedFirst(mags, { c: 1 }).map((m) => m.key)).toEqual(['t1', 't3']);
  });
  it('is how the Lounge orders its magazines', () => {
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/followedFirst\(magazinesOf\(lounge, readThen\.current, featured\?\.id\), readThen\.current, featured\?\.id\)/);
  });
  it("is one 44 px pill in the maker's head, its state its shape, and a count beside the others once anyone follows", () => {
    const tsx = readFileSync(new URL('../web/src/Maker.tsx', import.meta.url), 'utf8');
    expect(tsx).toMatch(/className="maker-follow tap" type="button" aria-pressed=\{Boolean\(m\.following\)\}/);
    expect(tsx).toMatch(/\{m\.followers > 0 && <><Followers \/><b>\{m\.followers\}<\/b><\/>\}/);
    expect(readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8')).toMatch(/\.maker-follow \{[^}]*height: 44px;/);
  });
});
