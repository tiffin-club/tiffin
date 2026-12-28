import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { LineNode } from '../web/src/api.js';
import type { Ask, Kept } from '../web/src/asking.js';
import { HELD, LineRow, LineStrip, withHeld } from '../web/src/LineStrip.js';
import { pileIn } from '../web/src/mine-open.js';

/*
 * The line of the work on stage, under it as it stands back (web/src/LineStrip.tsx): what a card says to someone who does not see it, what is
 * done with the version on stage, the place of what is being made of it, and the change that waits for its maker's word.
 */
const day = Date.UTC(2026, 11, 20, 12);
const step = (page: string, version: number | null, col: number, row: number, more: Partial<LineNode> = {}): LineNode => ({ page_id: page, version, handle: version ? `${page}@${version}` : page, title: 'Paper boats', at: day, current: false, by: 'app:claude', changed: null, made_from: null, col, row, ...more });
const line = [step('pg_a', 1, 0, 0), step('pg_a', 2, 1, 0, { words: 'Make the sea calmer', changed: 'Lower waves', kept: true }), step('pg_a', 3, 2, 0, { current: true, changed: 'The boats turn' }), step('pg_b', null, 2, 1, { made_from: 'pg_a@2', maker: 'Ben', current: true })];
const ask = (id: string, state: Ask['state']): Ask => ({ id, words: 'Warmer', state, at: Date.now(), for: 'Claude' } as unknown as Ask);
const strip = (at: string, more: Record<string, unknown> = {}): string => renderToStaticMarkup(createElement(LineStrip, { line: { nodes: line }, at, asks: [], own: true, onStep: () => undefined, onRestore: () => undefined, onKept: () => undefined, ...more }));

describe('the line under the work', () => {
  it('has a card for each version and each work made from one, and the one on stage is the one chosen', () => {
    const html = strip('pg_a@3');
    expect(html.match(/role="radio"/g)).toHaveLength(4);
    expect(html).toMatch(/data-at="pg_a@3"[^>]*aria-checked="true"/); expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Paper boats, 2: Make the sea calmer"'); expect(html).toContain('aria-label="Paper boats, by Ben"');
  });
  it('says under the cards what came with the one on stage, whose it is and when', () => {
    expect(strip('pg_a@2')).toMatch(/<b>Make the sea calmer<\/b><span>Lower waves<\/span>.*Claude · Dec 20/);
    expect(strip('pg_a@3')).toContain('<p><b>The boats turn</b></p>'); expect(strip('pg_a@1')).toContain('<b>Original</b>');
  });
  it('gives an earlier version of their own back to them, kept or copied; the one everyone has is only copied, and someone else’s nothing', () => {
    expect(strip('pg_a@2')).toMatch(/Copy this version for an agent.*aria-pressed="true"[^>]*Keep this version.*Bring back/);
    const now = strip('pg_a@3'); expect(now).toContain('Copy this version for an agent'); expect(now).not.toMatch(/Keep this version|Bring back/);
    expect(strip('pg_b', { own: false })).not.toMatch(/Copy this version|Keep this version|Bring back/);
  });
  it('keeps a place for what is being made of it, which moves once an AI is on it', () => {
    const waits = strip('pg_a@3', { asks: [ask('a1', 'waiting')] }); expect(waits.match(/class="vers-next"/g)).toHaveLength(1); expect(waits).not.toContain('data-on');
    expect(strip('pg_a@3')).not.toContain('vers-next');
  });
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
