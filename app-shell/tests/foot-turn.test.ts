import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { footStep, pitchOf } from '../web/src/foot.js';

/*
 * #569: a page that claims the finger (a canvas, a game) left one way to the next page, a 10 by 30 px dot. The whole foot is
 * the line of pages now: a sweep along it, an arrow at each end and each dot turn the page the way a key does; a page that
 * claims its drags gets a thin edge the app keeps on each side; in focus neither is there.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const { Info } = (await import(/* @vite-ignore */ new URL('../web/src/Rail.tsx', import.meta.url).href)) as { Info: (p: Record<string, unknown>) => null };
const three = ['Tide', 'Ferry', 'Wall'].map((title, i) => ({ id: 'pg_' + i, title, tiffin: 'Sea', color: '#123', likes: 0 }));

describe('a sweep along the foot', () => {
  it('to the left goes on, to the right goes back, past a fifth of the foot or fast enough', () => {
    expect(footStep({ dx: -60 }, 286)).toBe(1);
    expect(footStep({ dx: 60 }, 286)).toBe(-1);
    expect(footStep({ dx: -40 }, 286)).toBe(0);
    expect(footStep({ dx: -10, v: -.5 }, 286)).toBe(1);
  });
  it('up and down along the foot turn nothing', () => expect(footStep({ dy: -200 }, 286)).toBe(0));
});

describe('the dots and arrows at the foot', () => {
  it('each dot reaches 24 px along the foot when there is room, never under 8, and past that the foot says n / N', () => {
    expect(pitchOf(286, 3)).toBe(24);
    expect(pitchOf(286, 14)).toBeCloseTo(206 / 14);
    expect(pitchOf(286, 25)).toBe(8.24);
    expect(pitchOf(286, 26)).toBeNull();
    const html = renderToStaticMarkup(createElement(Info, { pages: Array.from({ length: 30 }, (_, i) => ({ ...three[0], id: 'pg_' + i })), at: 4 }));
    expect(html).toContain('5 / 30');
  });
  it('an arrow at each end, a 40 by 44 reach, whenever there is more than one page', () => {
    const html = renderToStaticMarkup(createElement(Info, { pages: three, at: 1 }));
    expect(html).toMatch(/aria-label="Previous page"/);
    expect(html).toMatch(/aria-label="Next page"/);
    expect(renderToStaticMarkup(createElement(Info, { pages: three.slice(0, 1), at: 0 }))).not.toMatch(/Next page/);
    expect(css).toMatch(/\.info \.arrow \{[^}]*width: 40px; height: 44px/);
    expect(css).toMatch(/\.info \.dots button \{[^}]*width: var\(--pitch, 24px\); height: 44px/);
  });
  it('the foot takes the touch, and a dot, an arrow or a sweep goes the way a key turns, never straight to a page', () => {
    expect(css).toMatch(/^\.info \{[^}]*touch-action: none/m);
    expect(css).not.toMatch(/^\.info \{[^}]*pointer-events: none/m);
    expect(app).toMatch(/onAt=\{on \? \(i\) => hands\.current\[sl\]\.current\?\.to\(i\)/);
    expect(app).toMatch(/onTurn=\{on \? \(s\) => hands\.current\[sl\]\.current\?\.key\(s\)/);
    expect(pages).toMatch(/hand\.current = \{ key, to:/);
  });
});

describe('a page that claims its drags', () => {
  it('says so with each touch, and the bridge keeps the drag the page claimed', () => {
    expect(bridge).toMatch(/say\(\{ tiffin: "touch", kit: !!window\.tiffinKit, claimed: claimed \}\)/);
    expect(bridge).toMatch(/if \(axis === "keep"\) \{\s*if \(e\.cancelable\) e\.preventDefault\(\);\s*return;/);
  });
  it('gets an edge the app keeps on each side, above the paper leaves, never in focus or under a sheet', () => {
    expect(pages).toMatch(/\{hard && !focus && !covered && \(\['left', 'right'\] as const\)\.map/);
    expect(pages).toMatch(/useEffect\(\(\) => \{ setHard\(false\); \}, \[current\?\.id, focus\]\);/);
    expect(css).toMatch(/\.pages \.edge \{[^}]*z-index: 20;[^}]*width: 16px; touch-action: none/);
  });
});
