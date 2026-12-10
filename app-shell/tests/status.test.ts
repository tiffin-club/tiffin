import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isSolid } from '../web/src/top.js';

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
  // The header's readability on a light page is now by colour, not by a disc: see "controls over a page carry no disc".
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
 * The band does not follow the page (owner 12-10: its colour kept changing, and iOS's tint over it with it). It is one
 * colour, the app's ground, and the page plays below it: the pages' box starts where the status bar ends, so nothing
 * of a page ever sits under iOS's blur. The bridge still tells the page's tone, for the header's ink alone.
 */
const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('the band is one colour, and the page plays below it', () => {
  it('html and body wear the ground, never a page\u2019s tone', () => {
    expect(css).not.toMatch(/--tone/);
    expect(app).not.toMatch(/--tone/);
    expect(css).toMatch(/^html, body \{ background: var\(--deep\); \}/m);
  });
  it('starts the pages where the status bar ends', () => {
    expect(rule('.pages')).toMatch(/inset: env\(safe-area-inset-top, 0px\) 0 0 0/);
  });
  it('says nothing, not white, when the bridge finds no colour at the top', () => {
    expect(bridge).not.toMatch(/return "rgb\(255, 255, 255\)"/);
    expect(bridge).toMatch(/function say2\(c, again\) \{ if \(c && /);
  });
});

/*
 * The band's colour at a gradient page (owner 12-10, IMG_2289: a lighter haze over the top of a dark radial cover). A
 * gradient's first colour is not its top: a radial's is the centre, a linear pointing up starts at the bottom.
 */
describe('the top colour of a gradient page', () => {
  const src = bridge.match(/\/\/ gradientTop:start\n([\s\S]*?)\/\/ gradientTop:end/)![1]!;
  const top = new Function(`${src}; return gradientTop;`)() as (img: string) => string;
  it('is a radial gradient’s edge, not its centre', () => {
    expect(top('radial-gradient(circle at 50% 30%, rgb(40, 90, 120), rgb(8, 14, 24))')).toBe('rgb(8, 14, 24)');
  });
  it('is a linear gradient’s start going down, its end going up', () => {
    expect(top('linear-gradient(rgb(1, 2, 3), rgb(9, 9, 9))')).toBe('rgb(1, 2, 3)');
    expect(top('linear-gradient(to bottom, rgb(1, 2, 3), rgb(9, 9, 9))')).toBe('rgb(1, 2, 3)');
    expect(top('linear-gradient(0deg, rgb(1, 2, 3), rgb(9, 9, 9))')).toBe('rgb(9, 9, 9)');
    expect(top('linear-gradient(to top, rgb(1, 2, 3), rgb(9, 9, 9))')).toBe('rgb(9, 9, 9)');
  });
  it('skips a transparent stop and finds no colour in no gradient', () => {
    expect(top('linear-gradient(rgba(0, 0, 0, 0), rgb(5, 6, 7))')).toBe('rgb(5, 6, 7)');
    expect(top('none')).toBe('');
  });
});

/*
 * Bare controls (owner 12-10: the dark look "floats": every control sat on its own disc). What sits over a page has no
 * background of its own; it is white, and dark on a light page (data-light-page, from the page's tone).
 */
describe('controls over a page carry no disc', () => {
  it('the header’s mark and buttons, and the rail’s, have no background', () => {
    for (const sel of ['.header .mark', '.header .round', '.rail button']) expect(rule(sel), sel).not.toMatch(/background/);
  });
  it('turn dark on a light page', () => {
    expect(css).toMatch(/:root\[data-light-page\] \.header \.round \{ color: #1c1c1e; \}/);
    expect(css).toMatch(/:root\[data-light-page\] \.rail button \{ color: #1c1c1e; \}/);
    expect(css).toMatch(/:root\[data-light-page\] \.header \.mark img \{ filter: invert\(1\); \}/);
  });
});

/*
 * The first seconds (owner 12-10, Hermes on staging, device recording): the phone's home screen showed through behind the status
 * bar. A page's colour that is transparent painted html and body clear; only a solid colour may stand there.
 */
describe('the colour under the status bar is always solid', () => {
  it('refuses a transparent colour and keeps an opaque one', () => {
    for (const c of ['', 'transparent', 'rgba(0, 0, 0, 0)', 'rgba(10, 20, 30, .5)', 'rgba(10 20 30 / 0)']) expect(isSolid(c), c).toBe(false);
    for (const c of ['#0f0f10', 'rgb(8, 14, 24)', 'rgba(8, 14, 24, 1)']) expect(isSolid(c), c).toBe(true);
  });
  it('is checked where a page\u2019s colour is taken', () => {
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/if \(!isSolid\(c\)\) return;\n\s*document\.documentElement\.toggleAttribute\('data-light-page'/);
  });
});

describe('the band does not take a colour from a layer still fading', () => {
  it('skips an element whose opacity is below solid when the bridge reads the top colour', () => {
    expect(bridge).toMatch(/function settled\(e\)/);
    expect(bridge).toMatch(/!shown\(all\[i\]\) \|\| !settled\(all\[i\]\)/);
  });
});

/*
 * A page that paints its top with a picture states no colour in CSS (owner 12-10, a knitted page in the light look: the band
 * stayed the app's light grey over a navy page). The bridge then tells the average of the picture at the top.
 */
describe('the band takes the average of a picture where the page states no colour', () => {
  const src = bridge.match(/\/\/ pixelTone:start\n([\s\S]*?)\/\/ pixelTone:end/)![1]!;
  const load = (data: number[]) => {
    const g = { drawImage() {}, getImageData: () => ({ data: Uint8ClampedArray.from(data) }) };
    const doc = { createElement: () => ({ width: 0, height: 0, getContext: () => g }) };
    return new Function('document', `${src}; return average;`)(doc) as (el: unknown) => string;
  };
  it('averages the opaque pixels', () => {
    expect(load([10, 20, 30, 255, 30, 40, 50, 255])({})).toBe('rgb(20, 30, 40)');
  });
  it('says nothing for a clear picture or one it may not read', () => {
    expect(load([10, 20, 30, 0])({})).toBe('');
    const taint = new Function('document', `${src}; return average;`)({ createElement: () => ({ getContext: () => ({ drawImage() { throw new Error('tainted'); } }) }) }) as (el: unknown) => string;
    expect(taint({})).toBe('');
  });
  it('is asked only when no CSS colour was found', () => {
    expect(bridge).toMatch(/if \(c\) \{ say2\(c, again\); return; \}\n\s*pixelTone\(\)/);
  });
});

/*
 * The fog that stayed (owner 12-10, IMG_2307, real iPhone): with the page drawn under the status bar, iOS 26 lays its own
 * soft blur over the top of the page, below any band the page paints, and over the header. A page never reaches that layer
 * when the home-screen app's window starts below the status bar: style `black`, not `black-translucent`. The shell already
 * lays itself out for a window with safe top 0 (viewport.ts).
 */
describe('the home-screen app starts below the status bar', () => {
  const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  it('asks for the black status bar, not the translucent one', () => {
    expect(html).toMatch(/<meta name="apple-mobile-web-app-status-bar-style" content="black">/);
  });
});
