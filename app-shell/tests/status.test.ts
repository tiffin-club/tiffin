import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isSolid } from '../web/src/top.js';

/*
 * Under the status bar of the iPhone home-screen app (IMG_2241/2244: the header blurred). iOS 26 looks for
 * a fixed element at the top edge, by hit-testing, to take the bar's colour from; where it finds none it lays a soft
 * blur over the page there, far enough down to take the header with it. The band under the status bar is that
 * element: fixed and solid in the app's own colour (it takes no touches, as Campsite's, clean on the same phone).
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = (sel: string): string => css.match(new RegExp(`^${sel.replace('.', '\\.')} \\{([^}]*)\\}`, 'm'))?.[1] ?? '';

describe('the band under the status bar', () => {
  it('is a fixed, solid band iOS can find at the top edge', () => {
    const s = rule('.status-strip');
    expect(s).toMatch(/position: fixed/);
    expect(s).toMatch(/height: calc\(env\(safe-area-inset-top, 0px\) \+ 20px\)/);
    expect(s).toMatch(/background-color: inherit/);
    expect(s).toMatch(/pointer-events: none/);
  });
  // Safari looks 4 px from the top edge for a fixed box, as wide as the window and over 10 px tall, and takes its colour afresh
  // each time. Where it finds only one the size of the window (.app) it reads the work inside and keeps the first colour it
  // read: a red work's bar stayed red under the open curtain (owner 12-26). In a browser's window the safe top is 0.
  it('is there for Safari to find where the safe top is 0, and not seen there', () => {
    const s = rule('.status-strip'), top = Number(/top: (-?\d+)px/.exec(s)![1]), height = Number(/0px\) \+ (\d+)px\)/.exec(s)![1]);
    expect(height).toBeGreaterThan(10);
    expect(top + height).toBeGreaterThan(4);
    // What is drawn ends at the safe top: the rest, over the work, is masked away.
    const clear = Number(/ mask: linear-gradient\(#000, #000\) 0 0 \/ 100% calc\(100% - (\d+)px\) no-repeat/.exec(s)![1]);
    expect(top + height - clear).toBe(0);
    expect(s).toMatch(/-webkit-mask: linear-gradient/);
    // Hidden, or nearly clear, Safari passes over it.
    expect(s).not.toMatch(/opacity|visibility|display/);
  });
});

/*
 * The top layer is the platform's, whatever plays (owner 2026-12-26: "it depends on what you are playing… it's changing the
 * color of the top layer of the app… The top layer of the color should just follow with the other themes as a platform
 * provider"). It took the work's colour from 12-01 to 12-26, so that a bar left dark over a light page did not read as fog; the
 * fog went by what is held below (the band is flat and solid, no wide clear box lies at the edge, the home-screen window
 * starts under the bar), not by the colour.
 */
describe('the top layer keeps the app\u2019s own colour, whatever plays', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  /** Every rule that gives html or body a background, with what it gives. */
  const grounds = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/^((?:html|body)[^{}]*)\{([^}]*)\}/gm)]
    .filter(([, sel]) => sel!.split(',').some((x) => /(?:^|\s)(?:html|body)(?:\[[^\]]*\]|:has\([^)]*\))*$/.test(x.trim())))
    .flatMap(([, sel, body]) => [...body!.matchAll(/background(?:-color)?: ([^;]+)/g)].map((m) => [sel!.trim(), m[1]!.trim()]));
  it('html and body are the look\u2019s ground, or the talk\u2019s card under an open curtain, and nothing else', () => {
    expect(grounds.length).toBeGreaterThan(1);
    for (const [sel, bg] of grounds) expect(bg, sel).toBe(sel!.includes('data-curtain') ? 'var(--card)' : 'var(--deep)');
  });
  it('a work\u2019s colour goes only behind the work', () => {
    const takes = css.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => l.includes('var(--tone')).map((l) => l.split('{')[0]!.trim());
    expect(takes).toEqual(['.face[data-on]', '.player-stage']);
  });
  it('nor on the row of buttons over it, which is the app\u2019s own ground (12-30)', () => {
    const row = css.split('\n').find((l) => l.startsWith('.app[data-row]:not([data-back]) .scene::before'))!;
    expect(row).toMatch(/background: var\(--deep\);/);
    expect(css).not.toMatch(/data-light-page\][^{]*data-row/);
  });
  it('the browser\u2019s bar is painted again for the look, its tone and the curtain, not for the page', () => {
    expect(app).toContain("o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-look', 'data-tone'] })");
    expect(app).toContain("o.observe(document.body, { attributes: true, attributeFilter: ['data-curtain', 'data-signin'] })");
  });
});

