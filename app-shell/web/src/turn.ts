/*
 * Mine's page turn (owner 12-09: "책 넘기듯"): the pages lie in a stack; a sweep from the right edge inward lifts the page
 * on stage and swings it over its left edge (the spine), uncovering the next. A sweep the other way brings the page
 * behind back over. The angle follows the finger; Pages.tsx lets the transition carry it the rest of the way on release.
 */

/** A turned-over page lies at this angle, its back to the viewer (hidden). */
const OVER = -180;
/** At the first or last page there is nothing to uncover: the corner lifts this far, no more. */
const EDGE_MAX = 36;

/** Layers: the page beneath, its shadow, the page on stage, the shadow when a page comes back, the page coming back. */
const BENEATH = 1, SHADE_OVER = 2, STAGE = 3, SHADE_BACK = 4, BACK = 5;

/** How far a sweep has turned a page, 0 (flat) to 1 (over), with a slow start so a small touch only lifts the corner. */
const lift = (dx: number, w: number): number => { const t = Math.min(1, Math.abs(dx) / (w * .9)); return t * t * (3 - 2 * t); };

/** Where page i lies, with page `at` on stage and the finger `dx` along: its angle about the left edge, and its layer. */
export function turnOf(i: number, at: number, dx: number, w: number, edge: boolean): { angle: number; z: number } {
  const t = lift(dx, w);
  if (i === at) return { angle: dx < 0 ? Math.max(OVER, -t * (edge ? EDGE_MAX : 180)) : 0, z: STAGE };
  if (i === at - 1) return { angle: dx > 0 && !edge ? OVER + t * 180 : OVER, z: BACK };
  return { angle: 0, z: i < at ? BACK : BENEATH };
}

/** How dark the page beneath lies while another passes over it: none at rest and none once it is turned, most midway. */
export const shadeOf = (dx: number, w: number): number => { const t = lift(dx, w); return .4 * Math.sin(t * Math.PI); };

/** A sweep up or down the screen as the sweep along it a page turn is made of: three fifths of the height is all the way across. */
export const sweepOf = (dy: number, w: number, h: number): number => dy * (w / (h * .6));

/** Where a released sweep leaves the person: on to the next page (1), back to the one behind (-1), or where they were (0). */
export const stepOf = (sweep: number, v: number, w: number): -1 | 0 | 1 => sweep < -w * .2 || v < -.45 ? 1 : sweep > w * .2 || v > .45 ? -1 : 0;
