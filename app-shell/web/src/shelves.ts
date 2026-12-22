/*
 * Mine as three shelves (the Mine redesign, C2), worked out once when the covers come, so a cover played stays on its
 * shelf until the next visit. DOM-free, with its own types (a test of it must not pull in api.ts).
 * One tiffin stands on one shelf (P1-7, audit 12-21: New 18 and Continue 3 all came again in All), Continue first:
 * Continue: a tiffin they began and did not finish, a new chapter in it or not.
 * New: a tiffin not begun whose latest chapter they have not seen and that came since their last visit (P2-18: New was
 * every unseen tiffin, 18 of them).
 * All: every other tiffin, by when it began, so it never moves.
 */
type Shelved = { count: number; seen: number; fresh: boolean; latest: number; began: number };

export function shelvesOf<C extends Shelved>(covers: readonly C[], since: number): { fresh: C[]; going: C[]; all: C[] } {
  const latest = (a: C, b: C): number => b.latest - a.latest;
  const going = covers.filter((c) => c.seen > 0 && c.seen < c.count);
  const fresh = covers.filter((c) => !going.includes(c) && c.fresh && c.latest > since);
  return {
    going: going.sort(latest),
    fresh: fresh.sort(latest),
    all: covers.filter((c) => !going.includes(c) && !fresh.includes(c)).sort((a, b) => b.began - a.began),
  };
}

const VISIT = 'tiffin.mine.at';
/** With no visit before, New reaches a week back. */
const FIRST = 7 * 24 * 3600_000;

/** When the person last opened the app, read once a launch; this launch is kept for the next. */
export function lastVisit(store: Pick<Storage, 'getItem' | 'setItem'>, now = Date.now()): number {
  const at = Number(store.getItem(VISIT));
  store.setItem(VISIT, String(now));
  return at > 0 ? at : now - FIRST;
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
