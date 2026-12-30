import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

const { AgentList } = (await import(/* @vite-ignore */ new URL('../web/src/Agents.tsx', import.meta.url).href)) as { AgentList: (p: Record<string, unknown>) => null };
const list = [{ app: 'claude', n: 2, rest: [{ id: 'pg_o', title: 'Older', color: '#444' }], work: { id: 'pg_a', title: 'Storm', color: '#000' }, libs: [{ url: 'https://github.com/a/b', name: 'b' }], branch: { from: { id: 'pg_f', title: 'Rain', color: '#111', maker: 'Bo' }, kids: [{ id: 'pg_k', title: 'Shore', color: '#222', maker: 'Cy' }], n: 1 }, theirs: [{ id: 'pg_k', title: 'Shore', maker: 'Cy', color: '#222' }, { id: 'pg_j', title: 'Cove', maker: 'Di', color: '#333', asked: true }] }];

/** An agent's row: what it took in, what it made, what grew of that, each a press. */
describe('an agent\'s record', () => {
  it('reads in, made, out', () => {
    const h = renderToStaticMarkup(createElement(AgentList, { list, onPlay: () => {}, onLine: () => {} }));
    const at = ['aria-label="Play Rain, Bo"', 'href="https://github.com/a/b"', 'aria-label="Play Storm"', 'aria-label="Play Shore, Cy"'].map((x) => h.indexOf(x));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect(h).toContain('aria-label="Bring in Shore, Cy"');
    expect(h).toMatch(/disabled=""[^>]*aria-label="Asked to bring in Cove, Di"/);
    expect(h).toContain('aria-label="Play Older"');
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
});
