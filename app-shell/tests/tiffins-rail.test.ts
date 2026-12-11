import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Mine's tiffins at the foot (owner 12-09, IMG_2272: "still blur", and the letters sat inside black discs, which grated).
 * The rail is a pill of the app's own tokens: nothing blurs what is behind it, no black disc round a letter, and
 * the picked one is the inverse (as the Lounge/Mine thumb), so the state is carried by shape and tone, not by a page colour.
 * Owner 12-10: the solid pill was heavy and let nothing through. It is now see-through, still unblurred: the page shows
 * behind it crisp, the disks are a tint of the ink, and only the picked one is solid.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rail = readFileSync(new URL('../web/src/Rail.tsx', import.meta.url), 'utf8');
const rule = (sel: string): string => css.match(new RegExp(`^${sel.replace(/[.\[\]']/g, '\\$&')} \\{([^}]*)\\}`, 'm'))?.[1] ?? '';

describe('the tiffins rail', () => {
  it('has no glass: nothing blurs what lies behind it', () => {
    expect(rule('.tiffins')).not.toMatch(/backdrop-filter/);
  });
  it('lets the page show through: a translucent card, no solid fill, a light shadow', () => {
    const bg = rule('.tiffins').match(/background: color-mix\(in srgb, var\(--card\) (\d+)%, transparent\)/);
    expect(bg).not.toBeNull();
    expect(Number(bg![1])).toBeLessThanOrEqual(80);
    expect(rule('.tiffins')).not.toMatch(/background: var\(--card\)/);
    expect(rule('.tiffins')).not.toMatch(/0 2px 14px/);
  });
  it('puts no black disc round a letter: a disc is a neutral token, not the page colour', () => {
    expect(rail).not.toMatch(/background: p\.color/);
    expect(rule('.tiffins .disk')).toMatch(/background: rgb\(var\(--ink\) \/ \.\d+\)/);
    expect(rule('.tiffins .disk')).not.toMatch(/text-shadow/);
  });
  it('shows the picked one as the inverse', () => {
    expect(rule(".tiffins .disk[aria-pressed='true']")).toMatch(/background: var\(--t1\)/);
    expect(rule(".tiffins .disk[aria-pressed='true']")).toMatch(/color: var\(--on-t1\)/);
  });
});

describe('the rail on a wide window', () => {
  // Owner 12-10 (staging, desktop): the rail floated over the page, inside the stage's edge, while the left bar under the wordmark stood empty.
  const wide = rule("html[data-posture='medium'] .tiffins, html[data-posture='expanded'] .tiffins");
  const px = (re: RegExp, from: string): number => Number(from.match(re)?.[1]);
  const bar = px(/left: (\d+)px/, rule("html[data-posture='medium'] .stage, html[data-posture='expanded'] .stage"));
  it('stands in the left bar, centred in it, so no page lies under it', () => {
    const left = px(/left: (-?\d+)px/, wide), width = px(/width: (\d+)px/, wide);
    expect(bar).toBeGreaterThan(width);
    // The rail's box is laid from the stage's edge: the bar is what lies to the left of it.
    expect(left + bar).toBe((bar - width) / 2);
  });
  it('leaves the page’s foot its own margin, there being no rail on the stage', () => {
    expect(css).not.toMatch(/html\[data-posture='medium'\] \.info, html\[data-posture='expanded'\] \.info \{/);
  });
});

describe('the rail on the widest window', () => {
  // QA 2026-12-11 (staging, 1920): all eight disks were 44 by 44, the picked one too, so "지구" and "Cl" were all that told them apart.
  // Where the window is wide enough to dock a 400 px panel and still leave the stage a phone's width, the bar is wide enough
  // for the picked disk to open into its name, as it does on a phone.
  const exp = rule("html[data-posture='expanded'] .tiffins");
  const px = (re: RegExp, from: string): number => Number(from.match(re)?.[1]);
  const bar = px(/left: (\d+)px/, rule("html[data-posture='expanded'] .stage"));
  it('stands centred in a bar wide enough for a name, and the stage still has a phone\'s width at 1024', () => {
    const left = px(/left: (-?\d+)px/, exp), width = px(/width: (\d+)px/, exp);
    expect(width).toBeGreaterThanOrEqual(160);
    expect(left + bar).toBe((bar - width) / 2);
    expect(1024 - 400 - bar).toBeGreaterThanOrEqual(390);
  });
  it('lets the picked disk open to its name, where the medium window keeps it a disk', () => {
    expect(css).not.toMatch(/data-posture='expanded'\] \.tiffins \.disk\[aria-pressed='true'\]/);
    expect(css).toMatch(/html\[data-posture='medium'\] \.tiffins \.disk\[aria-pressed='true'\] \{ max-width: 44px; \}/);
  });
});

describe('a long name in the picked band', () => {
  // Owner 12-10 (#147 undone): the band keeps the rail's size, and a name longer than it moves inside it; no name is refused.
  it('runs only when it is longer than the band, back and forth at an even pace', async () => {
    const { runOf, FIT } = await import('../web/src/run.js');
    expect(runOf(120)).toBeNull();
    expect(runOf(FIT)).toBeNull();
    const r = runOf(FIT + 90)!;
    expect(r.by).toBe(-90);
    expect(r.ms).toBeGreaterThan(runOf(FIT + 30)!.ms);
  });
  it('is held by the band\'s size, moves only for those who allow motion, and the band never outgrows the rail', () => {
    expect(rule(".tiffins .disk[aria-pressed='true']")).toMatch(/max-width: min\(220px, 100%\)/);
    expect(css).toMatch(/\.tiffins \.disk\[data-runs\] span i \{[^}]*animation: run /);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.tiffins \.disk span i \{ animation: none/);
    expect(rail).toContain('data-runs');
  });
});

describe('the rail beside a page', () => {
  // Owner 12-10: "the dots are too far". Only the like and the comments (Lounge, 12-11) carry a count's room; share and turn-over sit close, one gap apart.
  it('keeps no empty room between share and turn over', () => {
    const beside = rail.slice(rail.indexOf('export function Rail'), rail.indexOf('export function Info'));
    expect(beside).not.toContain('<span />');
    expect(beside.match(/<span>/g)).toHaveLength(2);
  });
});

describe('a picker is the only pill', () => {
  const context = readFileSync(new URL('../../CONTEXT.md', import.meta.url), 'utf8');
  it('is written down, so no session boxes a single control or bares a picker', () => {
    expect(context).toMatch(/\*\*Picker\*\*:/);
    expect(context).toMatch(/only thing laid over a page in a pill/);
  });
  it('is a pill in both places a person picks: the tabs and the tiffins', () => {
    expect(rule('.tabs')).toMatch(/border-radius: 22px/);
    expect(rule('.tiffins')).toMatch(/border-radius: 30px/);
  });
  it('is made for dark whatever the phone says, as everything that floats over a page', () => {
    expect(css).toMatch(/^:root, \.header, [^{]*\.tiffins[^{]*\{/m);
  });
});
