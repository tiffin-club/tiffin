import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Line, PageInfo } from '../web/src/api.js';
import { besideIt, leadOf, playedOf } from '../web/src/begins.js';

/* Mine with nothing of the person's own in it: a work of the Lounge to make theirs from, and what they played. */
const w = (id: string, over: Partial<PageInfo> = {}): PageInfo => ({ id, title: id, tiffin: id, color: '#111', likes: 0, cover: `/${id}.jpg`, spins: true, ...over });
const pile = (n: number): PageInfo['pile'] => ({ n, of: [] });
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('the work an empty Mine begins with', () => {
  it('is the one most was made from, of those open to spin-offs, with a picture', () => {
    expect(leadOf([w('a'), w('b', { pile: pile(2) }), w('c', { pile: pile(9), spins: undefined }), w('d', { pile: pile(5), cover: undefined }), w('e', { pile: pile(4) })])?.id).toBe('e');
  });
  it('is the first of them where nothing was made from any, and none where none is open', () => {
    expect(leadOf([w('x', { spins: undefined }), w('a'), w('b')])?.id).toBe('a');
    expect(leadOf([w('x', { spins: undefined })])).toBeNull();
    expect(leadOf([])).toBeNull();
  });
  it('is the first of its line, not one made from it that came to the Lounge later', () => {
    const later = w('b', { pile: { n: 3, root: 'a', of: [] } });
    expect(leadOf([later, w('a', { pile: pile(3) })])?.id).toBe('a');
    expect(leadOf([later, w('a', { pile: pile(3), spins: undefined })])?.id).toBe('b');
  });
  it('leads to no work somebody pays for', () => {
    expect(leadOf([w('a', { paid: 'Somebody' } as Partial<PageInfo>), w('b')])?.id).toBe('b');
  });
});

describe('the others of its line, to begin from instead', () => {
  const n = (page_id: string, version: number, current: boolean): Line['nodes'][number] => ({ page_id, version, handle: `${page_id}@${version}`, title: page_id, at: 1, current, changed: null, made_from: null, col: 0, row: 0 });
  const line: Line = { at: null, more: 0, nodes: [n('a', 1, false), n('a', 2, true), n('b', 1, true), n('c', 1, true), n('shut', 1, true), n('elsewhere', 1, true)] };
  it('are works of the Lounge open to spin-offs, each once, the lead before them', () => {
    expect(besideIt(w('a'), line, [w('c'), w('b'), w('a'), w('shut', { spins: undefined })]).map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });
  it('are the lead alone until its line has come', () => {
    expect(besideIt(w('a'), null, [w('a'), w('b')]).map((p) => p.id)).toEqual(['a']);
  });
});

describe('Played', () => {
  it('is the works of others they played, the latest first, nine at the most', () => {
    const lounge = Array.from({ length: 12 }, (_, i) => w(`p${i}`)), read = Object.fromEntries(lounge.slice(1).map((p, i) => [p.id, i + 1]));
    expect(playedOf(lounge, read, new Set(['p11'])).map((p) => p.id)).toEqual(['p10', 'p9', 'p8', 'p7', 'p6', 'p5', 'p4', 'p3', 'p2']);
    expect(playedOf(lounge, {}, new Set())).toEqual([]);
  });
});

describe('where it stands', () => {
  it('has the + on the line of the glass on a wide screen, with nothing to look for beside it', () => {
    const wide = css.slice(css.indexOf('.mshop { display: grid;'));
    expect(wide).toMatch(/\n {2}\.mup \{ top: calc\(max\(var\(--safe-top\), 28px\) \+ 4px\); right: 164px; \}/);
  });
  it('gives every small picture a press of 44 px', () => {
    expect(css).toMatch(/^\.beg-line button \{[^}]*width: 44px; height: 56px;/m);
  });
});
