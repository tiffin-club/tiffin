import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* The app's styles draw from one scale (styles.css :root): seven sizes of type, four corners, space in steps of 4 px. */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1]!.trim(), body: m[2]! }));
/** A figure drawn in CSS (the small maps of Agents and of a work's line, tiffin's umbrella, a grip, a meter's bars) measures itself. */
const DRAWN = /\.mini|\.brolly|\.sc-view|\.ln-row|\.hear-bars|\.first-stack|\.grip|\.stop-mark|\.stop i|\.sheet-grip|\.hermes-mark|-row\.now i|\.cover-all::before|\[data-miss/;
const off = (prop: RegExp, bad: (v: string) => boolean): string[] => rules.filter((r) => !DRAWN.test(r.sel) && r.sel !== ':root')
  .flatMap((r) => [...r.body.matchAll(prop)].map((m) => m[1]!.trim()).filter(bad).map((v) => `${r.sel}: ${v}`));

describe('the scale', () => {
  it('has seven sizes of type, and every rule uses one (a card\'s own words follow its width)', () => {
    expect(new Set(css.match(/--fs-\d(?=:)/g)).size).toBe(7);
    expect(off(/font-size:\s*([^;}]+)/g, (v) => !/^var\(--fs-\d\)$/.test(v) && !/^clamp\(.*cqi/.test(v))).toEqual([]);
  });
  it('takes its size from the scale in a `font:` written whole, too', () => {
    expect(off(/(?<![-\w])font:\s*([^;}]+)/g, (v) => v !== 'inherit' && !/^(?:\d00 )?var\(--fs-\d\)[/ ]/.test(v))).toEqual([]);
  });
  it('has four corners', () => {
    expect(new Set(css.match(/--r-\w+(?=:)/g)).size).toBe(4);
    // The work set back is seen smaller: its corner is told in its own pixels (setback.ts).
    expect(off(/border-radius:\s*([^;}]+)/g, (v) => v !== 'calc(var(--r-l) / var(--back-s, 1))' && !v.split(' ').every((x) => /^(?:var\(--r-(?:s|m|l|full)\)|0|50%|inherit)$/.test(x)))).toEqual([]);
  });
  it('spaces in steps of 4 px, or 1 to 2 px between lines that belong together', () => {
    const odd = (v: string): boolean => !v.includes('(') && v.split(' ').some((x) => { const n = /^(\d+)px$/.exec(x)?.[1]; return n !== undefined && Number(n) > 2 && Number(n) % 4 !== 0; });
    expect(off(/(?<![-\w])(?:(?:row-|column-)?gap|padding(?:-\w+)?|margin(?:-\w+)?):\s*([^;}]+)/g, odd)).toEqual([]);
  });
  it('leaves the field out of sight while the line grows to listen: what is heard stands there alone', () => {
    expect(css).toMatch(/\.saying form\[data-hearing\] input \{[^}]*opacity: 0; \}/);
    expect(css).toContain('.saying form[data-hearing] label[data-from] > input { animation: none; }');
  });
  it('moves the line at the foot by transform and opacity alone (onebody.ts)', () => {
    for (const k of ['end-out', 'end-in', 'goes-down', 'goes-in']) {
      const body = new RegExp(`@keyframes ${k} \\{(.*)\\}`).exec(css)?.[1] ?? '';
      expect(new Set([...body.matchAll(/([a-z-]+):/g)].map((m) => m[1]).filter((p) => p !== 'opacity')), k).toEqual(new Set(['transform']));
    }
  });
});
