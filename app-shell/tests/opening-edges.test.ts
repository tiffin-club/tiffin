import { describe, expect, it } from 'vitest';
import type { Mesh, Studio, V3 } from '../web/src/opening/draw.js';
import { OBJETS } from '../web/src/opening/objets.js';

/** How much room a mesh takes up, told by where its corners look: less than nothing where they look inward, nothing for an open sheet. */
const room = (m: Mesh, turn: number): number => {
  const at = (i: number, of: number): V3 => {
    const j = i * 8 + of, x = m.v[j]!, y = m.v[j + 1]!, a = m.v[i * 8 + 2]! + m.v[i * 8 + 6]! * Math.PI * turn;
    return m.lathe > .5 ? [x * Math.cos(a), y, -x * Math.sin(a)] : [x, y, m.v[j + 2]!];
  };
  let sum = 0;
  for (let t = 0; t + 2 < m.ix.length; t += 3) {
    const c = [m.ix[t]!, m.ix[t + 1]!, m.ix[t + 2]!], [a, b, d] = c.map((i) => at(i, 0)) as [V3, V3, V3], u = b.map((x, k) => x - a[k]!), w = d.map((x, k) => x - a[k]!);
    const size = Math.hypot(u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!) / 2;
    sum += c.map((i) => at(i, 3)).reduce((s, n) => s + n[0] * a[0] + n[1] * a[1] + n[2] * a[2], 0) / 9 * size;
  }
  return sum;
};

describe('the light behind the objets, in the dark (opening/draw.ts)', () => {
  it('finds every part of every one of them looking outward: at an edge that is all that tells the lit side from the other', () => {
    const studio = { mesh: (m: Mesh) => ({ ...m }), pour: (o: Mesh, m: Mesh) => { Object.assign(o, m); } } as unknown as Studio;
    for (const kind of Object.keys(OBJETS) as (keyof typeof OBJETS)[]) for (const act of [0, 1]) OBJETS[kind](studio).parts(0, { now: new Date(2026, 0, 1, 10, 10), act, grow: 1, t: 2 }).forEach((part, i) => {
      expect(room(part.m as unknown as Mesh, part.turn ?? 1), `${kind}, part ${i}, ${act ? 'open' : 'closed'}`).toBeGreaterThan(-1e-7);
    });
  });
});
