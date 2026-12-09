import { describe, expect, it } from 'vitest';
import { freshFor, itemKeys, withoutFresh } from '../src/page/fresh.js';

const DAY1 = { asOf: '2026-12-08', items: [{ title: 'A', source: 'https://a.example/1' }, { title: 'B', source: 'https://a.example/2' }] };
const DAY2 = { asOf: '2026-12-09', items: [{ title: 'C', source: 'https://a.example/3' }, ...DAY1.items] };

describe('a fresh item: new in a page since its person last looked', () => {
  it('is known by its source, or by its title where it has none', () => {
    expect(itemKeys(DAY1)).toEqual(['https://a.example/1', 'https://a.example/2']);
    expect(itemKeys({ items: [{ title: 'No source' }, 'x', null] })).toEqual(['No source']);
    expect(itemKeys({ n: 7 })).toEqual([]);
    expect(itemKeys(null)).toEqual([]);
  });

  it('is marked only for someone who looked before: the first look has nothing fresh in it', () => {
    expect(freshFor(DAY2, null)).toEqual(DAY2);
    const marked = freshFor(DAY2, itemKeys(DAY1)) as { items: { fresh?: true }[] };
    expect(marked.items.map((i) => i.fresh)).toEqual([true, undefined, undefined]);
    expect(DAY2.items[0]).not.toHaveProperty('fresh');
    expect(freshFor({ n: 7 }, [])).toEqual({ n: 7 });
  });

  it('is never kept in a page\'s data: an agent that writes it back has it taken off', () => {
    expect(withoutFresh({ asOf: 'x', items: [{ title: 'C', fresh: true }, { title: 'B' }] })).toEqual({ asOf: 'x', items: [{ title: 'C' }, { title: 'B' }] });
    expect(withoutFresh({ n: 7 })).toEqual({ n: 7 });
  });
});
