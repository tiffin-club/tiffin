import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { archAt, between, cardAt, inside, type Point } from '../web/src/opening/arch.js';
import { along, cutAt, ROUND, SEE, swish } from '../web/src/opening/cuts.js';

/*
 * Owner 12-27: the app opens in the look of its sign-in, on the objets one after another, very quick, for as long as something is
 * really on its way; then the first work stands in the place of the last and opens into its card.
 */
const src = (f: string): string => readFileSync(new URL('../web/' + f, import.meta.url), 'utf8');

describe('the objets follow one another while the first work is on its way', () => {
  const starts = (until: number): number[] => { const S = [0]; for (let t = 0, n = 0; t < until; t += .001) { const c = cutAt(t); if (c.n !== n) { S.push(t); n = c.n; } } return S; };
  it('each comes once before any comes again, and none is there for less than a third of a second', () => {
    const S = starts(12), H = S.slice(1).map((s, i) => s - S[i]!);
    expect(new Set(ROUND).size).toBe(ROUND.length);
    expect(cutAt(0)).toEqual({ n: 0, since: 0 });
    expect(Math.min(...H)).toBeGreaterThan(1 / 3);
    // Never more than three changes in any second: nothing flashes (WCAG 2.3.1).
    for (const s of S) expect(S.filter((x) => x > s && x <= s + 1).length).toBeLessThanOrEqual(3);
  });
  it('a long wait slows down instead of racing on', () => {
    const S = starts(12), H = S.slice(1).map((s, i) => s - S[i]!);
    expect(H.at(-1)!).toBeGreaterThan(1);
    expect(H.at(-1)!).toBeGreaterThan(2 * Math.min(...H));
  });
  it('the work may come before the first has gone, so a quick opening shows one', () => {
    expect(SEE).toBeLessThan(starts(2)[1]!);
    expect(SEE).toBeLessThanOrEqual(.3);
  });
  it('the eye goes one way through every cut and never leaves the thing it looks at', () => {
    let was = -Infinity;
    for (let t = 0; t < 1.05; t += .02) { const x = along(t); expect(x).toBeGreaterThan(was); expect(Math.abs(x)).toBeLessThan(.35); was = x; }
  });
});

describe('the first work opens out of the outline into its card', () => {
  const ends = (P: Point[]): number[] => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
  const A = archAt(180, 300, 200), C = cardAt(342, 428, 20);
  it('one outline becomes the other point by point, and the last is the card to the point', () => {
    expect(A.length).toBe(C.length);
    expect(between(A, C, 0)).toEqual(A);
    ends(between(A, C, 1)).forEach((v, i) => expect(v).toBeCloseTo([0, 0, 342, 428][i]!, 0));
  });
  it('the picture always fills it, never stretched, and at the end lies as the card has it', () => {
    for (const e of [0, .3, .7, 1]) {
      const P = between(A, C, e), [x0, y0, x1, y1] = ends(P) as [number, number, number, number], p = inside(P, 342, 428);
      expect(p.x).toBeLessThanOrEqual(x0 + .01); expect(p.y).toBeLessThanOrEqual(y0 + .01);
      expect(p.x + 342 * p.s).toBeGreaterThanOrEqual(x1 - .01); expect(p.y + 428 * p.s).toBeGreaterThanOrEqual(y1 - .01);
    }
    const end = inside(C, 342, 428);
    expect(end.s).toBeCloseTo(1, 2); expect(end.x).toBeCloseTo(0, 0); expect(end.y).toBeCloseTo(0, 0);
  });
  it('goes there without overshooting', () => {
    expect(swish(0)).toBe(0); expect(swish(1)).toBeCloseTo(1, 6);
    let was = 0; for (let u = 0; u <= 1; u += .01) { const e = swish(u); expect(e).toBeGreaterThanOrEqual(was); expect(e).toBeLessThanOrEqual(1); was = e; }
  });
  it('holds nothing up: a press goes through to the Lounge as soon as the work comes, and ends it', () => {
    const land = src('src/opening/land.ts');
    expect(land).toMatch(/box\.style\.pointerEvents = 'none';/);
    expect(land).toMatch(/\['pointerdown', 'keydown', 'wheel'\]/);
    // Where the card is not what is seen (somebody is asked something, a share's reader, no picture yet), it only fades.
    expect(land).toMatch(/elementsFromPoint/);
    expect(land).toMatch(/\{ fade\(240\); return; \}/);
  });
});

