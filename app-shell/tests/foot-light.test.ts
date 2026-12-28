import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * What stands at the foot of a work (✕, the AIs' faces, ⋯, the line) is read over what is under it there. One light was measured, at the
 * top of the page: on a work with a light sky over dark water the marks at its foot were dark on dark.
 */
const read = (f: string): string => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const bridge = read('src/play/bridge.client.js'), css = read('web/src/styles.css'), app = read('web/src/App.tsx');
const part = (name: string): string => bridge.match(new RegExp(`// ${name}:start\\n([\\s\\S]*?)// ${name}:end`))?.[1] ?? '';

type Drawn = { tagName: string; fill?: string; fillOpacity?: string; backgroundColor?: string; backgroundImage?: string; clear?: boolean };
/** What the page says of its foot, with these painted there, from the top one down. */
const foot = (...all: Drawn[]): unknown => footOn(null, [34, 800], ...all);
const footOn = (body: Drawn | null, mark: [number, number], ...all: Drawn[]): unknown => new Function('document', 'innerWidth', 'innerHeight', 'getComputedStyle', 'shown', 'settled', 'pictureAverage', 'mark', `${part('gradientTop')}\n${part('footTone')}\nreturn footTone(mark);`)(
  { body, elementsFromPoint: (x: number, y: number) => { expect([x, y]).toEqual(mark); return all.map((e) => ({ getBoundingClientRect: () => ({ top: 0, height: 844 }), ...e })); } }, 390, 844,
  (e: Drawn) => ({ fill: 'rgb(0, 0, 0)', fillOpacity: '1', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', ...e }), (e: Drawn) => !e.clear, () => true, (e: Drawn, row: number) => `${e.tagName} ${row}`, mark);

describe('the colour at the foot of a page', () => {
  it('is the fill of the shape painted there, not the page’s own behind it', () => {
    expect(foot({ tagName: 'path', fill: 'rgb(44, 107, 115)' }, { tagName: 'rect', fill: 'rgb(242, 220, 194)' }, { tagName: 'BODY', backgroundColor: 'rgb(242, 220, 194)' })).toBe('rgb(44, 107, 115)');
  });
  it('goes past what paints nothing there: no fill, a clear box, one not shown', () => {
    expect(foot({ tagName: 'path', fill: 'none' }, { tagName: 'path', fill: 'rgb(9, 9, 9)', fillOpacity: '.2' }, { tagName: 'P' }, { tagName: 'DIV', backgroundColor: 'rgb(9, 9, 9)', clear: true }, { tagName: 'BODY', backgroundColor: 'rgb(20, 30, 40)' })).toBe('rgb(20, 30, 40)');
  });
  it('is a gradient’s end where the page stands on one, whichever way it is written', () => {
    expect(foot({ tagName: 'BODY', backgroundImage: 'linear-gradient(rgb(250, 240, 230), rgb(10, 20, 30))' })).toBe('rgb(10, 20, 30)');
    expect(foot({ tagName: 'BODY', backgroundImage: 'linear-gradient(0deg, rgb(10, 20, 30), rgb(250, 240, 230))' })).toBe('rgb(10, 20, 30)');
    expect(foot({ tagName: 'BODY', backgroundImage: 'radial-gradient(circle, rgb(250, 240, 230), rgb(10, 20, 30))' })).toBe('rgb(10, 20, 30)');
  });
  it('is a picture’s, a film’s or a canvas’s own at that height, by eighths, and at the ✕ where the page’s words sent it up', () => {
    for (const tagName of ['IMG', 'VIDEO', 'CANVAS']) expect(foot({ tagName })).toBe(`${tagName} 7`);
    expect(foot({ tagName: 'DIV', backgroundImage: 'url("a.jpg")' })).toBe('DIV 7');
    expect(footOn(null, [34, 480], { tagName: 'CANVAS' })).toBe('CANVAS 4');
  });
  it('is not guessed where it cannot be read: a pattern’s fill, a picture inside a drawing, or nothing at all', () => {
    expect(foot({ tagName: 'rect', fill: 'url("#a")' }, { tagName: 'BODY', backgroundColor: 'rgb(1, 2, 3)' })).toBe('');
    expect(foot({ tagName: 'image' })).toBe('');
    expect(foot()).toBe('');
  });
  it('is the body’s own where nothing stands there: its ground fills the screen though it ends above', () => {
    expect(footOn({ tagName: 'BODY', backgroundColor: 'rgb(244, 239, 230)' }, [34, 800], { tagName: 'HTML' })).toBe('rgb(244, 239, 230)');
  });
  it('is said again where the page was scrolled', () => {
    expect(bridge).toMatch(/clearTimeout\(footAt\);\n\s*footAt = setTimeout\(function\(\) \{ sayFoot\(\); \}, 160\);/);
  });
});

describe('the marks at the foot', () => {
  it('follow the light there, and none of them the light at the top', () => {
    const rules = css.split('\n').filter((l) => /^:root\[data-light-(page|foot|more)\]/.test(l) && /\.(focus-(exit|more|say)|ask-bar|place|camera)/.test(l) && /color:/.test(l));
    expect(rules.length).toBeGreaterThanOrEqual(4); expect(rules.join('\n')).toMatch(/focus-say/);
    for (const r of rules) expect(r).not.toMatch(/data-light-page/);
  });
  it('wear the glass of that light, the dark one over a dark foot under a light sky', () => {
    const at = ':is(.focus-exit, .focus-say, .focus-ask, .camera)';
    expect(css).toContain(`:root[data-light-page]:not([data-light-foot]) ${at}, :root[data-light-page]:not([data-light-more]) .focus-more,\n:root {\n  --glass-fill: linear-gradient(180deg, rgba(255, 255, 255, .15)`);
    expect(css).toContain(`:root[data-light-foot] ${at}, :root[data-light-more] .focus-more, :root[data-floor][data-look='light'], :root[data-light-page] {`);
  });
  it('take the top’s light until the page says its foot’s, and again with the next page', () => {
    expect(app).toContain("if (isSolid(c) && (at || !footed.current)) { footed.current = Boolean(at); for (const k of at ? [at] : ['foot', 'more']) document.documentElement.toggleAttribute('data-light-' + k, isLight(c)); }");
    expect(app).toMatch(/footed\.current = false;\n\s*if \(!showing\)/);
  });
});
