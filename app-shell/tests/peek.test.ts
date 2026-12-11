import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PEEK_PUSH, peekPush } from '../web/src/peek.js';

/*
 * The lean-in pushes the app down for a moment (owner 12-09: the curtain pushes the app, nothing overlaps). Pushed by
 * a bare translateY the scene's last 40px left the screen, so a bottom bar or a page's foot was cut for 1.5 s on every
 * screen (seen on the iPhone Duo upright, 12-11). The push is now a move and a shrink that end on the screen's edge.
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

const parse = (t: string) => {
  const m = /^translateY\((\d+(?:\.\d+)?)px\) scale\((\d+(?:\.\d+)?)\)$/.exec(t);
  if (!m) throw new Error(`not a push: ${t}`);
  return { dy: Number(m[1]), s: Number(m[2]) };
};

describe('the lean-in push keeps the whole app on the screen', () => {
  // iPhone SE to the largest iPad, the Duo inner display upright (951) and its cover (678).
  it.each([568, 667, 678, 740, 852, 951, 1024, 1366])('on a screen %ipx tall the app\'s top moves down by the push and its bottom stays on the edge', (h) => {
    const { dy, s } = parse(peekPush(h));
    expect(dy).toBe(PEEK_PUSH);
    expect(dy + h * s).toBeLessThanOrEqual(h + 0.01);
    expect(dy + h * s).toBeGreaterThan(h - 1);
  });

  it('is only a push, without shrinking, when the screen is too short to measure', () => {
    expect(parse(peekPush(0)).s).toBe(1);
  });

  it('is what the scene wears while the curtain peeks, and nothing else pushes it', () => {
    expect(app).toMatch(/curtain === 'peek' && panel === 0 \? peekPush\(innerHeight\)/);
    expect(app).not.toMatch(/translateY\(\$\{PEEK_PUSH\}px\)/);
  });
});
