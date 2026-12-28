import { describe, expect, it } from 'vitest';
import { V, type Mesh, type Studio } from '../web/src/opening/draw.js';
import { OBJETS } from '../web/src/opening/objets.js';
import { LEAN_CARD } from '../web/src/opening/spin.js';
import { EYE, HIDDEN, opened, placed, ROUND, STAND } from '../web/src/opening/stand.js';

describe('the ring round a work\'s card (opening/Reach.tsx)', () => {
  it('has each of the ring stand round the card on one floor as large as it is made, and go by it: never over it, through it or off the screen', { timeout: 60000 }, () => {
    const { D, tilt, w, h, drop, side } = STAND, sin = Math.sin(tilt), cos = Math.cos(tilt);
    const studio = { mesh: (m: Mesh) => ({ ...m }), pour: (o: Mesh, m: Mesh) => { Object.assign(o, m); } } as unknown as Studio;
    for (const kind of ROUND) {
      const o = OBJETS[kind](studio), q = o.size ?? 1;
      for (const d of [...Array.from({ length: 51 }, (_, i) => (i - 25) / 10), HIDDEN, -HIDDEN]) for (const [right, front] of /* upright, and as far over as the water ever leans it */ [[0, 0], ...Array.from({ length: 8 }, (_, i) => [LEAN_CARD * Math.cos(i * Math.PI / 4), LEAN_CARD * Math.sin(i * Math.PI / 4)])] as [number, number][]) {
        // Its every point, the tallest and widest it is made: on the screen from the foot of the card, in the card's own size.
        const p = placed(d), room = V.mul(V.at(p.x, 0, p.z), V.all(V.rz(-(o.lean ?? 0) - right), V.rx(front), V.ry(o.face + p.turn), V.size(q * 1.06, q * 1.05, q * 1.06)));
        let out = 0, top = 9, foot = -9, over = 0, before = 0, behind = 0;
        for (const act of kind === 'fan' ? [opened(d)] : [0, 1]) for (const part of o.parts(0, { now: new Date(2026, 0, 1, 10, 10), act, grow: 1, t: 2 })) {
          const m = part.m as unknown as Mesh, at = V.mul(room, part.O);
          for (let i = 0; i < m.v.length; i += 8) {
            let [a, b, c] = [m.v[i]!, m.v[i + 1]!, m.v[i + 2]!];
            if (m.lathe > .5) { const g = c + m.v[i + 6]! * Math.PI * (part.turn ?? 1); [a, c] = [a * Math.cos(g), -a * Math.sin(g)]; }
            const [x, y, z] = [0, 1, 2].map((r) => at[r]! * a + at[4 + r]! * b + at[8 + r]! * c + at[12 + r]!) as [number, number, number], k = D / (D - z * cos - y * sin), sx = Math.abs(x * k), sy = (z * sin - y * cos) * k, off = y * sin + z * cos;
            out = Math.max(out, sx); top = Math.min(top, sy); foot = Math.max(foot, sy);
            if (Math.abs(x) < w / 2) { if (off > 0) { before = Math.max(before, off); if (sy < 0) over = Math.max(over, Math.min(-sy, w / 2 - sx)); } else behind = Math.max(behind, -off); }
          }
        }
        const says = `${kind}, ${d.toFixed(1)} from the front${right || front ? `, leaning ${right.toFixed(2)}, ${front.toFixed(2)}` : ''}`;
        expect(out, `${says}: at the edge of the screen`).toBeLessThan(side + (right || front ? .03 : .02));
        expect(over, `${says}: over the card`).toBeLessThan(.04); expect(Math.min(before, behind), `${says}: through the card`).toBeLessThan(.04);
        if (Math.abs(d) < .01) { expect(top, `${says}: under the card`).toBeGreaterThan(.1); expect(foot, `${says}: above the words`).toBeLessThan(drop + .02); }
        if (Math.abs(Math.abs(d) - 1) < .01) expect(out, `${says}: it stands clear of the edge`).toBeLessThan(side - .06);
        if (Math.abs(d) >= HIDDEN) { /* also where the eye has moved a little to the side */ expect(out, `${says}: out of sight`).toBeLessThan(w / 2 - .06); expect(-top).toBeLessThan(h); }
      }
    }
  });

  it('never shows that nothing is drawn behind the card, however far the eye goes to the side, up or down', { timeout: 60000 }, () => {
    const { D, tilt, w, h } = STAND, face = [0, Math.sin(tilt), Math.cos(tilt)] as const;
    const studio = { mesh: (m: Mesh) => ({ ...m }), pour: (o: Mesh, m: Mesh) => { Object.assign(o, m); } } as unknown as Studio;
    for (const kind of ROUND) for (const d of [HIDDEN, 2.2, 2.5, -2.2, -HIDDEN]) {
      const o = OBJETS[kind](studio), q = o.size ?? 1, p = placed(d), room = V.mul(V.at(p.x, 0, p.z), V.all(V.rz(-(o.lean ?? 0)), V.ry(o.face + p.turn), V.size(q * 1.06, q * 1.05, q * 1.06)));
      for (const part of o.parts(0, { now: new Date(2026, 0, 1, 10, 10), act: kind === 'fan' ? opened(d) : 1, grow: 1, t: 2 })) {
        const m = part.m as unknown as Mesh, at = V.mul(room, part.O);
        for (const yaw of [-EYE.side, 0, EYE.side]) for (const t of [tilt - EYE.down, tilt + EYE.up]) {
          const eye = [Math.sin(yaw) * Math.cos(t) * D, Math.sin(t) * D, Math.cos(yaw) * Math.cos(t) * D] as const, from = face[1] * eye[1] + face[2] * eye[2];
          let aside = 0, high = 0, low = 9;
          for (let i = 0; i < m.v.length; i += 16) {
            let [a, b, c] = [m.v[i]!, m.v[i + 1]!, m.v[i + 2]!];
            if (m.lathe > .5) { const g = c + m.v[i + 6]! * Math.PI * (part.turn ?? 1); [a, c] = [a * Math.cos(g), -a * Math.sin(g)]; }
            const [x, y, z] = [0, 1, 2].map((r) => at[r]! * a + at[4 + r]! * b + at[8 + r]! * c + at[12 + r]!) as [number, number, number];
            // Where the line from the eye to it goes through the board the card is.
            const u = from / (from - face[1] * y - face[2] * z), up = Math.cos(tilt) * (eye[1] + (y - eye[1]) * u) - Math.sin(tilt) * (eye[2] + (z - eye[2]) * u);
            aside = Math.max(aside, Math.abs(eye[0] + (x - eye[0]) * u)); high = Math.max(high, up); low = Math.min(low, up);
          }
          const says = `${kind}, ${d} from the front, seen from ${yaw}, ${t.toFixed(2)}`;
          expect(aside, says).toBeLessThan(w / 2 - .06); expect(high, says).toBeLessThan(h - .3); expect(low, says).toBeGreaterThan(.3);
        }
      }
    }
  });
});
