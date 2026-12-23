import { sameDay } from './dates.js';

/*
 * Mine as three shelves (the Mine redesign, C2), worked out once when the covers come, so a cover played stays on its
 * shelf until the next visit. DOM-free, with its own types (a test of it must not pull in api.ts).
 * By upload, latest first (owner 12-23: "올리다 보니까 그게 없구만"). One tiffin stands on one shelf (P1-7, audit 12-21):
 * first, every tiffin with a chapter of the latest upload day, under that day's name ('Today');
 * Continue: of the rest, a tiffin they began and did not finish;
 * All: every other tiffin, each day's first one marked with its date (MineCovers.tsx).
 */
type Shelved = { count: number; seen: number; latest: number };

export function shelvesOf<C extends Shelved>(covers: readonly C[]): { recent: C[]; going: C[]; all: C[] } {
  const sorted = [...covers].sort((a, b) => b.latest - a.latest);
  const recent = sorted.filter((c) => sameDay(c.latest, sorted[0]!.latest));
  const rest = sorted.slice(recent.length);
  const going = rest.filter((c) => c.seen > 0 && c.seen < c.count);
  return { recent, going, all: rest.filter((c) => !going.includes(c)) };
}

const GAP = 10;
/** How tall a grid's card is at `cols` across: a face 0.7 as wide as tall, and what stands under it. */
export const cardOf = (w: number, cols: number, under: number): number => (w - (cols - 1) * GAP) / cols / 0.7 + under;

/**
 * A grid, as many whole cards as fit the box (P1-8): three across on a phone, more on a wide screen, each card the
 * shelves' shape (a face 0.7 as wide as tall, what stands under it `under` px), and as many rows as fit whole. Where all
 * `n` of them fit in fewer across, they stand larger.
 */
export function gridOf(w: number, h: number, n = Infinity, under = 30): { cols: number; rows: number } {
  const min = w >= 720 ? 160 : 108;
  const most = Math.max(2, Math.floor((w + GAP) / (min + GAP)));
  const fit = (cols: number): number => Math.floor((h + GAP) / (cardOf(w, cols, under) + GAP));
  for (let cols = 2; cols < most; cols++) if (cols * fit(cols) >= n) return { cols, rows: fit(cols) };
  return { cols: most, rows: Math.max(1, fit(most)) };
}

/** The page dots shown, [from, to): as many as fit one line, the page at among them, kept near the middle as pages turn. */
export function dotsOf(n: number, at: number, fit: number): [number, number] {
  const k = Math.max(1, Math.min(n, fit));
  const from = Math.max(0, Math.min(n - k, at - Math.floor(k / 2)));
  return [from, from + k];
}