describe('who sees it', () => {
  const open = (search: string, kept: Record<string, string>, files = '/assets/open.js /assets/objets.js'): { open: boolean; asked: string[] } => {
    const asked: string[] = [], root = { dataset: {} as Record<string, string>, style: { setProperty: () => undefined } };
    const doc = { documentElement: root, head: { appendChild: (l: { href: string }) => { asked.push(l.href); } }, createElement: () => ({}), querySelector: (q: string) => (q.includes('tiffin-opening') ? { content: files } : { setAttribute: () => undefined }) };
    new Function('document', 'location', 'localStorage', 'Image', src('public/look.js'))(doc, { search }, { getItem: (k: string) => kept[k] ?? null }, class {});
    return { open: 'open' in root.dataset, asked };
  };
  const known = { 'tiffin.lounge': '[]' };
  it('the app opened on its Lounge, and somebody back from signing in; its other files are asked for at the same time', () => {
    expect(open('', known)).toEqual({ open: true, asked: ['/assets/objets.js'] });
    expect(open('?auth=ok', {}).open).toBe(true);
  });
  it('not a link to a page, not a first visit (the sign-in opens for that one), not a shell without it', () => {
    for (const s of ['?p=pg_1f655k1g006y3h4v6e', '?at=weather', '?auth=ask', '?share=1']) expect([s, open(s, known).open]).toEqual([s, false]);
    expect(open('', {}).open).toBe(false);
    expect(open('', known, '').open).toBe(false);
    expect(src('tv.html')).not.toContain('tiffin-opening');
  });
  it('not a machine that would draw it without its graphics, and it stands still for less motion', () => {
    expect(src('src/opening/draw.ts')).toMatch(/few && g && \/swiftshader\|llvmpipe\|softpipe\|basic render\/i/);
    expect(src('src/opening/open.ts')).toMatch(/new Studio\(cv, true\)/);
    expect(src('src/opening/open.ts')).toMatch(/if \(calm\) \{ cancelAnimationFrame\(raf\); return; \}/);
  });
  it('says nothing: the name alone stands with them, where the header has it', () => {
    expect(src('src/opening/open.ts')).toMatch(/name\.alt = ''/);
    expect(src('index.html')).toMatch(/html\[data-open\]\[data-look\] #opening > \.name \{[^}]*height: 24px;/);
    expect(src('src/Header.tsx')).toMatch(/<img src=\{WORD\}/);
  });
  it('and as far from the side as there, on every width: the drawer\'s button stands before it on a wide screen', () => {
    const html = src('index.html'), css = src('src/styles.css'), n = (text: string, r: RegExp): number => Number(r.exec(text)?.[1] ?? NaN);
    /** What is said for a width alone: all between the braces of its media queries. */
    const at = (text: string, query: string): string => text.split('@media ' + query + ' {').slice(1).map((s) => { let deep = 1, i = 0; for (; deep && i < s.length; i++) deep += s[i] === '{' ? 1 : s[i] === '}' ? -1 : 0; return s.slice(0, i); }).join('\n');
    const WIDE = '(min-width: 700px) and (min-aspect-ratio: 1001/1000)', WIDER = '(min-width: 1200px) and (min-aspect-ratio: 1001/1000)', NARROW = '(max-width: 359px)';
    const name = /#opening > \.name \{[^}]*?left: (\d+)px/, side = /\.header \{[^}]*?left: (\d+)px/, room = /\.header \.mark \{[^}]*?padding: 0 (\d+)px/, off = /\.header \.mark \{ margin-left: (\d+)px/;
    expect(n(html, name)).toBe(n(css, side) + n(css, room));
    expect(n(at(html, NARROW), name)).toBe(n(css, side) + n(at(css, NARROW), room));
    expect(n(at(html, WIDE), name)).toBe(n(at(css, WIDE), side) + n(at(css, WIDE), off) + n(css, room));
    expect(n(at(html, WIDER), name)).toBe(n(at(css, WIDE), side) + n(at(css, WIDER), off) + n(css, room));
  });
});
