import { describe, expect, it } from 'vitest';
import { Float, LEAN, MOST, SLIP, Spin } from '../web/src/opening/spin.js';
import { FLAT, NX, NZ, Water } from '../web/src/opening/water.js';

const FRAME = 1 / 60;
const on = { x: 0, z: 0, w: 4, d: 4 };
const run = (w: Water, s: number, each?: (t: number) => void, dt = FRAME): void => { for (let t = 0; t < s; t += dt) { each?.(t); w.tick(dt); } };
/** How steep it is anywhere, so far from a place and no further. */
const steep = (w: Water, from: number, to: number, x = 0, z = 0): number => {
  let most = 0;
  for (let j = 0; j < NZ; j++) for (let k = 0; k < NX; k++) {
    const d = Math.hypot(on.x - on.w + (k + .5) * 2 * on.w / NX - x, on.z - on.d + (j + .5) * 2 * on.d / NZ - z), i = (j * NX + k) * 2;
    if (d >= from && d <= to) most = Math.max(most, Math.hypot(w.slopes[i]!, w.slopes[i + 1]!));
  }
  return most;
};

describe('The water the objets stand in', () => {
  it('is still until it is touched, and costs nothing while it is', () => {
    const w = new Water(on);
    run(w, 1);
    expect(w.still).toBe(true); expect(steep(w, 0, 9)).toBe(0); expect(w.here(0, 0)).toEqual([0, 0, 0]);
  });
  it('sends a ring out from a touch, the same to every side, that gets further with time', () => {
    const w = new Water(on);
    w.drop(0, 0, .13, 1.7); run(w, .25);
    expect(steep(w, .1, .5)).toBeGreaterThan(.05); expect(steep(w, 1.6, 9)).toBeLessThan(FLAT);
    const [a] = w.here(.5, 0), [b] = w.here(-.5, 0), [, c] = w.here(0, .5);
    expect(Math.abs(a + b)).toBeLessThan(.02); expect(Math.abs(a - c)).toBeLessThan(.02);
    run(w, .8);
    expect(steep(w, 1.4, 2.2)).toBeGreaterThan(FLAT * 2);
  });
  it('heaps up before what goes through it, and is stirred more by what is faster', () => {
    const swept = (speed: number): number => { const w = new Water(on); let x = -.5; run(w, 1 / speed, () => { w.wake(x, 0, x + speed * FRAME, 0, FRAME, .12, .5); x += speed * FRAME; }); return steep(w, 0, 9); };
    expect(swept(2)).toBeGreaterThan(swept(.4) * 1.5);
    const w = new Water(on);
    run(w, .2, () => w.wake(-.02, 0, .02, 0, FRAME, .12, .5));
    expect(w.here(.2, 0)[2]).toBeGreaterThan(w.here(-.2, 0)[2]);
  });
  it('never piles up, however long and wildly it is stirred, on a fast screen or a slow one, and is still again soon after', () => {
    for (const dt of [1 / 120, FRAME, .1]) {
      const w = new Water(on);
      let [x, z] = [0, 0];
      run(w, 12, (t) => { const a = Math.sin(t * 7) * 1.6, b = Math.cos(t * 9) * 1.4; w.wake(x, z, a, b, dt, .12, .5); if (Math.floor(t * 6) !== Math.floor((t + dt) * 6)) w.drop(a, b, .13, 1.7); [x, z] = [a, b]; }, dt);
      expect(steep(w, 0, 9)).toBeLessThan(1);
      run(w, 6, undefined, dt);
      expect(w.still).toBe(true); expect(steep(w, 0, 9)).toBe(0);
    }
  });
  it('is the same water on whatever screen, and moves on between two of its steps', () => {
    const at = (dt: number): number[] => { const w = new Water(on); w.drop(0, 0, .13, 1.7); for (let i = 0; i < Math.round(.6 / dt); i++) w.tick(dt); return [w.here(.4, 0)[2], w.here(.7, 0)[2], w.here(.2, .3)[2]]; };
    const [a, b, c] = [1 / 60, 1 / 120, 1 / 30].map(at) as [number[], number[], number[]];
    for (let i = 0; i < 3; i++) { expect(Math.abs(a[i]! - b[i]!)).toBeLessThan(.002); expect(Math.abs(a[i]! - c[i]!)).toBeLessThan(.002); }
    const w = new Water(on), seen: number[] = [];
    w.drop(0, 0, .13, 1.7); run(w, .4); for (let i = 0; i < 12; i++) { w.tick(1 / 144); seen.push(w.here(.45, 0)[2]); }
    expect(new Set(seen).size).toBe(12);
  });
  it('holds on a small sheet as on a large one, and is still sooner where it is asked to be', () => {
    for (const o of [{ x: 0, z: 0, w: 3.4, d: 3 }, { x: 0, z: 0, w: 2, d: 2 }, { x: 0, z: 0, w: 4.6, d: 4.2 }]) {
      const w = new Water(o); for (let i = 0; i < 600; i++) { if (i % 9 === 0) w.drop(Math.sin(i), Math.cos(i * 1.3), .13, 1.7); w.tick(FRAME); }
      expect(steep(w, 0, 99)).toBeLessThan(1.5);
    }
    const after = (soon: number): number => { const w = new Water(on); w.drop(0, 0, .13, 1.7); let n = 0; while (!w.still && n < 1200) { w.tick(FRAME, soon); n++; } return n * FRAME; };
    expect(after(2)).toBeLessThan(after(1) * .8);
  });
  it('goes round what stands in it, and nothing comes back from its edges', () => {
    const w = new Water(on, { from: -1, to: 1, z: 0 }), free = new Water(on);
    for (const o of [w, free]) { o.drop(0, .7, .13, 1.7); run(o, .9); }
    expect(steep(w, 0, .35, 0, -.6)).toBeLessThan(steep(free, 0, .35, 0, -.6) * .35);
    const far = new Water(on);
    far.drop(3, 0, .13, 1.7); run(far, 2.4);
    expect(steep(far, 0, .8, 1, 0)).toBeLessThan(.02);
  });
});

