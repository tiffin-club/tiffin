import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Brolly, RIBS } from '../web/src/Brolly.js';

/*
 * Waiting for the agent's answer: the umbrella turns, folds and opens again, a 3D illusion. It says the
 * state by its motion alone: no words, no dots. It is real 3D (ribs hinged at the apex under a perspective), so the
 * turn reads as depth rather than a flat spin.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const curtain = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
const block = (sel: string): string => css.match(new RegExp(`^${sel.replace(/[.[\]()]/g, '\\$&')} \\{([^}]*)\\}`, 'm'))?.[1] ?? '';
const frames = (name: string): string => css.match(new RegExp(`@keyframes ${name} \\{([\\s\\S]*?\\n)\\}`))?.[1] ?? '';

describe('the umbrella that waits', () => {
  const html = renderToStaticMarkup(createElement(Brolly));

  it('has a rib for each panel of its canopy, a shaft and a hook, hidden from a screen reader', () => {
    expect(RIBS).toBe(6);
    expect(html.match(/<b /g)).toHaveLength(RIBS);
    expect(html).toContain('class="shaft"');
    expect(html).toContain('class="hook"');
    expect(html).toContain('aria-hidden="true"');
  });

  it('stands in the talk where the dots stood, still named Writing', () => {
    expect(curtain).toMatch(/<Brolly \/>/);
    expect(curtain).toMatch(/className="say typing" aria-label="Writing"/);
    expect(curtain).not.toMatch(/<i \/><i \/><i \/>/);
  });

  it('is a 3D scene: a perspective, ribs that keep their depth, and a turn about its own shaft', () => {
    expect(block('.brolly')).toMatch(/perspective: calc\(\d+ \* var\(--u\)\)/);
    expect(block('.brolly .turn')).toMatch(/transform-style: preserve-3d/);
    expect(block('.brolly .turn')).toMatch(/animation: [^;]*\bturn\b[^;]*infinite/);
    expect(block('.brolly b')).toMatch(/transform-style: preserve-3d/);
    expect(frames('turn')).toMatch(/rotateY\(360deg\)/);
  });

  it('is drawn small, in the dots’ own bubble: it stands in for them and does not grow the talk', () => {
    expect(block('.say.typing')).toMatch(/height: 44px/);
    expect(block('.brolly')).toMatch(/scale: \.5\d?;/);
    expect(block('.brolly')).toMatch(/margin: -\d+px/);
    // Shown large while a work comes up it is drawn larger still and shown at half: grown from its small drawing its edge was ragged (12-24).
    expect(css).toMatch(/> \.brolly \{ --u: 4px; [^}]*scale: \.5;/); expect(css).toMatch(/\.still-on > \.brolly \{ --u: 4px; margin: 0; scale: \.5; \}/);
  });

  it('takes the bubble’s own ink, so it is seen on a dark look and on a light one', () => {
    expect(block('.brolly i::before')).toMatch(/var\(--say-ink\)/);
    expect(block('.brolly .shaft')).toMatch(/var\(--say-ink\)/);
  });

  it('folds shut and opens again, each rib narrowing as it closes', () => {
    const f = frames('fold');
    const hinges = [...f.matchAll(/rotateX\((\d+)deg\) scaleX\(([\d.]+)\)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
    const open = Math.max(...hinges.map(([a]) => a)), shut = Math.min(...hinges.map(([a]) => a));
    expect(open).toBeGreaterThanOrEqual(65);
    expect(shut).toBeLessThanOrEqual(10);
    // a rib is as wide as the canopy's edge at its angle: narrower the more it closes
    for (const [a, s] of hinges) expect(s).toBeCloseTo(Math.sin((a * Math.PI) / 180), 1);
    // it starts and ends open, so the loop has no jump
    expect(hinges[0]).toEqual(hinges[hinges.length - 1]);
    expect(hinges[0]?.[0]).toBe(open);
  });

  it('under reduced motion it holds open and the whole breathes in place, never turning or folding', () => {
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toMatch(/\.brolly \.turn, \.brolly i \{ animation: none; \}/);
    expect(reduced).toMatch(/\.brolly \{ animation: writing /);
  });
});
