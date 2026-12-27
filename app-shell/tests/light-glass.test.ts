import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-19: the app's glass over a light page read as grey fog, and then the white frost read as ceramic ("세라믹같냐");
 * the aim is glass as iOS draws it. One material, kept in three variables, worn by the header's tabs and Focus's ✕ and ⋯:
 * a thin fill the page shows through, a blur that keeps its colour, a bright rim. The light page swaps the variables, not the controls.
 * 12-26: the material is that of Liquid Glass (web/NOTICE.md), by its numbers, and what lies over the page as a panel is of it too.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const block = (sel: string): string => {
  const at = css.indexOf(sel + ' {');
  expect(at, sel).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
};
const alphas = (fill: string): number[] => [...fill.matchAll(/rgba\(255, 255, 255, (\.\d+)\)/g)].map((m) => Number(m[1]));
const from = css.indexOf(':root {\n  --glass-fill'), dark = css.slice(from, css.indexOf('}', from)), light = block(':root[data-light-page]');

describe('the app’s glass is one material that takes the page’s light', () => {
  it('.tabs, over tiffin\'s own ground, is one flat glass of the look: a hairline all round and one faint shadow, no lit double rim', () => {
    expect(block('.tabs')).toMatch(/background: var\(--lg-fill\); box-shadow: var\(--lg-edge\); -webkit-backdrop-filter: var\(--lg-filter\); backdrop-filter: var\(--lg-filter\)/);
    for (const edge of css.match(/--lg-edge: [^;]*/g)!) expect(edge).toMatch(/^--lg-edge: inset 0 0 0 \.75px rgb\(255 255 255 \/ \.\d+\), 0 1px 10px rgb\(0 0 0 \/ \.\d+\)$/);
  });
  for (const sel of ['.focus-exit i']) {
    it(`${sel.trim()} wears it, with the -webkit- blur iOS needs`, () => {
      const r = block(sel);
      expect(r).toMatch(/background: var\(--glass-fill\); box-shadow: var\(--glass-edge\); -webkit-backdrop-filter: var\(--glass-filter\); backdrop-filter: var\(--glass-filter\)/);
    });
  }
  it('the thumb stretches to the place they are on, its leading edge first, nothing laid out anew, and stands still where less motion is asked', () => {
    expect(block('.tabs .thumb')).toMatch(/clip-path: inset\(0 var\(--tr\) 0 var\(--tl\) round var\(--r-full\)\); transition: --tl 500ms var\(--jump\), --tr 260ms var\(--ease\)/);
    expect(css).toContain(".tabs[data-tab='mine'], .tabs[data-living][data-tab='lounge'] { --i: 1; }");
    expect(css).toContain('@media (prefers-reduced-motion: reduce) { .tabs .thumb { transition: none !important; } }');
    expect(readFileSync(new URL('../web/src/Header.tsx', import.meta.url), 'utf8')).toContain('<i className="thumb" aria-hidden="true" />');
  });
  it('no control paints a glass of its own over it on a light page', () => {
    expect(css.replace(/^@supports not .*$/m, '')).not.toMatch(/:root\[data-light-page\] \.focus-exit i \{[^}]*background/);
  });
  it('the fill is thin enough for the page to show through: at most a fifth on a light page, less on a dark one', () => {
    for (const [v, most] of [[light, 0.2], [dark, 0.15]] as const) {
      const a = alphas(/--glass-fill: ([^;]*);/.exec(v)![1]!);
      expect(a.length).toBe(2);
      expect(Math.max(...a)).toBeLessThanOrEqual(most);
    }
  });
  it('a bright rim along its top, and the blur keeps the colour under it', () => {
    for (const v of [light, dark]) {
      expect(/--glass-edge: inset 0 1px 0 rgba\(255, 255, 255, \.\d+\)/.test(v)).toBe(true);
      expect(/--glass-filter: blur\(10px\) (?:brightness\(\.\d+\) )?saturate\((?:[1-9]|\d\.\d+)\);/.test(v)).toBe(true);
    }
  });
  /** What the material makes of a grey that is behind it, 0 to 1, and how white words or marks read on that. */
  const over = (v: string, fill: number, dims: number, grey: number): number => { const l = grey * dims * (1 - alphas(v)[1]!) + fill * alphas(v)[1]!; return l; };
  const lum = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), onIt = (c: number): number => 1.05 / (lum(c) + 0.05);
  it('is lit from straight above, as much at its foot as along its top, with a dark line down its sides', () => {
    for (const v of [light, dark]) {
      const rim = [.../--glass-edge: [^;]*/.exec(v)![0].matchAll(/inset 0 (-?1px) 0 (rgba\([^)]*\))/g)].map((m) => [m[1], m[2]]);
      expect(rim).toEqual([['1px', rim[0]![1]], ['-1px', rim[0]![1]]]);
      expect(v).toMatch(/, 1px 0 0 -\.4px rgba\(0, 0, 0, \.\d+\), -1px 0 0 -\.4px rgba\(0, 0, 0, \.\d+\)/);
    }
  });
  it('keeps a white mark at 3:1 and more over the whitest thing that can pass under the dark one', () => {
    const fill = /--glass-fill: ([^;]*);/.exec(dark)![1]!, dims = Number(/brightness\((\.\d+)\)/.exec(dark)![1]);
    expect(onIt(over(fill, 1, dims, 1))).toBeGreaterThan(3);
  });
  it('a panel over the page is of it too, tinted so that its faintest words hold at 4.5:1 over white: a notice, and the rows of the pause menu', () => {
    const [, tint, a] = /--panel-fill: rgba\((\d+), \1, \1, (\.\d+)\)/.exec(css)!, dims = Number(/--panel-filter: blur\(10px\) brightness\((\.\d+)\)/.exec(css)![1]);
    // The menu stands on its dimmed ground, a notice on the page as it is.
    const dim = Number(/^\.pause \{[^}]*background: rgba\(0, 0, 0, (\.\d+)\)/m.exec(css)![1]);
    for (const [sel, words, white] of [['.notice', /^\.notice span \{[^}]*color: rgba\(255, 255, 255, (\.\d+)\)/m, 1], ['.pause-rows', /^\.pause-rows button \{[^}]*color: rgba\(255, 255, 255, (\.\d+)\)/m, 1 - dim]] as const) {
      expect(block('\n' + sel)).toMatch(/background: var\(--panel-fill\);[^}]*-webkit-backdrop-filter: var\(--panel-filter\); backdrop-filter: var\(--panel-filter\)/);
      const on = (Number(tint) / 255) * Number(a) + white * dims * (1 - Number(a)), ink = Number(words.exec(css)![1]);
      expect((lum(ink + on * (1 - ink)) + 0.05) / (lum(on) + 0.05), sel).toBeGreaterThan(4.5);
    }
  });
  it('is never inside something that rests see-through: there it has nothing to blur, and what plays is read through it', () => {
    const rests = [...css.matchAll(/^([^\n{}]*)\{ opacity: var\(--faint-mark\); \}/gm)].map((m) => m[1]!.trim());
    expect(rests).toHaveLength(2);
    for (const s of rests) expect(s).toMatch(/ svg$/);
  });
  it('a notice stands over the two places, and they step back from under its glass while it does', () => {
    expect(css).toContain(':root:has(.notice:not([data-leaving])) .tabs { opacity: 0; }');
  });
  it('leaves the ⋯ its mark of something new: the light of a press is drawn apart from it', () => {
    expect(css).toMatch(/\.focus-more\[data-news\] i::after \{/);
    expect(css).toMatch(/:is\(\.focus-exit, \.focus-more, \.focus-say, \.focus-pause\) i::before \{ content: ''; position: absolute; inset: 0;/);
    expect(css).not.toMatch(/:is\(\.focus-exit, [^)]*\)(?::active)? i::after/);
  });
  it('fills with light under a press and swells a little, and does neither where less motion is asked', () => {
    expect(css).toMatch(/:is\(\.focus-exit, \.focus-more, \.focus-say, \.focus-pause\):active i \{ transform: scale\(1\.\d+\); transition-duration: 140ms; \}/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^@]*:is\(\.focus-exit, \.focus-more, \.focus-say, \.focus-pause\):active i \{ transform: none; \}/);
  });
  it('its marks turn graphite on a light page: Focus’s ✕, by the light at the foot where it stands', () => {
    expect(block(':root[data-light-foot] .focus-exit i')).toMatch(/color: #1c1c1e/);
  });

  it('has what stands around the work set back on tiffin\'s own ground, in the ink of the app\'s look: no plate, no glass, and never by the page\'s light', () => {
    expect(block('.rail')).not.toMatch(/background|backdrop/);
    expect(css).not.toMatch(/\.rail[^{}]*\{[^}]*background: (?:rgba|var)/);
    expect(block('.app[data-back] .scene')).toMatch(/background: var\(--deep\)/);
    expect(css).not.toMatch(/data-light-page\][^{]*\.(?:rail|saying)/);
    expect(css).toMatch(/\.app\[data-back\] :is\(\.focus-exit, \.focus-pause, \.focus-say\) i \{ background: var\(--card\);[^}]*backdrop-filter: none; color: var\(--t1\); \}/);
  });
});
