import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isSolid } from '../web/src/top.js';

/*
 * Under the status bar of the iPhone home-screen app (owner 12-09, IMG_2241/2244: the header blurred). iOS 26 looks for
 * a fixed element at the top edge, by hit-testing, to take the bar's colour from; where it finds none it lays a soft
 * blur over the page there, far enough down to take the header with it. The band under the status bar is that
 * element: fixed and solid in the page's colour (it takes no touches, as Campsite's, clean on the same phone).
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
    expect(s).toMatch(/pointer-events: none/);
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
 * Full-bleed under the status bar (owner 12-09, IMG_2271: a light band and a blur over the weather page's dark sky). The
 * band is only as good as the colour it is told: it takes the page's own colour the moment the page is on stage, and the
 * bridge refines that from what it sees at the top. The bridge never answers "white" for what it could not find: that
 * painted a pale band over a dark page.
 */
const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');

describe('the band carries the page, edge to edge', () => {
  it('starts from the page\u2019s own colour as it comes on stage', () => {
    expect(pages).toMatch(/useEffect\(\(\) => \{ if \(current\?\.color\) onTone\?\.\(current\.color\); \}, \[current\?\.id\]\)/);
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
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/if \(!isSolid\(c\)\) return;\n\s*document\.documentElement\.style\.setProperty\('--tone'/);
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
 * The thin layer under the status bar (owner 12-10, IMG_2308, real iPhone: the header sat in the soft fade iOS draws below
 * the band, ~37 pt of dark turning to sky, and read as fog; Campsite's white page hid the same fade because it blurred a flat
 * colour). One solid row in the page's tone, as tall as the header's bottom (safe top + 48), behind the header and over the
 * pages, so the fade falls on flat colour. Nothing moves: pages still run to the top, the header keeps its place.
 */
describe('the thin layer behind the header', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('is a solid row in the page tone, safe top plus the header, under the header and over the pages', () => {
    const l = rule('.lip');
    expect(l).toMatch(/position: absolute/);
    expect(l).toMatch(/height: calc\(env\(safe-area-inset-top, 0px\) \+ 48px\)/);
    expect(l).toMatch(/background: var\(--tone, var\(--deep\)\)/);
    expect(l).not.toMatch(/gradient|opacity|backdrop/);
    const z = Number(/z-index: (\d+)/.exec(l)![1]);
    expect(z).toBeGreaterThan(0);
    expect(z).toBeLessThan(Number(/z-index: (\d+)/.exec(rule('.header'))![1]));
  });
  it('sits in the scene, before the header', () => {
    expect(app).toMatch(/<i className="lip" aria-hidden="true" \/>\s*\n?\s*<Header /);
  });
});

/*
 * The top edge, pixel by pixel against Campsite on the same phone (owner 12-10, IMG_2273 and IMG_2284). Measured on the
 * two screenshots: Campsite's header controls have 1 px edges and a hard band above them, tiffin's header controls have
 * 4 px edges while the rail's buttons, a few cm lower, keep 1 px: the blur is local to the header. What differs at that
 * edge in code, and is taken to Campsite's own, which is clean on the same phone and OS:
 *  - the band takes no touches, as Campsite's (the hit-testable band measured clean on nothing);
 *  - the opening mark leaves the page when the first page is in (Campsite hides .boot with visibility; here it stayed a
 *    full-screen fixed box, opaque, above the band, at opacity 0);
 *  - the app box carries no background of its own (Campsite's .app has none; html and body carry the colour).
 */
const indexHtml = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const appTsx = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('the top edge matches Campsite\u2019s', () => {
  it('has no full-screen opaque box left over it once the first page is in', () => {
    expect(indexHtml).toMatch(/#opening\.gone \{[^}]*visibility: hidden/);
    expect(appTsx).toMatch(/mark\?\.remove\(\)/);
  });
  it('has an app box with no background of its own', () => {
    expect(rule('.app')).not.toMatch(/background/);
  });
});

/*
 * Below the blur (owner 12-10, an idea of the owner's: lower the screen until the blur just stops). Measured on IMG_2273
 * (header controls, 3x): the top edge of a control blurs over 28..35 px while its bottom edge is 1 px, and the controls'
 * fill is still sloping until about y = 276 px (92 pt). The fade ends there. The header started at 66 pt, inside it. Every
 * box that hangs from the top (header, notice, talk, profile) takes --safe-top, so it carries the lowering: 36 pt on a
 * phone with a top inset puts the header's top at 102 pt, 10 pt clear of the fade.
 */
describe('the top controls start below the fade', () => {
  it('lowers --safe-top by the length the fade needs, only where the phone has a top inset', () => {
    expect(css).toMatch(/--lee: min\(36px, env\(safe-area-inset-top, 0px\)\);/);
    expect(css).toMatch(/--safe-top: calc\(max\(8px, env\(safe-area-inset-top\)\) \+ var\(--lee\)\);/);
  });
  it('hangs the header from it', () => {
    expect(rule('.header')).toMatch(/top: calc\(var\(--safe-top\) \+ 4px\)/);
  });
});

/*
 * The band in the light look (owner 12-10, IMG_2311 and IMG_2312, real iPhone: dark at 4:09, near-white over the same dark page at
 * 4:20). index.html's own style for the opening screen painted html and body #f2f2f7 in the light look, with a higher
 * specificity than the app's `html, body { background: var(--tone, var(--deep)) }`, so in the light look the band, html and
 * the status bar's tint were always the light ground and never the page's tone (staging, light look, dark page: tone
 * rgb(22, 28, 40), band rgb(242, 242, 247)). The opening's ground for html and body must give way to the app's rule.
 */
describe('the band follows the page in the light look', () => {
  const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  it('lets the opening’s light ground for html and body lose to the app’s rule', () => {
    expect(html).toMatch(/:where\(html\[data-look='light'\], html\[data-look='light'\] body\) \{ background: #f2f2f7; \}/);
    expect(html).not.toMatch(/^\s*html\[data-look='light'\], html\[data-look='light'\] body/m);
  });
  it('keeps the opening’s own light ground', () => {
    expect(html).toMatch(/html\[data-look='light'\] #opening \{ background: #f2f2f7; \}/);
  });
});

/*
 * The curtain as a whole chat (audit 12-10, pillar 4): its body stopped 168 px short of the screen, so a long talk showed
 * half a window with the page peeking under it, and the input was drawn only while the person had not yet answered, so a
 * tap on an offer, or Hermes still silent, left the curtain without a way to type.
 */
describe('the curtain is the whole chat', () => {
  const curtain = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
  it('grows with the talk up to the whole screen', () => {
    const b = rule('.curtain-body');
    expect(b).not.toMatch(/168px/);
    expect(b).toMatch(/max-height: 100dvh/);
  });
  it('keeps its input while it is open, whether the person has answered or the agent is still writing', () => {
    expect(curtain).toMatch(/state === 'open' && now\?\.ask && <Composer/);
    expect(curtain).not.toMatch(/!last\?\.answer && <Composer/);
  });
});
