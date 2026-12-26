import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { lies, RAIL_UP_MAX, railAt, wordsOf } from '../web/src/safe.js';

/*
 * CONTENT_BOUNDARY.md "What the platform owes the page" (review 12-23): what the app draws over a page never lies on the
 * page's own words or controls, and never says its name twice. An empty frame while it loads: empty-frame.test.ts.
 */
const read = (f: string): string => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const rail = { x: 330, y: 530, w: 48, h: 240 }, caption = { x: 20, y: 760, w: 282, h: 56 };

describe('the rail in Focus stands clear of the page\'s controls', () => {
  it('stays while nothing is under it, and stands above what is', () => {
    expect(railAt(rail, [{ x: 20, y: 600, w: 200, h: 40 }])).toEqual({ up: 0, over: false });
    const under = { x: 300, y: 720, w: 80, h: 44 }, to = railAt(rail, [under]);
    expect(to.over).toBe(false);
    expect(rail.y - to.up + rail.h).toBeLessThan(under.y);
    expect(to.up).toBeLessThanOrEqual(RAIL_UP_MAX);
  });
  it('where nowhere is free it keeps its place, on a ground of its own', () => {
    expect(railAt(rail, Array.from({ length: 30 }, (_, i) => ({ x: 20, y: 200 + i * 20, w: 350, h: 18 })))).toEqual({ up: 0, over: true });
    expect(read('web/src/styles.css')).toMatch(/:is\(\.rail\[data-over\], \.app:not\(\[data-focus\]\) \.rail\) \{[^}]*background:/);
  });
});

describe('the rail that could only stand on the page\'s own controls', () => {
  it('waits for the tap that calls it: as a work opens, what it is and who made it is enough', () => {
    const app = read('web/src/App.tsx');
    expect(app).toMatch(/onTap=\{\(touch\) => \{ setBegun\(playing\.current\); setCalled\(true\);/);
    expect(app).toMatch(/useEffect\(\(\) => \{ setCalled\(false\); \}, \[focus, page\?\.tr\]\)/);
    expect(read('web/src/styles.css')).toMatch(/\.app\[data-focus\]:not\(\[data-called\]\) \.rail\[data-over\]:not\(:focus-within\) \{ opacity: 0; pointer-events: none; \}/);
    // The pause button too (owner 12-25: the page has the whole width, so its top right corner may hold the page's words).
    expect(read('web/src/Pages.tsx')).toMatch(/halt\.style\.setProperty\('--pause-down', to\.down \+ 'px'\); halt\.toggleAttribute\('data-over', to\.over\);/);
    expect(read('web/src/styles.css')).toMatch(/^\.focus-pause \{[^}]*translate: 0 var\(--pause-down, 0px\);/m);
    expect(read('web/src/styles.css')).toMatch(/\.app\[data-focus\]:not\(\[data-called\]\) \.focus-pause\[data-over\]:not\(:focus-visible\) \{ opacity: 0; pointer-events: none; \}/);
  });
});

describe('a Lounge card lies under nothing of the app\'s', () => {
  it('has its name, its maker and its menu under it, never over it', () => {
    const strip = read('web/src/Strip.tsx'), slot = strip.slice(strip.indexOf('<div className="slot"'), strip.indexOf('<div className="work-say">'));
    expect(slot).not.toMatch(/p\.title\}<|p\.maker|card-shade|Walker/);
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
  it('leaves the line and the maker', async () => {
    expect(await place(false)).toContain('<b>Ashfall</b>');
    const html = await place(true);
    expect(html).not.toContain('<b>');
    expect(html).toContain('A grapple through a burning keep');
    expect(html).toContain('@Kiwon');
  });
});
