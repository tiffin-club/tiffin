import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { lies, wordsOf } from '../web/src/safe.js';

/*
 * CONTENT_BOUNDARY.md "What the platform owes the page" (review 12-23): what the app draws over a page never lies on the
 * page's own words or controls, and never says its name twice. An empty frame while it loads: empty-frame.test.ts.
 */
const read = (f: string): string => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const caption = { x: 20, y: 760, w: 282, h: 56 };

describe('the rail in Focus', () => {
  it('never comes over the page: it is there once the work is set back, beside it (setback.test.ts)', () => {
    const css = read('web/src/styles.css');
    expect(css).toMatch(/\.app\[data-focus\]:not\(\[data-back\]\) \.rail \{ opacity: 0; visibility: hidden; pointer-events: none;/);
    expect(css).toMatch(/\.app\[data-back\] \.focus-pause\[data-on\], \.focus-pause\[data-on\]:focus-visible \{ opacity: 1;/);
    expect(css).toMatch(/^\.focus-pause \{[^}]*opacity: 0;/m);
  });
});

describe('a Lounge card lies under nothing of the app\'s', () => {
  it('has its name, its maker and its menu under it, never over it', () => {
    const strip = read('web/src/Strip.tsx'), slot = strip.slice(strip.indexOf('<div className="slot"'), strip.indexOf('<div className="work-say">'));
    expect(slot).not.toMatch(/p\.title\}<|p\.maker|card-shade|Passing/);
    expect(strip.slice(strip.indexOf('<div className="work-say">'))).toMatch(/\{p\.title\}[\s\S]*\{p\.maker\.name\}[\s\S]*Actions for/);
    expect(lies(caption, [{ x: 20, y: 740, w: 200, h: 20 }])).toBe(false);
  });
  it('ends at the header, which has a place of its own', () => {
    expect(read('web/src/styles.css')).toMatch(/\.strip::before \{ content: ''; position: sticky; z-index: 4; top: 0; display: block; height: calc\(var\(--safe-top\) \+ var\(--head\)\); background: var\(--deep\); \}/);
  });
  it('takes only boxes of numbers from the page', () => {
    expect(wordsOf([[1, 2, 3, 4], ['1', 2, 3, 4], [Number.NaN, 0, 1, 1], null, [5, 6]], 10, 20)).toEqual([{ x: 11, y: 22, w: 3, h: 4 }]);
    expect(wordsOf('no')).toEqual([]);
  });
});

describe('the bridge tells whether the page says its own name', () => {
  const src = read('src/play/bridge.client.js'), code = src.slice(src.indexOf('  // Where the page\'s words and controls stand'), src.indexOf("  // The app's hold stops the page's own loop too"));
  const told = (title: string, lines: [string, number][], sheet?: string): { at: unknown[]; named: boolean } => {
    const said: { at: unknown[]; named: boolean }[] = [], on: ((e: unknown) => void)[] = [], later: (() => void)[] = [], parent = {};
    const nodes = lines.map(([nodeValue, size], i) => ({ nodeValue, parentElement: { tagName: 'P', size, contains: () => false, checkVisibility: () => true }, y: i * 40 }));
    let i = 0, now: { y: number } = { y: 0 };
    runInNewContext(code, {
      focused: false, pads: [], parent, innerWidth: 390, innerHeight: 844, setTimeout: (f: () => void) => later.push(f), say: (m: never) => said.push(m),
      addEventListener: (t: string, f: (e: unknown) => void) => { if (t === 'message') on.push(f); }, getComputedStyle: (e: { size: number; sheet?: string }) => ({ fontSize: `${e.size}px`, backgroundColor: e.sheet }),
      document: { body: {}, elementFromPoint: () => (sheet ? { contains: () => false, parentElement: null, size: 0, sheet, getBoundingClientRect: () => ({ width: 390, height: 844 }) } : null), querySelectorAll: () => [], createTreeWalker: () => { i = 0; return { nextNode: () => nodes[i++] ?? null }; }, createRange: () => ({ selectNodeContents: (n: { y: number }) => { now = n; }, getClientRects: () => [{ left: 20, top: now.y, right: 220, bottom: now.y + 24, width: 200, height: 24 }] }) },
    });
    for (const f of on) f({ source: parent, data: { tiffin: 'named', title } });
    later[0]?.();
    return said[0]!;
  };
  it('in large type, however it is set', () => {
    expect(told('Ashfall', [['ASHFALL', 24], ['Drag to move', 12]]).named).toBe(true);
    expect(told('Lit Room', [['Lit', 40], ['Room', 40]]).named).toBe(true);
  });
  it('not in small type, nor where it says something else; and tells only places', () => {
    expect(told('Ashfall', [['ashfall settings', 11]]).named).toBe(false);
    const other = told('Lit Room', [['Drag the room to look around', 20]]);
    expect(other.named).toBe(false);
    expect(other.at).toEqual([[20, 0, 200, 24]]);
  });
  it('not what lies under a solid sheet of the page\'s own; a clear one hides nothing', () => {
    expect(told('Ashfall', [['ASHFALL', 24]], 'rgb(10, 10, 10)')).toEqual({ tiffin: 'words', at: [], named: false });
    expect(told('Ashfall', [['ASHFALL', 24]], 'rgba(0, 0, 0, 0)').named).toBe(true);
  });
});

describe('Focus does not say a name the page says', () => {
  const place = async (named: boolean): Promise<string> => {
    const at = '../web/src/Place.js', { Place } = await import(at) as { Place: (p: Record<string, unknown>) => ReactElement };
    return renderToStaticMarkup(createElement(Place as never, { page: { id: 'pg_1', title: 'Ashfall', tiffin: 'Ashfall', subtitle: 'A grapple through a burning keep', maker: { name: 'Kiwon' } }, at: -1, n: 1, prev: null, next: null, onTurn: () => {}, onMaker: () => {}, named } as never) as unknown as ReactElement);
  };
  it('leaves the line and the maker over it, and the name for when the work is set back', async () => {
    expect(await place(false)).not.toContain('data-named');
    const html = await place(true);
    expect(html).toMatch(/^<nav class="place" data-named=""/);
    expect(read('web/src/styles.css')).toMatch(/\.app\[data-focus\]:not\(\[data-back\]\) \.place\[data-named\] b, [^{]*\{ display: none; \}/);
    expect(html).toContain('A grapple through a burning keep');
    expect(html).toContain('@Kiwon');
  });
});