describe('The ring, stirred', () => {
  const go = (s: Spin, seconds: number, dt = FRAME): number[] => { const at = [s.at]; for (let t = 0; t < seconds; t += dt) { s.tick(dt); at.push(s.at); } return at; };
  it('goes along with the hand, never faster than it nor than can be followed', () => {
    const s = new Spin(); let v = 0;
    for (let i = 0; i < 60; i++) { s.take(1.5, 4, FRAME); s.tick(FRAME); v = Math.max(v, s.v); }
    expect(v).toBeGreaterThan(1); expect(v).toBeLessThanOrEqual(1.5);
    for (let i = 0; i < 120; i++) { s.take(40, 9, FRAME); s.tick(FRAME); expect(s.v).toBeLessThanOrEqual(MOST); }
    const before = s.v; s.take(.5, 9, FRAME); expect(s.v).toBe(before);
    s.take(-2, 9, FRAME); expect(s.v).toBeLessThan(before);
  });
  it('slows in the water and comes to stand with one at the front, without going past it and back', () => {
    for (const v of [MOST, 2, 1.1, .5, .2, -.7, -MOST]) for (const dt of [1 / 120, FRAME, .1]) {
      const s = new Spin(.3); s.loose(.3, v);
      const at = go(s, 7, dt), end = at.at(-1)!;
      expect(s.on).toBe(false); expect(end).toBe(Math.round(end)); if (Math.abs(v) >= .5) expect(Math.sign(end - .3)).toBe(Math.sign(v));
      expect(Math.max(...at) - Math.max(end, .3)).toBeLessThan(.03); expect(Math.min(end, .3) - Math.min(...at)).toBeLessThan(.03);
      // No jerk: its speed never changes by more than a little from one frame to the next.
      if (dt === FRAME) for (let i = 2; i < at.length; i++) expect(Math.abs(at[i]! - 2 * at[i - 1]! + at[i - 2]!) / dt).toBeLessThan(.25);
    }
  });
  it('is not turned from where it was going by a hand that only strays over it', () => {
    const s = new Spin(); s.loose(.4, 1.2, 1); s.take(.2, 4, FRAME); go(s, 4);
    expect(s.at).toBe(1); expect(s.on).toBe(false);
  });
});

describe('One of the ring, as it floats', () => {
  it('is pushed along and leans, only so far, and comes back to its place and stands', () => {
    for (const dir of [1, -1]) {
      const f = new Float(); let slip = 0, lean = 0;
      for (let i = 0; i < 90; i++) { f.push(9 * dir, 2 * dir, 2 * dir, 9, FRAME); f.tick(FRAME, .6 * dir, .6 * dir, .2, 6 * dir); slip = Math.max(slip, f.slip * dir); lean = Math.max(lean, Math.hypot(f.leanX, f.leanZ)); }
      expect(slip).toBeGreaterThan(.08); expect(slip).toBeLessThanOrEqual(SLIP); expect(lean).toBeGreaterThan(.02); expect(lean).toBeLessThan(LEAN + 1e-9);
      for (let i = 0; i < 240; i++) f.tick(FRAME, 0, 0, 0, 0);
      expect(f.still).toBe(true);
    }
  });
});
