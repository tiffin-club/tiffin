import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHOICES, TURNS, layerOf, playedTurning, poseOf, turningOf, wayOf, wheeler } from '../web/src/turning.js';
import { turnFrames } from '../web/src/turn.js';

/*
 * Owner 12-13: a tiffin is one book, its pages turn up and down, and the person picks how they turn (push by default,
 * paper, cube, fade; cover and cut went the same day, a kept one reads as the push). A finger, a key and a wheel play the same turn; less motion asked plays the fade.
 */
const H = 800;
const ty = (t: string): number => Number(/translate3d\(0, (-?[\d.]+)px/.exec(t)?.[1] ?? NaN);
const rx = (t: string): number => Number(/rotateX\((-?[\d.]+)deg\)/.exec(t)?.[1] ?? NaN);

describe('the four turns', () => {
  it('are paper, push and fade to pick from, and anything else kept names paper: a cube, a cover or a cut kept before too', () => {
    expect([...TURNS]).toEqual(['push', 'paper', 'cube', 'fade']);
    expect([...CHOICES]).toEqual(['paper', 'push', 'fade']);
    expect(turningOf('cover')).toBe('paper');
    expect(turningOf('cut')).toBe('paper');
    expect(turningOf('cube')).toBe('paper');
    expect(turningOf(null)).toBe('paper');
    expect(turningOf('spin')).toBe('paper');
    expect(turningOf('push')).toBe('push');
    expect(wayOf(null)).toBe('across');
    expect(wayOf('down')).toBe('down');
    expect(wayOf('sideways')).toBe('across');
  });

  it('a person who asked for less motion gets the fade, whatever they chose', () => {
    for (const t of TURNS) expect(playedTurning(t, true)).toBe('fade');
    expect(playedTurning('cube', false)).toBe('cube');
  });

  it('push: the next comes up from below and the page on stage goes up with it, edge to edge', () => {
    const p = .3; // the finger has carried the turn a third of the way
    const now = poseOf('push', -p, H), next = poseOf('push', 1 - p, H);
    expect(ty(now.transform)).toBe(-240);
    expect(ty(next.transform)).toBe(560);
    expect(ty(next.transform) - ty(now.transform)).toBe(H);
  });

  it('the next lies over the page on stage, and the page on stage over the one turned away', () => {
    expect(layerOf(1)).toBeGreaterThan(layerOf(0));
    expect(layerOf(0)).toBeGreaterThan(layerOf(-1));
  });

  it('cube: the next is the floor turning up to the front, the page on stage turns up and away; at rest it lies flat', () => {
    expect(rx(poseOf('cube', 1, H).transform)).toBe(-90);
    expect(rx(poseOf('cube', .5, H).transform)).toBe(-45);
    expect(rx(poseOf('cube', -.5, H).transform)).toBe(45);
    expect(poseOf('cube', 1, H).opacity).toBe(0);
    expect(poseOf('cube', 0, H, true).transform).toBe('none');
    expect(poseOf('cube', 0, H, false).transform).not.toBe('none');
  });

  it('fade: in place, the page above shows as far as it has come, the one under stays whole', () => {
    expect(poseOf('fade', .25, H)).toEqual({ transform: 'none', opacity: .75, dim: 0 });
    expect(poseOf('fade', -.25, H).opacity).toBe(1);
    expect(poseOf('fade', 1, H).opacity).toBe(0);
    expect(poseOf('fade', -1, H).opacity).toBe(0);
  });

  it('at rest every turn shows only the page on stage', () => {
    for (const t of TURNS.filter((x) => x !== 'paper' && x !== 'push')) {
      expect(poseOf(t, 0, H, true).opacity).toBe(1);
      expect(poseOf(t, 1, H, true).opacity).toBe(0);
      expect(poseOf(t, -1, H, true).opacity).toBe(0);
    }
  });
});

describe('a wheel turns one page per gesture', () => {
  it('its steps add up to a turn, and the glide after it turns nothing more', () => {
    const w = wheeler(40, 400);
    expect(w(15, 0)).toBe(0);
    expect(w(15, 16)).toBe(0);
    expect(w(15, 32)).toBe(1);
    for (let t = 48; t < 900; t += 300) expect(w(30, t)).toBe(0);
    // Quiet a moment, then the next gesture turns again, either way.
    expect(w(-50, 1400)).toBe(-1);
  });
});

describe('the wiring', () => {
  const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
  it('the pages pose every page by the turn played, and hear the wheel the page did not use', () => {
    expect(pages).toMatch(/poseOf\(played, i - at \+ drag \/ \(ext \|\| 1\), h, rest\)/);
    expect(pages).toMatch(/m\.tiffin === 'wheel'/);
    expect(pages).toMatch(/playedTurning\(turning, still\.current\)/);
  });
  it('only the page on stage takes a touch: a neighbour posed over it never does', () => {
    expect(pages).toMatch(/pointerEvents: i === at \? undefined : 'none'/);
  });
  // #570: at rest only the page on stage is loaded; the page beside it only while a turn needs it (tests/single-mount.e2e.mjs).
  it('at rest only the page on stage is loaded, and the one beside it only while a turn needs it', () => {
    expect(pages).toMatch(/if \(i !== at && p\.id !== pair\) return null;/);
  });
  it('Turn over still turns a page that lies flat with no transform of its own', () => {
    const [away] = turnFrames('none');
    expect(away[0]!.transform).toBe('perspective(1400px) rotateY(0deg)');
  });
});
