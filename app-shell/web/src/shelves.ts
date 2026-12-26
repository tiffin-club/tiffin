import { sameDay } from './dates.js';

/*
 * What stands in Mine, and in what order, worked out once when the covers come, so a cover played stays in its
 * place until the next visit. DOM-free, with its own types (a test of it must not pull in api.ts).
 * Where the person's agent has grouped their tiffins (src/page/groups.ts), Mine is those groups, each a board of its covers
 * (`boardsOf`), what came last on a board before them. Ungrouped, it is one wall, by upload, latest first (owner 12-23:
 * "올리다 보니까 그게 없구만"): every tiffin with a chapter of the latest upload day; of the rest, those begun and not
 * finished; every other one. The three make one line (`inOrder`), with no name of their own on screen. What belongs together lies
 * together there (`laidWall`, owner 12-26): a work with the ones behind it, each apart from the next.
 */
type Shelved = { tr: string; count: number; seen: number; latest: number };

export function shelvesOf<C extends Shelved>(covers: readonly C[]): { recent: C[]; going: C[]; all: C[] } {
  const sorted = [...covers].sort((a, b) => b.latest - a.latest);
  const recent = sorted.filter((c) => sameDay(c.latest, sorted[0]!.latest));
  const rest = sorted.slice(recent.length);
  const going = rest.filter((c) => c.seen > 0 && c.seen < c.count);
  return { recent, going, all: rest.filter((c) => !going.includes(c)) };
}

type Grouped = Shelved & { group?: { name: string; at: number } };
/** One board: `key` names it apart from any other whatever its group is called. */
export type Board<C> = { key: string; name: string; covers: C[] };
/** How many the board of what came last holds at the least, where the latest day brought fewer. */
const NEW_LEAST = 5;

/** Mine as boards: what came last, the groups in their agent's order, then what stands in none. None at all until there is a group. */
export function boardsIn<C extends Grouped>(covers: readonly C[]): Board<C>[] {
  const sorted = [...covers].sort((a, b) => b.latest - a.latest), of = new Map<string, C[]>();
  for (const c of [...sorted].sort((a, b) => (a.group?.at ?? Infinity) === (b.group?.at ?? Infinity) ? 0 : (a.group?.at ?? Infinity) - (b.group?.at ?? Infinity))) if (c.group) of.set(c.group.name, [...(of.get(c.group.name) ?? []), c]);
  if (!of.size) return [];
  const loose = sorted.filter((c) => !c.group), last = Math.max(NEW_LEAST, shelvesOf(covers).recent.length);
  return [{ key: 'new', name: 'New', covers: sorted.slice(0, last) }, ...[...of].map(([name, covers]) => ({ key: `g:${name}`, name, covers })), ...(loose.length ? [{ key: 'other', name: 'Other', covers: loose }] : [])];
}

