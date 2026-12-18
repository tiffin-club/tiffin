/*
 * Focus with the app's marks up (owner 12-18, as a video's controls): a still tap on what does nothing in the page brings the
 * header, the rail and the foot in, and the page steps back into the room they leave, whole and unchanged, so no mark lies on
 * it. A tap on it, or a sweep down, puts the marks away and it fills the screen again. Only a transform moves it: the page is
 * not told a new box, so it never lays itself out again.
 */

type Rect = { top: number; bottom: number; left: number };

/** The gap kept between the page stepped back and the marks around it. */
export const GAP = 8;

/**
 * Where the page stands stepped back: the largest copy of the screen, in its own proportions, that fits between the header, the
 * rail and the foot, centred in that room. A translate from the screen's centre, and a scale.
 */
export function clearOf(m: { head: Rect | null; rail: Rect | null; foot: (Rect | null)[] }, width: number, height: number): { x: number; y: number; scale: number } {
  if (!(width > 0 && height > 0)) return { x: 0, y: 0, scale: 1 };
  const top = (m.head?.bottom ?? 0) + GAP;
  const feet = m.foot.filter((f): f is Rect => f !== null && f.top > top);
  const bottom = (feet.length ? Math.min(...feet.map((f) => f.top)) : height) - GAP;
  const right = (m.rail && m.rail.left > width / 2 ? m.rail.left : width) - GAP, left = width - right;
  const scale = Math.min(1, (right - left) / width, (bottom - top) / height);
  return { x: (left + right) / 2 - width / 2, y: (top + bottom) / 2 - height / 2, scale: Math.round(scale * 1000) / 1000 };
}
