import { describe, expect, it } from 'vitest';
import { V, type Mesh, type Studio } from '../web/src/opening/draw.js';
import { OBJETS } from '../web/src/opening/objets.js';
import { END, eyeAt, feet, frame, high, LOW, SIX, spot, type Frame, type Spot } from '../web/src/opening/aisle.js';
import { NX, Water } from '../web/src/opening/water.js';

/** Each screen: how wide, how much room there is over the words, and whether it is a wide one. */
const SCREENS = { 'a small phone': [320, 180, false], 'a phone': [390, 480, false], 'a large phone': [440, 590, false], 'a Duo, shut': [466, 330, false], 'a Duo stood up': [669, 570, false], 'a Duo, open': [951, 340, true], 'a laptop': [1280, 380, true], 'a desk': [1440, 560, true], 'a wide desk': [2560, 1000, true] } as const;
/** A point of the room, on the screen: from the feet of the front one, in points to the right and up. */
const seen = (f: Frame, t: number, [x, y, z]: readonly [number, number, number]): [number, number] => { const e = eyeAt(f, t), k = f.unit * f.D / (e.D - (z - e.z) * Math.cos(t) - y * Math.sin(t)); return [x * k, (y * Math.cos(t) - (z - e.z) * Math.sin(t)) * k]; };
/** The same with the eye so far to one side: it is never quite still. */
const aside = ([x, y, z]: [number, number, number], s: number): [number, number, number] => [x * Math.cos(s) - z * Math.sin(s), y, x * Math.sin(s) + z * Math.cos(s)], DRIFT = .022;
const studio = { mesh: (m: Mesh) => ({ ...m }), pour: (o: Mesh, m: Mesh) => { Object.assign(o, m); } } as unknown as Studio;
/** All points of each of them, at work, a fan so far open, standing at the middle of the floor. */
const shapes = (['fan', 'sphere', 'lamp', 'jar', 'parasol', 'clock'] as const).map((kind) => {
  const o = OBJETS[kind](studio), q = o.size ?? 1, P: [number, number, number][] = [];
  return { kind, at: ({ turn, open }: Spot): [number, number, number][] => { P.length = 0; const room = V.all(V.rz(-(o.lean ?? 0)), V.ry(o.face + turn), V.size(q, q, q));
    for (const part of o.parts(0, { now: new Date(2026, 0, 1, 10, 10), act: kind === 'fan' ? open : 1, grow: 1, t: 2 })) { const m = part.m as unknown as Mesh, M = V.mul(room, part.O);
      for (let i = 0; i < m.v.length; i += 16) { let [a, b, c] = [m.v[i]!, m.v[i + 1]!, m.v[i + 2]!]; if (m.lathe > .5) { const g = c + m.v[i + 6]! * Math.PI * (part.turn ?? 1); [a, c] = [a * Math.cos(g), -a * Math.sin(g)]; } P.push([0, 1, 2].map((r) => M[r]! * a + M[4 + r]! * b + M[8 + r]! * c + M[12 + r]!) as [number, number, number]); } }
    return P; } };
});

