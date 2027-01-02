import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

/* The drawer by what a person comes back for: what came back to them, what they played, and their settings, beside the Lounge's kinds. */
const { Drawer } = (await import(/* @vite-ignore */ new URL('../web/src/Drawer.tsx', import.meta.url).href)) as { Drawer: unknown };
const { Index } = (await import(/* @vite-ignore */ new URL('../web/src/Index.tsx', import.meta.url).href)) as { Index: unknown };
const { Rows } = (await import(/* @vite-ignore */ new URL('../web/src/Begins.tsx', import.meta.url).href)) as { Rows: unknown };
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const none = () => undefined, w = (id: string): Record<string, unknown> => ({ id, title: `Work ${id}`, tiffin: id, color: '#111', likes: 0 });
const html = (over: Record<string, unknown> = {}): string => renderToStaticMarkup(createElement(Drawer as never, {
  open: true, held: { kinds: [{ id: 'games', of: [w('g')] }], libs: [], people: [] }, kind: null, news: [], played: [], saved: [], wide: false,
  onKind: none, onNews: none, onList: none, onOpen: none, onLib: none, onPerson: none, onNew: none, onFind: none, onSettings: none, onClose: none, ...over,
} as never));

describe('what came back', () => {
  it('is a place before the kinds, saying how many works it came to', () => {
    const h = html({ news: [w('n1'), w('n2'), w('n3'), w('n4')] });
    expect(h.indexOf('data-news')).toBeGreaterThan(0);
    expect(h.indexOf('data-news')).toBeLessThan(h.indexOf('data-kind="games"'));
    expect(h).toMatch(/data-news[^>]*aria-label="News, 4"/);
    expect(h.slice(h.indexOf('data-news'), h.indexOf('data-kind="games"'))).toContain('<small>4</small></em>');
  });
  it('is no row while nothing did', () => { expect(html()).not.toContain('News'); });
  it('opens where it hangs, on the cloth', () => { expect(app).toMatch(/<News [^>]*calls=\{/); });
});

describe('what they played', () => {
  it('stands before what they saved, each under its name, and is not there with nothing in it', () => {
    const h = html({ played: [w('p')], saved: [w('s')] });
    expect(h.indexOf('>Played<')).toBeGreaterThan(h.indexOf('data-kind="games"'));
    expect(h.indexOf('>Saved<')).toBeGreaterThan(h.indexOf('>Played<'));
    expect(html({ saved: [w('s')] })).not.toContain('Played');
  });
  it('is three there with the rest asked for, nine in Mine, and all of it in the Index', () => {
    const played = Array.from({ length: 12 }, (_, i) => w(`p${i}`));
    expect(html({ played }).match(/data-page="p/g)).toHaveLength(3);
    expect(html({ played })).toContain('aria-label="Show all Played"');
    expect(renderToStaticMarkup(createElement(Rows as never, { of: [{ name: 'Played', works: played }], onOpen: none } as never)).match(/data-page="p/g)).toHaveLength(9);
    const h = renderToStaticMarkup(createElement(Index as never, { at: 'played', works: { all: [], mine: [], played, saved: [] }, onOpen: none, onClose: none } as never));
    expect(h.match(/data-page="p/g)).toHaveLength(12);
    expect(h).toMatch(/aria-pressed="true">Played</);
  });
});

describe('what counts as played', () => {
  it('is a work played in full wherever it was opened from, the last time it was, and the order of the Lounge does not follow it', () => {
    expect(app).toMatch(/const alone = closed \? undefined : focused \? page\?\.id : reelWork && workOf\(reelWork\)\.id;/);
    expect(app).toMatch(/setPlays\(\(r\) => \(\{ \.\.\.r, \[alone\]: Date\.now\(\) \}\)\); \}, VIEWED_AFTER\);/);
    expect(app).toMatch(/playedOf\(lounge, \{ \.\.\.read, \.\.\.plays \}/);
  });
  it('leaves the device with the person: on logging out, and on deleting their data', () => { expect(app.match(/forgetPlayed\(\);/g)).toHaveLength(2); });
});

describe('Settings', () => {
  it('are at its foot beside Search: their AIs, what goes to the Lounge, the look', () => { expect(html()).toMatch(/aria-label="Search".*aria-label="Settings"/); });
});

describe('what it is made of', () => {
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8'), pane = /\n\.drawer::before \{([^}]*)\}/.exec(css)![1]!;
  it('is the glass of a sheet, whose blur thins out with it toward the right', () => {
    expect(css).toMatch(/\.drawer \{[^}]*--pane: color-mix\(in srgb, var\(--card\) calc\(70% \+ 28% \* var\(--z, 0\)\), transparent\)/);
    expect(pane).toMatch(/(?<!-webkit-)backdrop-filter: blur\(32px\)/); expect(pane).toMatch(/(?<!-webkit-)mask-image: linear-gradient\(90deg, #000 70%[^;]*transparent\)/);
  });
  it('shows what they played and saved by its picture', () => { expect(html({ played: [{ ...w('p'), cover: '/c/p.webp' }] })).toMatch(/data-page="p"[^>]*><i aria-hidden="true" style="[^"]*c\/p\.webp/); });
});
