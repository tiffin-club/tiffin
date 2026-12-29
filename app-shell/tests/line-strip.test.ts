import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { LineNode } from '../web/src/api.js';
import type { Kept } from '../web/src/asking.js';
import { HELD, LineRow, withHeld } from '../web/src/LineStrip.js';
import { pileIn } from '../web/src/mine-open.js';

/* The line of a work (web/src/LineStrip.tsx): at rest in Details, and the change that waits for its maker's word. */
const day = Date.UTC(2026, 11, 20, 12);
const step = (page: string, version: number | null, col: number, row: number, more: Partial<LineNode> = {}): LineNode => ({ page_id: page, version, handle: version ? `${page}@${version}` : page, title: 'Paper boats', at: day, current: false, by: 'app:claude', changed: null, made_from: null, col, row, ...more });
const line = [step('pg_a', 1, 0, 0), step('pg_a', 2, 1, 0, { words: 'Make the sea calmer', changed: 'Lower waves', kept: true }), step('pg_a', 3, 2, 0, { current: true, changed: 'The boats turn' }), step('pg_b', null, 2, 1, { made_from: 'pg_a@2', maker: 'Ben', current: true })];

describe('the line in Details', () => {
  it('is at rest in Details, whole a button', () => {
    expect(renderToStaticMarkup(createElement(LineRow, { line: { at: 'pg_a@3', nodes: line, more: 0 }, onOpen: () => undefined }))).toMatch(/^<button class="ln-row tap" type="button" aria-label="The line of this work, 4 steps">/);
  });
});

describe('a change that waits for its maker’s word', () => {
  const held: Kept = { change: 'c1', said: 'Warmer', app: 'claude', before: 3, ready: true };
  it('stands after the version everyone has, as no version yet', () => {
    const with1 = withHeld(line, 'pg_a', held), last = with1.at(-1)!;
    expect([with1.length, last.handle, last.version, last.col, last.row, last.changed, last.current]).toEqual([5, HELD, null, 3, 0, 'Warmer', false]);
  });
  it('is not there with nothing waiting, or in a line the page is not in', () => {
    expect(withHeld(line, 'pg_a', null)).toBe(line); expect(withHeld(line, 'pg_z', held)).toBe(line);
  });
});

describe('the cards on the rail, for a page of theirs', () => {
  it('are the page on the last other step of its line, and none for a page that has only itself', () => {
    expect(pileIn({ color: '#123', cover: '/now.jpg' }, { nodes: line })).toEqual({ n: 3, of: [{ color: '#123', cover: '/now.jpg' }, { color: '#123' }] });
    expect(pileIn({ color: '#123' }, { nodes: [line[2]!] })).toBeUndefined(); expect(pileIn({ color: '#123' }, null)).toBeUndefined();
  });
});
