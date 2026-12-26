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

/** The air between Focus's ✕ and a page that keeps the safe box: told the button's own edge, a page set its last line on it (owner 12-22, "Rises 4:18"). */
export const FOOT_AIR = 12;

/** How far up a mark of Focus's foot may stand, and the room it keeps from a page's words. */
export const FOOT_UP_MAX = 220;
const FOOT_GAP = 8;
export type Rect = { x: number; y: number; w: number; h: number };

/**
 * How far a mark of Focus's foot (✕, the page's name) stands up so that it lies on none of the page's words: for a page that
 * keeps no safe box, which is never moved itself. The least that clears them all; none where nothing within reach would.
 */
export function footUp(mark: Rect, words: readonly Rect[], most = FOOT_UP_MAX): number {
  const over = words.filter((w) => [w.x, w.y, w.w, w.h].every(Number.isFinite) && w.w > 0 && w.h > 0 && w.x < mark.x + mark.w && w.x + w.w > mark.x);
  const on = (up: number): boolean => over.some((w) => w.y < mark.y - up + mark.h && w.y + w.h > mark.y - up);
  if (!on(0)) return 0;
  return over.map((w) => Math.ceil(mark.y + mark.h - w.y + FOOT_GAP)).filter((u) => u > 0 && u <= most).sort((a, b) => a - b).find((u) => !on(u)) ?? 0;
}

/** How near the screen's edge the foot may come: clear of the home bar's own line. */
export const FOOT_LOW = 16;
/** The least room between a page's last line and the foot that sits under it. */
const FOOT_NEAR = 6;

/**
 * Where Focus's marks stand for a page's words, as how far up each goes (below nought: down). Most often a last line only
 * brushes them: then all of them sit down together, on one line still, under it. Only where that gives no room does a mark
 * stand up over the words, by itself.
 */
export function footAt(marks: readonly Rect[], words: readonly Rect[], height: number): number[] {
  const near = (down: number, room: number): boolean => marks.some((m) => words.some((w) => w.w > 0 && w.h > 0 && w.x < m.x + m.w && w.x + w.w > m.x && w.y < m.y + down + m.h && w.y + w.h + room > m.y + down));
  if (!near(0, FOOT_NEAR)) return marks.map(() => 0);
  const most = Math.floor(Math.min(...marks.map((m) => height - m.y - m.h)) - FOOT_LOW);
  for (let down = 1; down <= most; down++) if (!near(down, FOOT_NEAR)) return marks.map(() => -down);
  return marks.map((m) => footUp(m, words));
}

/** Whether the marks, each lifted by its `up`, are off every word. */
export const footClear = (marks: readonly Rect[], up: readonly number[], words: readonly Rect[]): boolean => !marks.some((m, i) => lies({ ...m, y: m.y - (up[i] ?? 0) }, words));

/** How much farther up what is said over the foot's row may stand. */
export const TURN_UP_MAX = 160;

/** How far up the rail may stand: it is tall, and what it is for is under the thumb. */
export const RAIL_UP_MAX = 260;

/** A page's words as it told them (src/play/bridge.client.js `words`), in the screen's own pixels: `x`, `y` where its frame stands. */
export const wordsOf = (at: unknown, x = 0, y = 0): Rect[] => (Array.isArray(at) ? at : []).slice(0, 300).flatMap((b) => {
  const [l, t, w, h] = Array.isArray(b) ? b as unknown[] : [];
  return [l, t, w, h].every((n) => typeof n === 'number' && Number.isFinite(n)) ? [{ x: (l as number) + x, y: (t as number) + y, w: w as number, h: h as number }] : [];
});

/** Whether a mark lies on any of these words. */
export const lies = (m: Rect, words: readonly Rect[]): boolean => words.some((w) => w.w > 0 && w.h > 0 && w.x < m.x + m.w && w.x + w.w > m.x && w.y < m.y + m.h && w.y + w.h > m.y);

/** Where the rail beside a page stands: up to where it lies on none of its words; where nowhere is free, in its place on a ground of its own (`over`). */
export function railAt(rail: Rect, words: readonly Rect[]): { up: number; over: boolean } {
  if (!lies(rail, words)) return { up: 0, over: false };
  const up = footUp(rail, words, RAIL_UP_MAX);
  return { up, over: up === 0 };
}

/** How far down its corner the pause button may stand. */
export const PAUSE_DOWN_MAX = 120;

/** Where the pause button stands: in the top right corner, or down to where it lies on none of the page's words (footUp, the other way up); where nowhere is free, in its corner, called (`over`). */
export function pauseAt(pause: Rect, words: readonly Rect[]): { down: number; over: boolean } {
  if (!lies(pause, words)) return { down: 0, over: false };
  const flip = (r: Rect): Rect => ({ ...r, y: -r.y - r.h });
  const down = footUp(flip(pause), words.map(flip), PAUSE_DOWN_MAX);
  return { down, over: down === 0 };
}

/** The room Focus's two marks take over a game, ✕ and the one beside it: a 44 px press each. */
export const PAIR = { w: 88, h: 44 };

/**
 * Where that pair stands over a game, whose whole foot is its own: on the top edge, as near its middle as it lies on none of the page's
 * words and controls; else down a side, no lower than `low`; nowhere where none of it is free. It stays where it `was` while that is free.
 */
export function topAt(taken: readonly Rect[], room: { left: number; right: number; top: number; low: number }, was?: { x: number; y: number } | null): { x: number; y: number } | null {
  const free = (x: number, y: number): boolean => x >= room.left && x + PAIR.w <= room.right && y >= room.top && y <= room.low && !lies({ x, y, ...PAIR }, taken);
  if (was && free(was.x, was.y)) return was;
  const mid = Math.round((room.left + room.right - PAIR.w) / 2);
  for (let d = 0; mid - d >= room.left; d += 4) for (const x of [mid - d, mid + d]) if (free(x, room.top)) return { x, y: room.top };
  for (let y = room.top + 4; y <= room.low; y += 4) for (const x of [room.left, room.right - PAIR.w]) if (free(x, y)) return { x, y };
  return null;
}

/** The address's form of the box, and the page's own (bridge) reading of it. */
export function safeQuery(s: Safe): string {
  return [s.top, s.right, s.bottom, s.left].join(',');
}
