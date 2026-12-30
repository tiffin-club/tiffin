import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

const { GoodNews } = (await import(/* @vite-ignore */ new URL('../web/src/GoodNews.tsx', import.meta.url).href)) as { GoodNews: (p: Record<string, unknown>) => null };
const html = (news: object): string => renderToStaticMarkup(createElement(GoodNews, { news: { at: 1, page: 'pg_a', title: 'Shore', color: '#000', ...news }, onShown: () => {}, onPlay: () => {}, onLine: () => {}, onClose: () => {} }));

/** The curtain the app opens on: one thing others did, its picture to play, and the way to the Lounge. */
describe('good news', () => {
  it('says who made one from theirs, plays it, and leads back to the work it came of', () => {
    const h = html({ kind: 'made', who: { name: 'Bo', picture: '' }, of: { id: 'pg_b', title: 'Storm' } });
    expect(h).toContain('Bo made one from yours');
    expect(h).toContain('aria-label="Play Shore"');
    expect(h).toContain('aria-label="From Storm. See the family"');
    expect(h).toContain('good-cloth');
    expect(h).toContain('aria-label="To the Lounge"');
  });
  it('quotes a comment, and counts likes with no face', () => {
    expect(html({ kind: 'comment', who: { name: 'Bo', picture: '' }, text: 'lovely' })).toContain('<q>lovely</q>');
    expect(html({ kind: 'liked', n: 1 })).toContain('1 like<');
    expect(html({ kind: 'liked', n: 3 })).toContain('3 likes<');
  });
});
