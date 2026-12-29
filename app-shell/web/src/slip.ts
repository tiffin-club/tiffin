import { way } from './motion.js';

/*
 * The line to paste as it goes into the face of the AI that was pressed (PasteAgent.tsx), in numbers alone. It is as narrow as `to` of itself
 * when it is there; up goes faster than across, and it is stretched on the way. When it is in, the place
 * it is pasted in stands there, the face in its own field after `lands`, and the AI opens after `hold`: `ms` and `hold`
 * together stay well within a second, which is as long as Safari lets a page open a tab after a press.
 */
export const SLIP = { stiffness: 225, damping: 25.8, ms: 420, hold: 400, to: .24, up: 1.3, tall: .5, unfold: 460, lands: 360, steps: 24 };
const spring = way(0, 1, SLIP);
export interface Slip { x: number; y: number; wide: number; tall: number; round: number; on: 0 | 1 }
/** Where it is `ms` after the press, on its way `dx` and `dy` from where it lay. */
export function slipAt(ms: number, dx: number, dy: number): Slip {
  const u = Math.min(1, spring.at(ms) / spring.at(SLIP.ms)), v = Math.min(1, spring.at(ms * SLIP.up) / spring.at(SLIP.ms * SLIP.up)), k = 1 + (SLIP.to - 1) * u;
  return { x: dx * u, y: dy * v, wide: k, tall: k * (1 + SLIP.tall * Math.sin(Math.PI * u)), round: 20 + 16 * u, on: u > .9 ? 0 : 1 };
}
/** The whole way, for the browser to go by itself. */
export const slipFrames = (dx: number, dy: number): { transform: string; borderRadius: string; opacity: number }[] => Array.from({ length: SLIP.steps + 1 }, (_, i) => {
  const s = slipAt(i / SLIP.steps * SLIP.ms, dx, dy);
  return { transform: `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) scale(${s.wide.toFixed(4)},${s.tall.toFixed(4)})`, borderRadius: `${s.round.toFixed(1)}px`, opacity: s.on };
});
