import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

/*
 * QA 12-13 (Campsite #629): after a reload the page came back on its front and Turn over showed as not turned; the face
 * the person had turned to was lost. The face is kept for this tab (sessionStorage) by the page's id, and a page that comes
 * back on its front is turned once, as it is said; the rail's Turn over shows the face it is on (aria-pressed).
 */
const { keptBack, turnBack } = (await import(/* @vite-ignore */ new URL('../web/src/face.ts', import.meta.url).href)) as {
  keptBack: (kept: string | null, id: string, back: boolean) => string | null;
  turnBack: (kept: string | null, id: string, back: boolean, first: boolean) => boolean;
};

describe('the face a page was turned to is kept across a reload', () => {
  it('a page turned to its back is kept; turned to its front again, forgotten; another page\'s face is left alone', () => {
    expect(keptBack(null, 'pg_a', true)).toBe('pg_a');
    expect(keptBack('pg_a', 'pg_a', false)).toBeNull();
    expect(keptBack('pg_a', 'pg_b', false)).toBe('pg_a');
  });
  it('a page that comes back on its front, kept on its back, is turned once: only on its first word, never after', () => {
    expect(turnBack('pg_a', 'pg_a', false, true)).toBe(true);
    expect(turnBack('pg_a', 'pg_a', false, false)).toBe(false);
    expect(turnBack('pg_a', 'pg_a', true, true)).toBe(false);
    expect(turnBack('pg_b', 'pg_a', false, true)).toBe(false);
    expect(turnBack(null, 'pg_a', false, true)).toBe(false);
  });
});

const { keptFront, standFront } = (await import(/* @vite-ignore */ new URL('../web/src/face.ts', import.meta.url).href)) as {
  keptFront: (kept: string | null, id: string, back: boolean, chose: boolean) => string | null;
  standFront: (kept: string | null, id: string, back: boolean, first: boolean) => 'stay' | 'turn' | null;
};

describe('the front the person chose is kept across a reload (#499)', () => {
  it('kept when the person\'s own turn brought it; forgotten on its back; never kept for a front the page simply plays', () => {
    expect(keptFront(null, 'pg_a', false, true)).toBe('pg_a');
    expect(keptFront(null, 'pg_a', false, false)).toBeNull();
    expect(keptFront('pg_a', 'pg_a', true, false)).toBeNull();
    expect(keptFront('pg_a', 'pg_b', true, true)).toBe('pg_a');
  });
  it('on its first word after a reload it is told to stay, or turned to its front once; never on a later word', () => {
    expect(standFront('pg_a', 'pg_a', false, true)).toBe('stay');
    expect(standFront('pg_a', 'pg_a', true, true)).toBe('turn');
    expect(standFront('pg_a', 'pg_a', false, false)).toBeNull();
    expect(standFront('pg_b', 'pg_a', false, true)).toBeNull();
  });
});

const { Rail } = (await import(/* @vite-ignore */ new URL('../web/src/Rail.tsx', import.meta.url).href)) as { Rail: (p: Record<string, unknown>) => null };
const page = { id: 'p', title: 'Pit wall', tiffin: 'F1', color: '#123', likes: 0 } as never;
const noop = (): void => undefined;

describe('Turn over shows the face the page is on', () => {
  it('pressed on the back, not on the front', () => {
    const on = (turned: boolean): string => renderToStaticMarkup(createElement(Rail, { page, liked: false, onLike: noop, onShare: noop, onMore: noop, onFocus: noop, onTurn: noop, turned }));
    expect(on(true)).toMatch(/aria-label="Turn over"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*aria-label="Turn over"/);
    expect(on(false)).toMatch(/aria-label="Turn over"[^>]*aria-pressed="false"|aria-pressed="false"[^>]*aria-label="Turn over"/);
  });
});
