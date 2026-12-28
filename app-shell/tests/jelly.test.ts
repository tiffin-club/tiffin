import { describe, expect, it } from 'vitest';
import { DAMPING, held, Jelly, STIFFNESS } from '../web/src/jelly.js';

/** Frames driven by hand, 16 ms apart. */
function run(reduced = false) {
  const queue: ((t: number) => void)[] = [], seen: number[][] = [];
  let t = 0;
  const j = new Jelly((s) => seen.push([...s]), { reduced: () => reduced, now: () => t, frame: (f) => { queue.push(f); } });
  const frames = (n: number): void => { for (let i = 0; i < n && queue.length; i++) { t += 16; queue.shift()!(t); } };
  return { j, seen, frames, waiting: () => queue.length };
}

describe('the chewy press', () => {
  it('is a spring of stiffness 420 and damping 15', () => expect([STIFFNESS, DAMPING]).toEqual([420, 15]));
  it('grows when held, by the part\'s own size, and follows a drag no further than 22 px', () => {
    expect(held(0, 0, 90, 60)).toEqual([1 + 18 / 90, 1 - (12 / 60) * 0.5, 0, 0]);
    expect(held(30, 0, 90, 60)).toEqual([1 + 18 / 90 + 0.5 * 0.16, 1 - (12 / 60) * 0.5 - 0.5 * 0.07, 9, 0]);
    expect(held(500, -500, 20, 20).slice(2)).toEqual([22, -22]);
  });
  it('goes past its place and comes to rest on it, and asks for no more frames', () => {
    const { j, seen, frames, waiting } = run();
    j.to([1.2, 0.9, 0, 0]);
    frames(200);
    expect(Math.max(...seen.map((s) => s[0]!))).toBeGreaterThan(1.21);
    expect(seen.at(-1)).toEqual([1.2, 0.9, 0, 0]);
    expect(waiting()).toBe(0);
  });
  it('turns back from the middle of its way without a jump', () => {
    const { j, seen, frames } = run();
    j.to([1.3, 1, 0, 0]);
    frames(4);
    const at = seen.at(-1)![0]!;
    j.free();
    frames(1);
    expect(Math.abs(seen.at(-1)![0]! - at)).toBeLessThan(0.1);
    frames(200);
    expect(seen.at(-1)).toEqual([1, 1, 0, 0]);
  });
  it('stands where it is asked at once where less motion is asked', () => {
    const { j, seen, waiting } = run(true);
    j.to([1.2, 0.9, 3, 0]);
    expect(seen).toEqual([[1.2, 0.9, 3, 0]]);
    expect(waiting()).toBe(0);
  });
});
