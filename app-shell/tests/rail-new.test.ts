import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-13 (#12): from Mine's rail there was no way to start a new tiffin there and then. A + is the rail's last
 * stop, held at its right end however far the disks are swept, and its tap opens the talk on a new tiffin.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const { Tiffins } = (await import(/* @vite-ignore */ new URL('../web/src/Rail.tsx', import.meta.url).href)) as { Tiffins: (p: Record<string, unknown>) => null };
const pages = ['Tide', 'Ferry', 'Wall'].map((tiffin, i) => ({ id: 'pg_' + i, title: tiffin, tiffin, color: '#123', likes: 0 }));

describe('the + at the end of the tiffins rail', () => {
  it('is the rail\'s last button, after every disk', () => {
    const html = renderToStaticMarkup(createElement(Tiffins, { pages, on: 'Tide', onPick: () => undefined, onNew: () => undefined }));
    expect(html).toMatch(/aria-label="Wall"[\s\S]*<\/button><\/div><button[^>]*aria-label="New tiffin"[^>]*>[\s\S]*<\/button><\/nav>$/);
  });
  it('stays at the right end: the disks scroll in their own band beside it (on a wide window it is held at the column\'s foot)', () => {
    expect(css).toMatch(/\.tiffins \.disks \{[^}]*overflow-x: auto;[^}]*touch-action: pan-x;/);
    expect(css).toMatch(/\.tiffins \.new \{ flex: none;/);
    expect(css).toMatch(/html\[data-posture='medium'\] \.tiffins \.new, html\[data-posture='expanded'\] \.tiffins \.new \{[^}]*position: sticky; bottom: 0;/);
  });
  it('opens the talk on a new tiffin: Home, with no tiffin picked over it', () => {
    expect(app).toMatch(/const newTiffin = \(\): void => \{ setBlank\(true\); begin\('home'\); \};/);
    expect(app).toMatch(/<Tiffins [^\n]*onNew=\{newTiffin\} \/>/);
    // The island's last row is the same new tiffin.
    expect(app).toMatch(/<Curtain [^]*onFresh=\{newTiffin\}/);
    expect(app).toMatch(/picked=\{me\?\.person && tab === 'mine' && !blank \? shown : null\}/);
  });
});
