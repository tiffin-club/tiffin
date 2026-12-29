import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { waiting } from '../web/src/opening/cuts.js';

/*
 * Owner 12-27: where something is really still on its way, that wait has the look of the opening too. A card whose picture is late
 * has one of the objets stand in it until it comes; one whose picture is there, or comes soon, does not.
 */
const src = (f: string): string => readFileSync(new URL('../web/' + f, import.meta.url), 'utf8');

describe('one stands in a card while its picture is late', () => {
  it('comes by itself, is whole within a third of a second, and does what it is for', () => {
    expect(waiting(0).made).toBe(0);
    expect(waiting(.33).made).toBe(1);
    expect(waiting(0).act).toBeLessThan(.5);
    expect(waiting(1).act).toBeCloseTo(1, 5);
  });
  it('does it again now and then, and in between nothing is drawn', () => {
    const quiet = Array.from({ length: 2000 }, (_, i) => waiting(i / 100)).filter((w) => !w.busy);
    // Of twenty seconds it moves in fewer than seven, and stands whole for the rest.
    expect(quiet.length).toBeGreaterThan(1300);
    for (const w of quiet) { expect(w.made).toBe(1); expect(w.act).toBeCloseTo(1, 5); }
  });
  it('never jumps', () => {
    for (let t = 0; t < 20; t += .01) expect(Math.abs(waiting(t + .01).act - waiting(t).act)).toBeLessThan(.05);
  });
});

describe('only where the wait is a wait', () => {
  const late = src('src/late.ts');
  it('a picture that is there, or comes within three tenths of a second, asks for none of its code', () => {
    expect(late).toMatch(/export const LATE_MS = 300;/);
    expect(late).toMatch(/if \(url && !come\(url\)\) wait\(card, url\);/);
    expect(late).toMatch(/if \(here \|\| gone \|\| !card\.isConnected\) return;/);
    expect(late).toMatch(/import\('\.\/opening\/waits\.js'\)\.then/);
    // Only what is weighed at the start comes with the app itself.
    expect(late).not.toMatch(/import (?!type)[^;]*(draw|objets|waits|view)\.js'/);
  });
  it('the cards of the Lounge, of Mine and of a maker\'s page, and none without a picture', () => {
    expect(late).toMatch(/\.work \.slot:not\(\[data-bare\]\) > \.card/);
    expect(late).toMatch(/\.cover-face:not\(\.cover-many\)/);
    expect(late).toMatch(/\.maker-works \.slot:not\(\[data-bare\]\) > \.card/);
  });
  it('takes no press, says nothing, and goes once the work itself draws', () => {
    expect(src('src/styles.css')).toMatch(/\.waits \{[^}]*pointer-events: none;/);
    expect(src('src/styles.css')).toMatch(/\.slot:has\(> \.card-live:is\(\[data-drawn\], \[data-focus\]\)\) > \.waits \{ opacity: 0;/);
    expect(src('src/opening/waits.ts')).toMatch(/setAttribute\('aria-hidden', 'true'\)/);
  });
  it('stands in a layer of its own, over the work and under what lies on it, or Safari hides Play while it fades', () => {
    const css = src('src/styles.css'), z = (of: string): number => Number(new RegExp(`(?:^|\\n)${of.replace(/[.>]/g, '\\$&')} \\{[^}]*z-index: (\\d+);`).exec(css)?.[1]);
    expect(z('.slot > .waits')).toBeGreaterThan(0);
    for (const over of ['.glass', '.lead-play', '.slot > .membrane']) expect(z(over), over).toBeGreaterThan(z('.slot > .waits'));
  });
  it('the making of one is not taken for a machine too slow to move it', () => {
    expect(src('src/opening/waits.ts')).toMatch(/if \(slow < 0 \|\| still \|\| !o\.drawn\) draw\(o\);/);
  });
  it('draws nothing under a work that has the screen', () => {
    expect(src('src/opening/waits.ts')).toMatch(/\|\| o\.box\.closest\(UNDER\)\) continue;/);
  });
  it('gives the graphics back once none waits, and draws nothing a machine cannot', () => {
    const waits = src('src/opening/waits.ts');
    expect(waits).toMatch(/if \(!all\.size\) lost\(\);/);
    expect(waits).toMatch(/new Studio\(on, true\)/);
    expect(waits).toMatch(/if \(u < LEAST \|\| !able\(\)\) return null;/);
  });
});

describe('where the app opens, the wait goes on in the card', () => {
  it('the one that stands there goes into the first card, and what it was drawn with is used on', () => {
    const open = src('src/opening/open.ts');
    expect(open).toMatch(/if \(goIn\(card\)\) return;/);
    expect(open).toMatch(/adopt\(S, cv, have, still\)/);
    // Not over a work that already draws there, nor where nothing may move.
    expect(open).toMatch(/calm \|\| still \|\| !face \|\| !url \|\| come\(url\) \|\| plays\(\)\) return false;/);
  });
  it('a picture that comes while it is on its way waits for it to stand, then opens', () => {
    const waits = src('src/opening/waits.ts');
    expect(waits).toMatch(/if \(hidden\) \{ came = true; return; \}/);
    expect(waits).toMatch(/if \(came\) one\.come\(\);/);
  });
  it('the other cards show theirs from when the floor gives way, not before', () => {
    expect(src('src/opening/open.ts')).toMatch(/lend\(\); document\.documentElement\.dataset\.open = 'over';/);
    expect(src('src/late.ts')).toMatch(/if \(document\.documentElement\.dataset\.open === ''\) \{/);
  });
});