/*
 * The card inside a chat app (MCP) is held to the same: what frames a work there is the card's own, and no work's colour.
 */
describe('the card in a chat app keeps its own colour, whatever plays', () => {
  const card = readFileSync(new URL('../src/connector/card.ts', import.meta.url), 'utf8'), view = readFileSync(new URL('../src/connector/view.ts', import.meta.url), 'utf8');
  it('stands on nothing of its own, on a stage of one colour, and asks a work for none', () => {
    expect(card).toMatch(/html,body\{[^}]*background:transparent/);
    expect(card).toMatch(/#stage\{[^}]*background:#111112/);
    for (const src of [card, view]) { expect(src).not.toMatch(/style\.background/); expect(src).not.toMatch(/['"]tone['"]/); }
  });
});

/*
 * The fog over the top of a light page ("still blurred, like fog"). Campsite's final fix, after #126, #135
 * and #162: nothing of the app washes the top of the work (its 130 px dark gradient read as a grey haze on a light page),
 * the controls up there carry their own dark disc instead, and the browser's own bar (theme-color) takes the same colour
 * as the band under the status bar.
 */
const header = readFileSync(new URL('../web/src/Header.tsx', import.meta.url), 'utf8');

describe('the top of a page', () => {
  it('has no wash of the app over it', () => {
    expect(header).not.toMatch(/className="shade"/);
    expect(rule('.shade')).toBe('');
  });
  // The header's readability on a light page is now by colour, not by a disc: see "controls over a page carry no disc".
  it('gives the browser bar body\u2019s colour, the band\u2019s own', async () => {
    const { paintTop } = await import('../web/src/top.js');
    let theme = '#0f0f10';
    const meta = { setAttribute: (_: string, v: string) => { theme = v; } };
    const doc = { body: {}, querySelector: () => meta };
    paintTop(doc, () => 'rgb(243, 238, 230)');
    expect(theme).toBe('rgb(243, 238, 230)');
  });
});

describe('the band under the profile', () => {
  // The profile and a maker's @name page (owner 12-21, IMG_2690) cover the page in the deep colour: the band's own, with no rule of theirs.
  it('carries the deep colour of what covers the page, the profile or a maker\u2019s page', () => {
    expect(css).toMatch(/^html, body \{ background: var\(--deep\); \}/m);
    for (const sel of ['.pf', '.maker']) expect(rule(sel), sel).toMatch(/background: var\(--deep\)/);
  });
});

/*
 * The blur that stays (IMG_2258/2260: the "tiffin" mark and the profile's title soft, strongest at the top).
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
 * The ground behind a page (.face, .player-stage), and whether what lies over the page is written dark or white (data-light-page),
 * are only as good as the colour they are told: the page's own the moment it is on stage, refined by the bridge from what it
 * sees at the top. The bridge never answers "white" for what it could not find: that painted a pale ground under a dark page.
 */
const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');

describe('the ground behind a page carries its colour', () => {
  it('starts from the page\u2019s own colour as it comes on stage', () => {
    expect(pages).toMatch(/useEffect\(\(\) => \{ if \(current\?\.color\) onTone\?\.\(current\.color\); \}, \[current\?\.id\]\)/);
  });
  it('says nothing, not white, when the bridge finds no colour at the top', () => {
    expect(bridge).not.toMatch(/return "rgb\(255, 255, 255\)"/);
    expect(bridge).toMatch(/function say2\(c, again\) \{ if \(c && /);
  });
});

/*
 * The band's colour at a gradient page (IMG_2289: a lighter haze over the top of a dark radial cover). A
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
 * Bare controls (the dark look "floats": every control sat on its own disc). What sits over a page has no
 * background of its own; it is white, and dark on a light page (data-light-page, from the page's tone).
 */
describe('controls over a page carry no disc', () => {
  it('the header’s mark and buttons, and the rail’s, have no background', () => {
    for (const sel of ['.header .mark', '.header .round']) expect(rule(sel), sel).not.toMatch(/background/);
  });
  it('turn dark on a light page', () => {
    expect(css).toMatch(/:root\[data-light-page\] \.header \.mark img \{ filter: invert\(1\); \}/);
  });
});

/*
 * The first seconds (Hermes on staging, device recording): the phone's home screen showed through behind a page whose
 * colour is transparent; only a solid colour may stand there.
 */
describe('the colour behind a page is always solid', () => {
  it('refuses a transparent colour and keeps an opaque one', () => {
    for (const c of ['', 'transparent', 'rgba(0, 0, 0, 0)', 'rgba(10, 20, 30, .5)', 'rgba(10 20 30 / 0)']) expect(isSolid(c), c).toBe(false);
    for (const c of ['#0f0f10', 'rgb(8, 14, 24)', 'rgba(8, 14, 24, 1)']) expect(isSolid(c), c).toBe(true);
  });
  it('is checked where a page\u2019s colour is taken', () => {
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/if \(!isSolid\(c\)\) return;\n\s*document\.documentElement\.style\.setProperty\('--tone'/);
  });
});

describe('no colour is taken from a layer still fading', () => {
  it('skips an element whose opacity is below solid when the bridge reads the top colour', () => {
    expect(bridge).toMatch(/function settled\(e\)/);
    expect(bridge).toMatch(/!shown\(all\[i\]\) \|\| !settled\(all\[i\]\)/);
  });
});

/*
 * A page that paints its top with a picture states no colour in CSS (a knitted page in the light look: the ground
 * stayed the app's light grey under a navy page). The bridge then tells the average of the picture at the top.
 */
describe('a page that states no colour is taken for the average of its picture', () => {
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
 * Full bleed to the top (audit 12-10, pillar 2): a solid row in the page's tone (.lip) sat over the pages from the top of the
 * screen down to the header's bottom, so the page never ran under the status bar and read as a band of fog. It is gone: the
 * pages run to env(safe-area-inset-top) and past it, and the only blur left at the top is inside the header's own controls.
 */
describe('no layer behind the header', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('has no row over the pages at the top', () => {
    expect(css).not.toMatch(/\.lip\b/);
    expect(app).not.toMatch(/className="lip"/);
  });
});

/*
 * The top edge, pixel by pixel against Campsite on the same phone (IMG_2273 and IMG_2284). Measured on the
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
 * Nothing is lowered to clear the fade any more (audit 12-10): --safe-top is the inset itself (at least 8 px), and every box
 * that hangs from the top (header, notice, talk, profile) takes it as it is. The page behind it is full bleed.
 */
describe('the top controls hang from the inset itself', () => {
  it('has no extra lowering in --safe-top', () => {
    expect(css).not.toMatch(/--lee/);
    expect(css).toMatch(/--safe-top: max\(8px, env\(safe-area-inset-top\)\);/);
  });
  it('hangs the header from it', () => {
    expect(rule('.header')).toMatch(/top: calc\(var\(--safe-top\) \+ 4px\)/);
  });
});

/*
 * The band in the light look: index.html's own style for the opening screen paints html and body #f6f6f4 there, before the
 * app's CSS is in. With a higher specificity than the app's `html, body` it kept the talk's card from the band under an open
 * curtain; it must give way to the app's rules.
 */
describe('the opening\u2019s light ground gives way to the app\u2019s', () => {
  const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  it('lets the opening’s light ground for html and body lose to the app’s rule', () => {
    expect(html).toMatch(/:where\(html\[data-look='light'\], html\[data-look='light'\] body\) \{ background: #f6f6f4; \}/);
    expect(html).not.toMatch(/^\s*html\[data-look='light'\], html\[data-look='light'\] body/m);
  });
  it('keeps the opening’s own light ground', () => {
    expect(html).toMatch(/html\[data-look='light'\] #opening \{ background: #f6f6f4; \}/);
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
});

/*
 * The line and the soft header that stayed (IMG_2346, iOS 27.2, icon added from Chrome). With the page drawn
 * under the status bar, iOS lays its own layer over the top of it: a blur that grows toward the top, mixed with the colour
 * of html and body, reaching some 40 pt below the bar and so over the header. A page cannot switch it off (WebKit
 * WKWebView.mm, _shouldHideTopScrollPocket), and the flat band only gives it an edge over a page whose top is a picture.
 * Campsite's top on the same phone is clean because its window starts below the status bar: measured on IMG_2309, its
 * header starts at 74 pt (62 + 8 + 4, safe top 0), the bar is one flat colour and meets the page in one pixel (Campsite
 * asked for `black` from 12-07 to 12-08, and an icon keeps the style it was added with). So the home-screen app asks for `black`: no page under
 * the status bar, nothing for iOS to blur. The shell already lays itself out for safe top 0 (viewport.ts; the band is
 * 0 tall). iOS reads the style when the icon is added: an icon added before keeps the translucent bar until it is
 * deleted and added again. #201 made this change and #203 undid it five minutes later, before any icon was added again.
 */
describe('the home-screen app starts below the status bar', () => {
  const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  it('asks for the black status bar, not the translucent one', () => {
    expect(html).toMatch(/<meta name="apple-mobile-web-app-status-bar-style" content="black">/);
    expect(html).not.toMatch(/black-translucent/);
  });
});
