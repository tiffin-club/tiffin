import { cubeTransform, lightOf, slotOf, type Turn } from './cube.js';
import { SPRINGS, stepsOf } from './motion.js';

/** Plays it: the box turns and its faces darken as they go aside. What calls it off leaves the cube where it is said to stand. */
export function playTurn(cube: HTMLElement, t: Turn): () => void {
  const o = { duration: SPRINGS.cube.ms, fill: 'forwards' } as const, degs = stepsOf(t.way, t.to, o.duration);
  const all = [cube.animate(degs.map((d) => ({ transform: cubeTransform(false, d) })), o),
    ...[...cube.querySelectorAll<HTMLElement>(':scope > .face')].map((f) => { const slot = slotOf(f.dataset.face === 'profile' ? 'mine' : f.dataset.face!); return f.animate(degs.map((d) => ({ opacity: 1 - lightOf(slot, d) })), { ...o, pseudoElement: '::after' }); })];
  return () => { for (const a of all) a.cancel(); };
}