describe('the two rows of the sign-in, and the eye that goes along them (opening/aisle.ts)', () => {
  it('leaves air round each of the six on every screen: none is cut by its edge, and the front one takes less than two thirds of it', { timeout: 60000 }, () => {
    for (const [name, [W, room, wide]] of Object.entries(SCREENS)) {
      const f = frame(W, room, wide);
      for (const s of shapes) for (let d = 1 - SIX / 2; d <= SIX / 2; d++) {
        const p = spot(d, f), on = s.at(p).map(([x, y, z]) => seen(f, f.tilt, [p.x + x * p.k, y * p.k, p.z + z * p.k])), left = Math.min(...on.map((q) => q[0])), right = Math.max(...on.map((q) => q[0]));
        expect(Math.max(-left, right), `${s.kind}, ${d} from the front, on ${name}`).toBeLessThan(W / 2);
        if (!d) expect(right - left, `${s.kind} at the front of ${name}`).toBeLessThan(W * .64);
      }
    }
  });

  it('has whoever looks go along them: all go by the same way, the near ones faster than the far ones', () => {
    for (const [name, [W, room, wide]] of Object.entries(SCREENS)) {
      const f = frame(W, room, wide), pace = (d: number): number => { const at = (q: number): number => { const p = spot(q, f); return seen(f, f.tilt, [p.x, 0, p.z])[0]; }; return (at(d + .01) - at(d - .01)) / .02 / f.unit; };
      for (let d = -END + .05; d < END - .02; d += .05) { expect(pace(d), `near, ${d.toFixed(2)} on ${name}`).toBeGreaterThan(.2); expect(pace(d + SIX / 2), `far, ${d.toFixed(2)} on ${name}`).toBeGreaterThan(.2); }
      expect(pace(0) / pace(SIX / 2), `on ${name}`).toBeGreaterThan(1.5);
    }
  });

  it('lets none be seen going from one row to the other, nor jump on the way', () => {
    const f = frame(390, 480, false);
    for (const s of [1, -1]) { expect(spot(s * (END - .01), f).there).toBeLessThan(.01); expect(spot(s * (END + .01), f).there).toBeLessThan(.01); }
    for (let d = 1 - SIX / 2; d <= SIX / 2; d++) expect(spot(d, f).there, 'at rest each is whole').toBe(1);
    for (let d = -3; d < 3; d += .01) { const a = spot(d, f), b = spot(d + .01, f); if (Math.min(a.there, b.there) > .02) expect(Math.hypot(b.x - a.x, b.z - a.z), `from ${d.toFixed(2)}`).toBeLessThan(.05); }
  });

  it('may be looked at from just over the floor to as high as the furthest still stands under what is at the top', () => {
    for (const [name, [W, room, wide]] of Object.entries(SCREENS)) {
      const f = frame(W, room, wide), over = room + 28, top = high(f, over);
      expect(top - LOW, `on ${name}`).toBeGreaterThan(.35);
      for (const s of shapes) { const p = spot(SIX / 2, f); expect(Math.max(...s.at(p).map(([x, y, z]) => seen(f, top, [p.x + x * p.k, y * p.k, p.z + z * p.k])[1])), `${s.kind} on ${name}`).toBeLessThan(over + 12); }
    }
  });

  it('cuts none of the near ones by the edge, nor lets the front one down into the words, however high the eye goes and wherever it drifts', { timeout: 60000 }, () => {
    for (const [name, [W, room, wide]] of Object.entries(SCREENS)) {
      const f = frame(W, room, wide), top = high(f, room + 28);
      for (const t of [LOW, f.tilt, (f.tilt + top) / 2, top]) for (const s of shapes) for (const d of [-1, 0, 1]) {
        const p = spot(d, f), P = s.at(p);
        for (const drift of [-DRIFT, DRIFT]) {
          const on = P.map(([x, y, z]) => seen(f, t, aside([p.x + x * p.k, y * p.k, p.z + z * p.k], drift))), out = Math.max(...on.map((q) => Math.abs(q[0]))), low = Math.min(...on.map((q) => q[1]));
          expect(out, `${s.kind}, ${d} from the front, seen from ${t.toFixed(2)} on ${name}`).toBeLessThan(W / 2 - 8);
          expect(low, `the feet of ${s.kind}, ${d} from the front, seen from ${t.toFixed(2)} on ${name}`).toBeGreaterThan(-feet(f) - 2);
        }
      }
    }
  });

  it('carries the waves with the floor that goes by', () => {
    const still = new Water({ x: 0, z: 0, w: 4, d: 4 }), gone = new Water({ x: 0, z: 0, w: 4, d: 4 });
    for (const w of [still, gone]) w.drop(.5, 0, .15, 1.5);
    let dx = 0;
    for (let i = 0; i < 40; i++) { gone.slide(-.031); dx -= .031; for (const w of [still, gone]) w.tick(1 / 60); }
    expect(Math.abs(dx)).toBeGreaterThan(10 * 8 / NX);
    let most = 0;
    for (let x = -.6; x <= 1.4; x += .05) { const a = still.here(x, .2)[0], b = gone.here(x + dx, .2)[0]; most = Math.max(most, Math.abs(a)); expect(Math.abs(a - b)).toBeLessThan(.004); }
    expect(most).toBeGreaterThan(.012);
  });
});
