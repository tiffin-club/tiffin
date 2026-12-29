import { expect, it } from 'vitest';
import { DRAW, DROP, drawAt, dropAt, liftAt, outline, pullAt, seatsFor, type Box } from '../web/src/draw.js';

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
  expect(far).toBe(one + outline([{ box: [16, 764, 196, 56] }])); near(Math.min(...xs(one)), 302, 1); near(Math.max(...xs(one)), 346, 1); expect([one, far, close].map((d) => d.split('Z').length - 1)).toEqual([1, 2, 1]);
});
it('alone it has nothing to melt into, and is said in its two round ends: on the same line, in a few words', () => {
  const p = drawAt(105.5, button, field), away: Box = [-900, 764, 40, 56], /* Two that stand close have all of them walked. */ walked = outline([p, { box: away }, { box: away }]).split('Z').find((d) => !d.startsWith('M-'))!, line = [...walked.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  const d = outline([p]), ends = [...d.matchAll(/(?:[ML]|A[\d.]+ [\d.]+ 0 \d 1 )([\d.-]+) ([\d.-]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  expect(ends.length).toBe(5); expect(d.length).toBeLessThan(140); expect(line.length).toBeGreaterThan(100);
  for (const [x, y] of ends) expect(Math.min(...line.map(([a, b]) => Math.hypot(a - x, b - y)))).toBeLessThan(1.2);
});

// The faces of the AIs come out of the field as one drop: 190, 260, 340 and 700 ms after the button was let go, over a field that is still running out. The pictures were taken up to 11 ms before the time they name.
it('the faces rise out of the field in one drop, which runs to the left and lets go of it', () => {
  const from = pullAt(180, button).box, at = (ms: number) => { const bar = drawAt(ms, from, field, 552).box, d = dropAt(ms, bar); return { up: bar[1] + bar[3] / 2 - d.a[1], long: d.a[0] - d.b[0], a: d.a[2], b: d.b[2], k: d.k, seen: d.faces.filter((f) => f.on > .5).length }; };
  for (const [ms, up, long, a, b, k, seen] of [[179, 45.1, 0, 26.1, 26.1, 36, 0], [259, 70.7, 58.5, 31.4, 28.4, 36, 2], [339.5, 75.4, 125.7, 32, 24.8, 28.4, 3], [700, 74, 150.6, 32, 23, 10, 4]] as const) {
    const p = at(ms); near(p.up, up, 1); near(p.long, long, 1.5); near(p.a, a, .5); near(p.b, b, .5); near(p.k, k, .5); expect(p.seen, `${ms} ms`).toBe(seen);
  }
});
it('at 260 ms it and the field are one piece, at 700 ms two', () => {
  const pieces = (ms: number): number => { const bar = drawAt(ms, pullAt(180, button).box, field, 552); return outline([bar, dropAt(ms, bar.box)]).split('Z').length - 1; }; expect([pieces(260), pieces(DROP.ms), pieces(700)]).toEqual([1, 2, 2]);
});
it('a face has its place from the right, the first the largest, and as many as there are go in', () => {
  expect(seatsFor(4, 358)).toEqual([[32, 48], [86, 42], [135, 37], [180, 33]]); expect(seatsFor(2, 358)).toEqual([[32, 48], [86, 42]]);
  for (const [n, w] of [[6, 358], [8, 358], [7, 288]] as const) { const s = seatsFor(n, w); expect(s.length).toBe(n); expect(s.at(-1)![0] + 24).toBeLessThanOrEqual(w); }
  const d = dropAt(700, field, seatsFor(2, 358)); near(d.a[0] - d.b[0], 55, .8);
});
