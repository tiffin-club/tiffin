import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TURNS, layerOf, playedTurning, poseOf, turningOf, wheeler } from '../web/src/turning.js';
import { turnFrames } from '../web/src/turn.js';

/*
 * Owner 12-13: a tiffin is one book, its pages turn up and down, and the person picks how they turn (push by default,
 * cover, cube, paper, fade, cut). A finger, a key and a wheel play the same turn; less motion asked plays the fade.
 */
const H = 800;
const ty = (t: string): number => Number(/translate3d\(0, (-?[\d.]+)px/.exec(t)?.[1] ?? NaN);
const rx = (t: string): number => Number(/rotateX\((-?[\d.]+)deg\)/.exec(t)?.[1] ?? NaN);

describe('the six turns', () => {
  it('are six, and anything else kept names the push', () => {
    expect([...TURNS]).toEqual(['push', 'cover', 'cube', 'paper', 'fade', 'cut']);
    expect(turningOf('cube')).toBe('cube');
    expect(turningOf(null)).toBe('push');
    expect(turningOf('spin')).toBe('push');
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

  it('cover: the next comes up over a page that stays, drawn back into the dark; on the way back the page lifts off', () => {
    const under = poseOf('cover', -.5, H), over = poseOf('cover', .5, H);
    expect(ty(under.transform)).toBe(0);
    expect(under.transform).toContain('scale(0.97)');
    expect(under.dim).toBeGreaterThan(0);
    expect(ty(over.transform)).toBe(400);
    expect(over.dim).toBe(0);
    // The next lies over the page on stage, and the page on stage over the one turned away.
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

  it('cut: only the page on stage shows, nothing in between', () => {
    expect(poseOf('cut', .2, H).opacity).toBe(1);
    expect(poseOf('cut', .8, H).opacity).toBe(0);
    expect(poseOf('cut', -.2, H).transform).toBe('none');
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
    expect(pages).toMatch(/poseOf\(played, i - at \+ drag \/ \(h \|\| 1\), h, rest\)/);
    expect(pages).toMatch(/m\.tiffin === 'wheel'/);
    expect(pages).toMatch(/playedTurning\(turning, still\.current\)/);
  });
  it('only the page on stage takes a touch: a neighbour posed over it never does', () => {
    expect(pages).toMatch(/pointerEvents: i === at \? undefined : 'none'/);
  });
  it('no more than the page on stage and its two neighbours are ever loaded', () => {
    expect(pages).toMatch(/if \(Math\.abs\(i - at\) > 1\) return null;/);
  });
  it('Turn over still turns a page that lies flat with no transform of its own', () => {
    const [away] = turnFrames('none');
    expect(away[0]!.transform).toBe('perspective(1400px) rotateY(0deg)');
  });
});
