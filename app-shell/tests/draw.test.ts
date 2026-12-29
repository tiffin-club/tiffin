import { expect, it } from 'vitest';
import { DRAW, drawAt, liftAt, outline, pullAt, type Box } from '../web/src/draw.js';

// The four moments of the button that draws out into the field: idle, pressed (170 ms), on its way (110 ms after it was let go at 180) and there.
const button: Box = [274, 764, 100, 56], field: Box = [16, 482, 358, 60], near = (a: number, b: number, by = .7): void => { expect(Math.abs(a - b), `${a} is not ${b}`).toBeLessThanOrEqual(by); };
it('pressed, it is pulled 16 px to the left and gets a little thinner', () => {
  const p = pullAt(170, button); near(p.box[2], 115.6); near(p.box[3], 55); near(p.box[0] + p.box[2], 374, .01); near(p.a[2], 27.5); near(p.b[2], 26.9); expect(pullAt(0, button).box).toEqual(button);
});
// The picture was taken 4 ms before the time it names.
it('let go, its left end runs ahead, thin, and the right end stays where it was pressed', () => {
  const from = pullAt(180, button).box, p = drawAt(105.5, from, field, 844); near(p.box[2], 240.2, 1.5); near(p.box[3], 49.1, 1); near(p.a[2], 24.5); near(p.b[2], 17.7, .8); near(p.box[0] + p.box[2], 374, .01); near(p.box[1] + p.box[3] / 2, 792, 1);
});
it('and it stands as the field, no edge past it at the right', () => {
  const p = drawAt(DRAW.ms, button, field, 552); near(p.box[0], 16); near(p.box[2], 358, .8); near(p.box[1], 482); near(p.box[3], 60); near(p.b[2], 30);
  for (let t = 0; t <= DRAW.ms; t += 20) { const q = drawAt(t, button, field); expect(q.box[0] + q.box[2]).toBeLessThanOrEqual(374.01); expect(q.box[0]).toBeGreaterThan(16 - .03 * 258); }
});
it('its glass comes on its own, in 380 ms', () => { expect(liftAt(0)).toBe(0); near(liftAt(110), .745, .01); expect(liftAt(380)).toBe(1); });
it('its outline is one closed line round it, and one that stands close melts into it', () => {
  const xs = (d: string): number[] => [...d.matchAll(/[ML]([\d.-]+) /g)].map((m) => Number(m[1])), one = outline([pullAt(0, button)]), far = outline([pullAt(0, button), { box: [16, 764, 196, 56] }]), close = outline([pullAt(170, button), { box: [16, 764, 238, 56] }]);
  near(Math.min(...xs(far.split('Z')[1]!)), 274, 1); near(Math.max(...xs(far.split('Z')[1]!)), 374, 1); near(Math.min(...xs(one)), 302, 1); near(Math.max(...xs(one)), 346, 1); expect([one, far, close].map((d) => d.split('Z').length - 1)).toEqual([1, 2, 1]);
});
it('alone it has nothing to melt into, and is said in its two round ends: on the same line, in a few words', () => {
  const p = drawAt(105.5, button, field), away: Box = [-900, 764, 40, 56], walked = outline([p, { box: away }]).split('Z').find((d) => !d.startsWith('M-'))!, line = [...walked.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  const d = outline([p]), ends = [...d.matchAll(/(?:[ML]|A[\d.]+ [\d.]+ 0 \d 1 )([\d.-]+) ([\d.-]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  expect(ends.length).toBe(5); expect(d.length).toBeLessThan(140); expect(line.length).toBeGreaterThan(100);
  for (const [x, y] of ends) expect(Math.min(...line.map(([a, b]) => Math.hypot(a - x, b - y)))).toBeLessThan(1.2);
});