/** The tiffins one goes on along: those of its group, or all of Mine where it stands in none, or alone in one. */
export function kinOf<C extends Grouped>(covers: readonly C[], tr: string | undefined): C[] {
  const name = covers.find((c) => c.tr === tr)?.group?.name, kin = name === undefined ? [] : covers.filter((c) => c.group?.name === name);
  return kin.length > 1 ? kin : [...covers];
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
/** A phone's few lines are a larger step each: a little more, so a small one holds three: a quarter of a picture's foot at the most, as on 375 by 667. */
const SQUEEZE_PHONE = 1.24;

/**
 * A grid, as many whole cards as fit the box (P1-8): three across on a phone, more on a wide screen, each card the
 * shelves' shape (a face 0.7 as wide as tall, what stands under it `under` px), and as many rows as fit whole. Where all
 * `n` of them fit in fewer across, they stand larger; where they do not, a wide screen takes the size that leaves it least empty.
 */
export function gridOf(w: number, h: number, n = Infinity, under = WALL_UNDER): { cols: number; rows: number } {
  const wide = w >= 720, room = h * (wide ? SQUEEZE : SQUEEZE_PHONE);
  const across = (card: number): number => Math.max(2, Math.floor((w + GAP) / (card + GAP)));
  const fit = (cols: number): number => Math.floor((room + GAP) / (cardOf(w, cols, under) + GAP));
  const most = across(wide ? 160 : 108);
  for (let cols = wide ? Math.max(2, Math.ceil((w + GAP) / (CARD_MAX + GAP))) : 2; cols < most; cols++) if (cols * fit(cols) >= n) return { cols, rows: fit(cols) };
  let cols = most;
  const left = (c: number): number => Math.max(0, h + GAP - fit(c) * (cardOf(w, c, under) + GAP));
  if (wide) for (let c = most - 1; c >= across(220); c--) if (fit(c) && left(c) < left(cols) - GAP) cols = c;
  return { cols, rows: Math.max(1, fit(cols)) };
}

/** What stands under a picture there: its name, on two lines. */
export const AROUND_UNDER = 44;

/**
 * A tiffin laid out: its `n` chapters first, and in every place left the `others` it stands among, all of one size, so the
 * two fill the screen and nothing on it is a poster (owner 12-25). Of the widths a card may have, the one that leaves the
 * least empty. Null where the chapters fill the screen by themselves, or there is none around them.
 */
export interface Around { cols: number; rows: number }
export function aroundOf(w: number, h: number, n: number, others: number): Around | null {
  if (!others || !Number.isFinite(n)) return null;
  const phone = w < ROOMY, [least, most] = phone ? [100, 150] : [140, 200];
  let best: Around | null = null, empty = Infinity;
  for (let cols = 3; (w - (cols - 1) * GAP) / cols >= least; cols++) {
    if ((w - (cols - 1) * GAP) / cols > most) continue;
    const card = cardOf(w, cols, AROUND_UNDER) + GAP, rows = Math.floor((h * (phone ? SQUEEZE_PHONE : SQUEEZE) + GAP) / card);
    if (rows < 1 || n >= cols * rows) continue;
    const left = Math.max(0, h + GAP - rows * card);
    if (left < empty - GAP) { empty = left; best = { cols, rows }; }
  }
  return best;
}
/** The line between the chapters and the others, on the other in place `k`: at its left, over it, or neither. */
export function cutOf(k: number, n: number, cols: number): string | undefined {
  const row = Math.floor(k / cols), last = Math.floor((n - 1) / cols), over = n % cols;
  const top = row === last + 1 ? !over || k % cols < over : row === last && last > 0;
  return `${k === n && over ? 'l' : ''}${top ? 't' : ''}` || undefined;
}

/** What stands under a picture on the wall: its name on two lines, its day and how many it holds, and the air over them. */
export const WALL_UNDER = 60;

/**
 * Mine as one wall, until it is grouped: cards of one size, line after line, as many as fill the screen, on a phone three
 * across. Where all `n` fit larger, they stand larger. `holds`: how many tiffins that is.
 */
export interface Wall { cols: number; rows: number; holds: number }
export function wallOf(w: number, h: number, n: number): Wall {
  const phone = w < ROOMY, least = phone ? 100 : 148, most = phone ? 160 : 220, squeeze = phone ? SQUEEZE_PHONE : SQUEEZE;
  const wide = (cols: number): number => (w - (cols - 1) * GAP) / cols, tall = (cols: number): number => cardOf(w, cols, WALL_UNDER) + GAP;
  const fit = (cols: number): number => Math.floor((h * squeeze + GAP) / tall(cols));
  const as = (cols: number, rows: number): Wall => ({ cols, rows, holds: cols * rows });
  let best = as(Math.max(2, Math.floor((w + GAP) / (most + GAP))), 1), empty = Infinity;
  for (let cols = 2; wide(cols) >= least; cols++) {
    if (wide(cols) > 280 || !fit(cols)) continue;
    const wall = as(cols, fit(cols));
    if (wall.holds >= n) return wall;
    const left = Math.max(0, h + GAP - fit(cols) * tall(cols));
    if (wide(cols) <= most && left < empty - GAP) { empty = left; best = wall; }
  }
  return best;
}

/** How far the wall looks on for a card that fills a line's last place. */
const AHEAD = 6;
/**
 * The wall filled, line after line: what has others behind it (its versions, its chapters) takes two places, so they lie beside it, and
 * anything else one. A line's last place goes to the next that takes one, a few on at the most; where none does, one with others
 * behind it stands in it as one card on them. `put`: what is on the wall, as it stands; `rest`: what is not, in order.
 */
export function laidWall<T>(list: readonly T[], deep: (c: T) => boolean, cols: number, rows: number): { put: { c: T; wide: boolean }[]; rest: T[] } {
  const rest = [...list], put: { c: T; wide: boolean }[] = [];
  for (let r = 0; r < rows; r++) for (let room = cols; room > 0 && rest.length;) {
    const one = room > 1 ? 0 : rest.slice(0, AHEAD).findIndex((c) => !deep(c)), [c] = rest.splice(Math.max(0, one), 1), wide = room > 1 && deep(c!);
    put.push({ c: c!, wide }); room -= wide ? 2 : 1;
  }
  return { put, rest };
}

/** Between two boards, and the line a board's name stands on. */
export const BOARD_GAP = 16;
export const BOARD_NAME = 32;
/** Between the pictures of one board: close, so they read as one. */
export const TILE_GAP = 3;

/**
 * The boards on one screen: `n` of them, all the same size, as many across and down as leave the least empty and none of
 * them smaller than its pictures can be told apart at. More than fit go on a page beside (`cols * rows` a page). `h`: a board's height.
 */
export interface Boards { cols: number; rows: number; w: number; h: number }
export function boardsOf(w: number, h: number, n: number): Boards {
  const phone = w < ROOMY, least = phone ? 160 : 230, short = phone ? 176 : 180;
  let best: Boards | null = null, score = Infinity;
  for (let cols = 2; cols === 2 || (w - (cols - 1) * BOARD_GAP) / cols >= least; cols++) {
    const bw = (w - (cols - 1) * BOARD_GAP) / cols, most = Math.max(1, Math.floor((h + BOARD_GAP) / (short + BOARD_GAP)));
    for (let rows = 1; rows <= most; rows++) {
      const bh = Math.min((h - (rows - 1) * BOARD_GAP) / rows, bw * 1.15 + BOARD_NAME), page = cols * rows;
      // A place with no board in it, the screen left under them, and a board turned to rather than seen.
      const blank = Math.max(0, page - n) / page, under = 1 - (rows * bh + (rows - 1) * BOARD_GAP) / h, away = n > page ? 0.1 + (n - page) / n : 0;
      const shape = Math.abs(Math.log((bh - BOARD_NAME) / bw / 0.8));
      const s = blank + under + 2 * away + 0.3 * shape;
      if (s < score - 0.001) { score = s; best = { cols, rows, w: bw, h: bh }; }
    }
  }
  return best!;
}

/** A board's pictures: the latest large at its left, a phone's screen in shape, the next ones two high beside it. `cols`: how
 *  many of those across; `big`: the large one's width; `holds`: how many pictures that is. Two stand side by side, one alone. */
export interface Tiles { big: number; cols: number; holds: number }
export function tilesOf(w: number, h: number, n: number): Tiles {
  if (n < 3) return { big: n === 2 ? (w - TILE_GAP) / 2 : w, cols: n - 1, holds: n };
  const big = Math.round(Math.min(h * 0.68, w * 0.62)), rest = w - big - TILE_GAP, small = ((h - TILE_GAP) / 2) * 0.7;
  const cols = Math.max(1, Math.min(Math.round(rest / small), Math.ceil((n - 1) / 2)));
  return { big, cols, holds: Math.min(n, 1 + 2 * cols) };
}

/** The three in one line: the latest day, those begun, all the rest. However many the latest day brings, two of those begun
 *  stand among the first `holds`, on the wall. */
export function inOrder<C>({ recent, going, all }: { recent: readonly C[]; going: readonly C[]; all: readonly C[] }, holds: number): C[] {
  const k = Math.max(1, holds - Math.min(going.length, 2));
  return [...recent.slice(0, k), ...going, ...recent.slice(k), ...all];
}

/** The page dots shown, [from, to): as many as fit one line, the page at among them, kept near the middle as pages turn. */
export function dotsOf(n: number, at: number, fit: number): [number, number] {
  const k = Math.max(1, Math.min(n, fit));
  const from = Math.max(0, Math.min(n - k, at - Math.floor(k / 2)));
  return [from, from + k];
}
