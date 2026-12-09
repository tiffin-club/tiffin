import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Under the status bar of the iPhone home-screen app (owner 12-09, IMG_2241/2244: the header blurred). iOS 26 looks for
 * a fixed element at the top edge, by hit-testing, to take the bar's colour from; where it finds none it lays a soft
 * blur over the page there, far enough down to take the header with it. The band under the status bar is that
 * element: fixed, solid in the page's colour, and hit-testable (pointer-events none hid it from iOS).
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = (sel: string): string => css.match(new RegExp(`^${sel.replace('.', '\\.')} \\{([^}]*)\\}`, 'm'))?.[1] ?? '';

describe('the band under the status bar', () => {
  it('is a fixed, solid band iOS can find at the top edge', () => {
    const s = rule('.status-strip');
    expect(s).toMatch(/position: fixed/);
    expect(s).toMatch(/top: 0/);
    expect(s).toMatch(/height: env\(safe-area-inset-top/);
    expect(s).toMatch(/background-color: inherit/);
    expect(s).not.toMatch(/pointer-events: none/);
  });
});

/*
 * The fog over the top of a light page (owner 12-09, "still blurred, like fog"). Campsite's final fix, after #126, #135
 * and #162: nothing of the app washes the top of the work (its 130 px dark gradient read as a grey haze on a light page),
 * the controls up there carry their own dark disc instead, and the browser's own bar (theme-color) takes the same colour
 * as the band under the status bar (tone.ts there).
 */
const header = readFileSync(new URL('../web/src/Header.tsx', import.meta.url), 'utf8');

describe('the top of a page', () => {
  it('has no wash of the app over it', () => {
    expect(header).not.toMatch(/className="shade"/);
    expect(rule('.shade')).toBe('');
  });
  it('keeps the header readable on a light page: each control on its own dark disc', () => {
    expect(rule('.header .mark')).toMatch(/background: rgba\(12, 13, 16/);
    expect(rule('.header .round')).toMatch(/background: rgba\(12, 13, 16/);
  });
  it('gives the browser bar the colour the page shows at its top', async () => {
    const { paintTop } = await import('../web/src/top.js');
    let theme = '#0f0f10';
    const meta = { setAttribute: (_: string, v: string) => { theme = v; } };
    const doc = { body: {}, querySelector: () => meta };
    paintTop(doc, () => 'rgb(243, 238, 230)');
    expect(theme).toBe('rgb(243, 238, 230)');
  });
});

describe('the band under the profile', () => {
  it('carries the profile’s deep colour, not the page’s tone behind it', () => {
    expect(css).toMatch(/body\[data-profile\] \{ background: var\(--deep\); \}/);
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/toggleAttribute\('data-profile', profile\)/);
  });
});

/*
 * The blur that stays (owner 12-09, IMG_2258/2260: the "tiffin" mark and the profile's title soft, strongest at the top).
 * Campsite #124 measured it: iOS 26 blurs under a wide, transparent box at the top as if it were a toolbar. The band's
 * colour cannot help that; the boxes are zero tall and what they hold hangs from them.
 */
describe('no wide transparent box at the top edge', () => {
  for (const sel of ['.header', '.curtain-top', '.pf-head']) {
    it(`${sel} is zero tall`, () => {
      expect(rule(sel)).toMatch(/height: 0;/);
    });
  }
  it('what hangs from them keeps its height', () => {
    expect(css).toMatch(/^\.header > \* \{[^}]*height: 44px/m);
    expect(css).toMatch(/^\.curtain-top > \* \{ height: 44px; \}/m);
  });
});

/*
 * Full-bleed under the status bar (owner 12-09, IMG_2271: a light band and a blur over the weather page's dark sky). The
 * band is only as good as the colour it is told: it takes the page's own colour the moment the page is on stage, and the
 * bridge refines that from what it sees at the top. The bridge never answers "white" for what it could not find: that
 * painted a pale band over a dark page.
 */
const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');

describe('the band carries the page, edge to edge', () => {
  it('starts from the page\u2019s own colour as it comes on stage', () => {
    expect(pages).toMatch(/useEffect\(\(\) => \{ if \(current\) onTone\?\.\(current\.color\); \}, \[current\?\.id\]\)/);
  });
  it('says nothing, not white, when the bridge finds no colour at the top', () => {
    expect(bridge).not.toMatch(/return "rgb\(255, 255, 255\)"/);
    expect(bridge).toMatch(/if \(c\) \{ told = c;|if \(!c\) return;/);
  });
});
