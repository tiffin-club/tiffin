import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* The app's styles draw from one scale (styles.css :root): ten sizes of type, a fixed set of corners, space in steps of 4 px. */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1]!.trim(), body: m[2]! }));
/** A figure drawn in CSS (the small maps of Agents and of a work's line, tiffin's umbrella, a grip, a meter's bars) measures itself. */
const DRAWN = /\.mini|\.brolly|\.sc-view|\.ln-row|\.hear-bars|\.first-stack|\.grip|\.stop-mark|\.stop i|\.sheet-grip|\.hermes-mark|-row\.now i|\.cover-all::before|\[data-miss/;
/** Parts whose spaces are the screen design's own measures (the Lounge's first card, Mine's hands, a work beside its words). */
const DESIGNED = /^\.view-head button$|^\.view-acts(?: button)?$|^\.lead-play$|^\.work-counts button$|^\.work:first-child \.work-say$|^\.pile|^\.filter|^\.found|^\.beside|^\.c-(?:row|compose|actions button)|^\.kin|^\.maker|^\.(?:tree|kid|kn|fx|fw|fp|lay|lt|root|wh|wg|wp|wl|wv|tp|did|with(?:-who)?|track|finder|tn|ts|tl|tb|clr|hits|prt|cn|cl)\b|^\[data-size/;
const off = (prop: RegExp, bad: (v: string) => boolean): string[] => rules.filter((r) => !DRAWN.test(r.sel) && r.sel !== ':root')
  .flatMap((r) => [...r.body.matchAll(prop)].map((m) => m[1]!.trim()).filter(bad).map((v) => `${r.sel}: ${v}`));

describe('the scale', () => {
  it('has a fixed set of sizes of type, and every rule uses one (a card\'s own words follow its width)', () => {
    expect(new Set(css.match(/--fs-\d+(?=:)/g)).size).toBe(18);
    expect(off(/font-size:\s*([^;}]+)/g, (v) => !/^var\(--fs-\d+\)$/.test(v) && !/^clamp\(.*cqi/.test(v))).toEqual([]);
  });
  it('takes its size from the scale in a `font:` written whole, too', () => {
    expect(off(/(?<![-\w])font:\s*([^;}]+)/g, (v) => v !== 'inherit' && !/^(?:\d00 )?var\(--fs-\d+\)[/ ]/.test(v))).toEqual([]);
  });
  it('has a fixed set of corners', () => {
    expect(new Set(css.match(/--r-\w+(?=:)/g)).size).toBe(10);
    // The work set back is seen smaller: its corner is told in its own pixels (setback.ts).
    expect(off(/border-radius:\s*([^;}]+)/g, (v) => v !== 'calc(var(--r-l) / var(--back-s, 1))' && !v.split(' ').every((x) => /^(?:var\(--r-(?:s|m|l|full|card|stage|pic|thumb|hero|old)\)|0|50%|inherit)$/.test(x))).filter((s) => !DESIGNED.test(s.slice(0, s.lastIndexOf(': '))))).toEqual([]);
  });
  it('spaces in steps of 4 px, or 1 to 2 px between lines that belong together', () => {
    const odd = (v: string): boolean => !v.includes('(') && v.split(' ').some((x) => { const n = /^(\d+)px$/.exec(x)?.[1]; return n !== undefined && Number(n) > 2 && Number(n) % 4 !== 0; });
    expect(off(/(?<![-\w])(?:(?:row-|column-)?gap|padding(?:-\w+)?|margin(?:-\w+)?):\s*([^;}]+)/g, odd).filter((s) => !DESIGNED.test(s.slice(0, s.lastIndexOf(': '))))).toEqual([]);
  });
  it('leaves the field out of sight while the line grows to listen: what is heard stands there alone', () => {
    expect(css).toMatch(/\.saying-foot\[data-hearing\] textarea \{[^}]*opacity: 0; pointer-events: none; \}/);
    expect(css).toContain('.saying-foot[data-hearing]:has([data-from]) textarea { animation: none; }');
  });
  it('keeps the field one height, however much is said: its words stand on the screen, in no box', () => {
    const field = /\n\.saying-field \{([^}]*)\}/.exec(css)![1]!, large = /\.saying\[data-full\] textarea, \.saying-said \{([^}]*)\}/.exec(css)![1]!;
    expect(field).toContain(' height: 56px;'); expect(field).not.toContain('min-height');
    expect(large).toContain('max-height: 204px'); expect(large).not.toMatch(/background|box-shadow|border/);
    expect(css).not.toContain('data-tall');
  });
  it('lets a finger held in the field be the phone\'s own while the keys are up: nothing there forbids it', () => {
    const of = [...css.matchAll(/([^{}\n]*textarea[^{}]*)\{([^}]*)\}/g)].filter((m) => m[1]!.includes('saying')).map((m) => m[2]).join(' ');
    expect(of).not.toMatch(/user-select: none|touch-action: none|touch-callout: none/);
    expect(css).toContain('.saying:not([data-full]) textarea:not(:focus) { pointer-events: none; }');
  });
  it('moves the line at the foot by transform and opacity alone (onebody.ts)', () => {
    for (const k of ['end-out', 'end-in', 'goes-down', 'goes-in']) {
      const body = new RegExp(`@keyframes ${k} \\{(.*)\\}`).exec(css)?.[1] ?? '';
      expect(new Set([...body.matchAll(/([a-z-]+):/g)].map((m) => m[1]).filter((p) => p !== 'opacity')), k).toEqual(new Set(['transform']));
    }
  });
});
