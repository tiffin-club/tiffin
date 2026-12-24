import { sameDay } from './dates.js';

/*
 * Mine as three shelves (the Mine redesign, C2), worked out once when the covers come, so a cover played stays on its
 * shelf until the next visit. DOM-free, with its own types (a test of it must not pull in api.ts).
 * By upload, latest first (owner 12-23: "올리다 보니까 그게 없구만"). One tiffin stands on one shelf (P1-7, audit 12-21):
 * first, every tiffin with a chapter of the latest upload day, under that day's name ('Today');
 * Continue: of the rest, a tiffin they began and did not finish;
 * All: every other tiffin, each day's first one marked with its date (MineCovers.tsx).
 * Over them stands the lead, where there is one (`leadOf`); it is on no shelf while it leads.
 */
type Shelved = { tr: string; count: number; seen: number; latest: number };

export function shelvesOf<C extends Shelved>(covers: readonly C[], lead?: string): { recent: C[]; going: C[]; all: C[] } {
  const sorted = covers.filter((c) => c.tr !== lead).sort((a, b) => b.latest - a.latest);
  const recent = sorted.filter((c) => sameDay(c.latest, sorted[0]!.latest));
  const rest = sorted.slice(recent.length);
  const going = rest.filter((c) => c.seen > 0 && c.seen < c.count);
  return { recent, going, all: rest.filter((c) => !going.includes(c)) };
}

/*
 * The lead (owner 2026-12-24): the page that just came for this person, before the shelves. A tiffin whose latest chapter
 * they have not looked at, two days old at the most. One they have looked into before goes first (what their agent brings
 * again and again), then the newest. Shown and not opened, it gives its place to the next at the following visit.
 */
type Leading = Shelved & { id: string; fresh: boolean; line?: readonly { id: string }[] };
export const LEAD_FOR = 48 * 3600_000;
/** How long it stands on screen before it counts as shown. */
export const LEAD_SHOWN = 2000;
export const PASSED = 'tiffin.lead';
/** How many visits each page led and was not opened in, on this device. */
export type Passed = Readonly<Record<string, number>>;

/** Its latest chapter: a cover's own face is the one looked at last, which for a daily tiffin is yesterday's. */
export const newestOf = (c: Pick<Leading, 'id' | 'line'>): string => c.line?.at(-1)?.id ?? c.id;

export function leadOf<C extends Leading>(covers: readonly C[], passed: Passed, now: number): C | null {
  const times = (c: C): number => passed[newestOf(c)] ?? 0;
  return covers.filter((c) => c.fresh && now - c.latest < LEAD_FOR)
    .sort((a, b) => times(a) - times(b) || Number(b.seen > 0) - Number(a.seen > 0) || b.latest - a.latest)[0] ?? null;
}

/** Counted once more, and only for pages Mine still holds. */
export const passOver = (passed: Passed, id: string, held: readonly string[]): Passed =>
  Object.fromEntries(Object.entries({ ...passed, [id]: (passed[id] ?? 0) + 1 }).filter(([k]) => held.includes(k)));

export function passedOf(raw: string | null): Passed {
  try {
    const v = JSON.parse(raw ?? 'null') as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, n]) => typeof n === 'number')) : {};
  } catch { return {}; }
}

const GAP = 10;
/** How tall a grid's card is at `cols` across: a face 0.7 as wide as tall, and what stands under it. */
export const cardOf = (w: number, cols: number, under: number): number => (w - (cols - 1) * GAP) / cols / 0.7 + under;

/** From this width on there is room to spare: a tablet, an unfolded phone, a computer. */
const ROOMY = 600;
/** The widest a card stands there: a few of them never fill the screen as posters. */
const CARD_MAX = 410;
/** Where whole rows nearly fill the height, their pictures give up a little of their foot (at the most about a sixth) so that they do. */
const SQUEEZE = 1.18;

/**
 * A grid, as many whole cards as fit the box (P1-8): three across on a phone, more on a wide screen, each card the
 * shelves' shape (a face 0.7 as wide as tall, what stands under it `under` px), and as many rows as fit whole. Where all
 * `n` of them fit in fewer across, they stand larger; where they do not, a wide screen takes the size that leaves it least empty.
 */
export function gridOf(w: number, h: number, n = Infinity, under = 30): { cols: number; rows: number } {
  const wide = w >= 720, room = wide ? h * SQUEEZE : h;
  const across = (card: number): number => Math.max(2, Math.floor((w + GAP) / (card + GAP)));
  const fit = (cols: number): number => Math.floor((room + GAP) / (cardOf(w, cols, under) + GAP));
  const most = across(wide ? 160 : 108);
  for (let cols = wide ? Math.max(2, Math.ceil((w + GAP) / (CARD_MAX + GAP))) : 2; cols < most; cols++) if (cols * fit(cols) >= n) return { cols, rows: fit(cols) };
  let cols = most;
  const left = (c: number): number => Math.max(0, h + GAP - fit(c) * (cardOf(w, c, under) + GAP));
  if (wide) for (let c = most - 1; c >= across(220); c--) if (fit(c) && left(c) < left(cols) - GAP) cols = c;
  return { cols, rows: Math.max(1, fit(cols)) };
}

/** What stands under a picture there: its name, on one line. */
export const AROUND_UNDER = 24;
/** The line between a tiffin's chapters and the others, where both are of one size. */
export const CUT = 13;

/**
 * A tiffin laid out with room to spare (owner 12-24): its `n` chapters and, in the places left, the `others` of Mine, so the
 * two fill the screen. A few chapters stand each two cards wide and two tall (`span` 2), the others around them; more of them
 * are of the others' size, in rows of their own over a line (`own` rows). Of the ways that fit, the one that leaves the least
 * empty. Null where there is no room for it: a phone, a long tiffin, none around it.
 */
export interface Around { cols: number; rows: number; span: 1 | 2; own: number }
export function aroundOf(w: number, h: number, n: number, others: number): Around | null {
  if (w < ROOMY || !others || !Number.isFinite(n)) return null;
  for (const span of [2, 1] as const) {
    let best: Around | null = null, least = Infinity;
    const room = span === 1 ? h - CUT - GAP : h;
    for (let cols = 4; cols <= (w + GAP) / (140 + GAP); cols++) {
      if ((w - (cols - 1) * GAP) / cols > 200) continue;
      const card = cardOf(w, cols, AROUND_UNDER) + GAP, rows = Math.floor((room * SQUEEZE + GAP) / card);
      const own = span * Math.ceil(n / Math.floor(cols / span));
      if (own > rows || (span === 2 ? cols * rows - 4 * n < 2 : own === rows)) continue;
      const left = Math.max(0, room + GAP - rows * card) * cols + (span === 1 ? (own * cols - n) * card : 0);
      if (left < least - GAP * cols) { least = left; best = { cols, rows, span, own }; }
    }
    if (best) return best;
  }
  return null;
}

/** The page dots shown, [from, to): as many as fit one line, the page at among them, kept near the middle as pages turn. */
export function dotsOf(n: number, at: number, fit: number): [number, number] {
  const k = Math.max(1, Math.min(n, fit));
  const from = Math.max(0, Math.min(n - k, at - Math.floor(k / 2)));
  return [from, from + k];
}
