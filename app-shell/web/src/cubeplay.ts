import { cubeTransform, lightOf, slotOf, type Turn } from './cube.js';
import { SPRINGS, stepsOf } from './motion.js';

/** The mark and the person ride on the faces: each face carries a copy while the header's own stand back, still to be pressed (styles.css). */
function heads(cube: HTMLElement): HTMLElement[] {
  const own = cube.closest('.app')?.querySelector<HTMLElement>('.header:not([data-rides])'); if (!own) return [];
  return [...cube.querySelectorAll<HTMLElement>(':scope > .face')].map((f) => {
    const h = own.cloneNode(false) as HTMLElement; h.inert = true; h.ariaHidden = 'true'; h.dataset.rides = f.dataset.face;
    h.append(...[...own.querySelectorAll(':scope > :is(.mark, .end)')].map((e) => e.cloneNode(true))); f.append(h); return h;
  });
}

/** Plays it: the box turns and its faces darken as they go aside. What calls it off leaves the cube where it is said to stand. */
export function playTurn(cube: HTMLElement, t: Turn): () => void {
  const o = { duration: SPRINGS.cube.ms, fill: 'forwards' } as const, degs = stepsOf(t.way, t.to, o.duration);
  const all = [cube.animate(degs.map((d) => ({ transform: cubeTransform(false, d) })), o),
    ...[...cube.querySelectorAll<HTMLElement>(':scope > .face')].map((f) => { const slot = slotOf(f.dataset.face === 'profile' ? 'mine' : f.dataset.face!); return f.animate(degs.map((d) => ({ opacity: 1 - lightOf(slot, d) })), { ...o, pseudoElement: '::after' }); })];
  const ride = heads(cube);
  return () => { for (const a of all) a.cancel(); for (const h of ride) h.remove(); };
}
