import type { Drawer } from '../../src/page/kinds.js';
import { fansOf } from '../../src/page/kinds.js';
import type { PageInfo } from './api.js';

/** Let go: past 28% of its width, or on its way left at more than .4 px a ms. A hand that stopped first is not on its way. */
export function letsGo(d: number, width: number, pts: readonly (readonly [at: number, x: number])[]): boolean {
  const [t0, x0] = pts[0]!, [t1, x1] = pts.at(-1)!;
  return d < -width * .28 || (x1 - x0) / Math.max(1, t1 - t0) < -.4;
}

/** What the drawer has before its answer comes: the kinds of the works in hand, and the makers followed among them. */
export function fromHand(works: readonly PageInfo[]): Drawer {
  const seen = works.filter((p) => p.cover || p.slides), people = new Map<string, Drawer['people'][number]>();
  for (const p of works) if (p.followed && p.maker && !people.has(p.maker.name)) people.set(p.maker.name, { page: p.id, ...p.maker });
  return { kinds: fansOf(seen), libs: [], people: [...people.values()].slice(0, 3) };
}
