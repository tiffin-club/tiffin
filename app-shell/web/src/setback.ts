/*
 * A work called back (docs/INTERACTION_SPEC.md §1): it stands back whole, playing on, and what is the app's stands around it, on the ground
 * behind it: the rail at its side, its name and the line to say what to change under it. Nothing of the app's lies on the work, and the work
 * is not laid out anew: only seen smaller. A press on it, and it has the screen again (BackTo.tsx).
 */

/** The room between the work and what stands around it. */
export const BACK_AIR = 10;
/** A work is never seen smaller than this: under the keys of a phone its foot goes behind the line instead. */
export const BACK_LEAST = 0.5;

export interface Room { /** The stage, in the app's own pixels. */ w: number; h: number; /** The device's own inset at the top. */ top: number; /** Where what stands under the work begins, and what stands beside it. */ foot: number; side: number }
export interface Back { s: number; x: number; y: number }

/** Where the work stands in the room that is left: as large as it can be, in the middle across, its own first line no higher than it was. */
export function backIn({ w, h, top, foot, side }: Room): Back {
  const across = (side - 2 * BACK_AIR) / w;
  // Its edge goes up under the device's bar, so that what the page keeps clear of that bar is where it was.
  const down = Math.max(0, (foot - BACK_AIR - top) / (h - top)), high = top * (1 - Math.min(down, across));
  const s = Math.max(BACK_LEAST, Math.min(1, across, high >= BACK_AIR ? down : (foot - 2 * BACK_AIR) / h));
  return { s, x: BACK_AIR + Math.max(0, (side - 2 * BACK_AIR - w * s) / 2), y: Math.max(BACK_AIR, top * (1 - s)) };
}

/** The same, begun under what stands in the top corner (`head`, its foot): smaller where it has to be, and whole. */
export function under(b: Back, head: number, { w, h, foot, side }: Omit<Room, 'top'>): Back {
  if (b.y >= head) return b;
  const s = Math.max(BACK_LEAST, Math.min(b.s, (foot - BACK_AIR - head) / h));
  return { s, x: BACK_AIR + Math.max(0, (side - 2 * BACK_AIR - w * s) / 2), y: head };
}
