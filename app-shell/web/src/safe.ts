/**
 * The safe box a page keeps its controls in: how much of each edge the app's own marks lie over it, in
 * pixels. The page hears it as --tf-safe-top|right|bottom|left (src/play/bridge.client.js): first as ?tfsafe= so
 * its first frame is right, then as {tiffin:'safe'} whenever it changes, since a changed address would load the page again.
 */
export type Safe = { top: number; right: number; bottom: number; left: number };

/** The header's room under the status bar (4 + 44 + 8, stage.ts headerBottom). */
export const HEAD = 56;

/** A mark the app draws over the page, as the screen has it; `corner` keeps the page clear of it on both edges it touches; `edge`
 * names the one edge it pushes in (Focus's ✕ at the foot: the page keeps its width, its foot clears the button). */
export type Mark = { x: number; y: number; w: number; h: number; corner?: boolean; edge?: keyof Safe };

/**
 * The safe box from what the app draws over the page now (#spec 12-16 ④): the page runs under the whole screen (styles.css `.pages`,
 * full bleed), and every mark the app draws pushes in the edge it lies nearest, never less than the device's own (`device`: the
 * notch or island, the home bar, a rounded side; stage.ts deviceInsets). A corner mark pushes in both its edges. Nothing drawn: the
 * device's insets alone. Measured, not counted from constants, so the box is what the screen shows (12-16: Focus's ⛶ lay over a page told 0).
 */
export function boxOf(marks: readonly Mark[], width: number, height: number, device: Safe): Safe {
  const box = { ...device };
  for (const m of marks) {
    if (m.w <= 0 || m.h <= 0) continue;
    const need = { top: m.y + m.h, right: width - m.x, bottom: height - m.y, left: m.x + m.w };
    if (m.edge) { box[m.edge] = Math.max(box[m.edge], need[m.edge]); continue; }
    if (m.corner) {
      const v = need.top <= need.bottom ? 'top' : 'bottom', h = need.left <= need.right ? 'left' : 'right';
      box[v] = Math.max(box[v], need[v]); box[h] = Math.max(box[h], need[h]);
      continue;
    }
    const edge = (Object.keys(need) as (keyof Safe)[]).reduce((a, k) => (need[k] < need[a] ? k : a));
    box[edge] = Math.max(box[edge], need[edge]);
  }
  return { top: Math.round(box.top), right: Math.round(box.right), bottom: Math.round(box.bottom), left: Math.round(box.left) };
}

/** How far up a mark of Focus's foot may stand, and the room it keeps from a page's words. */
export const FOOT_UP_MAX = 220;
const FOOT_GAP = 8;
type Rect = { x: number; y: number; w: number; h: number };

/**
 * How far a mark of Focus's foot (✕, the page's name) stands up so that it lies on none of the page's words: for a page that
 * keeps no safe box, which is never moved itself. The least that clears them all; none where nothing within reach would.
 */
export function footUp(mark: Rect, words: readonly Rect[]): number {
  const over = words.filter((w) => [w.x, w.y, w.w, w.h].every(Number.isFinite) && w.w > 0 && w.h > 0 && w.x < mark.x + mark.w && w.x + w.w > mark.x);
  const on = (up: number): boolean => over.some((w) => w.y < mark.y - up + mark.h && w.y + w.h > mark.y - up);
  if (!on(0)) return 0;
  return over.map((w) => Math.ceil(mark.y + mark.h - w.y + FOOT_GAP)).filter((u) => u > 0 && u <= FOOT_UP_MAX).sort((a, b) => a - b).find((u) => !on(u)) ?? 0;
}

/** The address's form of the box, and the page's own (bridge) reading of it. */
export function safeQuery(s: Safe): string {
  return [s.top, s.right, s.bottom, s.left].join(',');
}
