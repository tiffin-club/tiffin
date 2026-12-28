import type { LineNode } from './api.js';

/*
 * How the line of a work is drawn (LineStrip.tsx, and the same in an AI app's message, src/connector/view.ts LINE): where each version
 * stands, the way from what it was made from, and where an arrow key leads. The server gives each its step and its row (src/page/line.ts). No DOM.
 */
export interface Lay { w: number; h: number; x: (col: number) => number; y: (row: number) => number; /** What it takes in all; more than the room, and it moves under the one chosen. */ wide: number; deep: number }
const RATIO = 0.62, EDGE = 8, SAY = 24, LEAST = 32;
type At = Pick<LineNode, 'col' | 'row'>;

/** Under the work on stage: every card a finger wide, however many there are; more than the room, and it is scrolled. */
const CARD = { w: 44, h: 60, along: 20, down: 16, edge: 6 };
export function stripOf(at: readonly At[]): Lay {
  const { w, h, along, down, edge } = CARD, cols = Math.max(...at.map((n) => n.col)), rows = Math.max(...at.map((n) => n.row));
  return { w, h, x: (c) => edge + c * (w + along), y: (r) => edge + r * (h + down), wide: 2 * edge + w + cols * (w + along), deep: 2 * edge + h + rows * (h + down) };
}

/** Where what is being made of a step will stand: of its maker's own page, after the last of its row; of anyone else's, in rows of their own. */
export function growsOf(nodes: readonly LineNode[], from: LineNode, n: number, own: boolean): At[] {
  const last = Math.max(...nodes.filter((o) => o.row === from.row).map((o) => o.col)), low = Math.max(...nodes.map((o) => o.row));
  return Array.from({ length: n }, (_, i) => (own ? { col: last + 1 + i, row: from.row } : { col: from.col + 1, row: low + 1 + i }));
}

/** The least height in which this many rows stand whole. */
export const deepOf = (rows: number): number => Math.ceil(2 * EDGE + rows * (LEAST / RATIO + SAY));

/** `rows`: the rows in it, one more while a place waits for a new one. `say`: the room for the word under a picture. `least`: no picture is narrower. */
export function layOf(nodes: readonly LineNode[], W: number, H: number, { rows = 1 + Math.max(...nodes.map((n) => n.row)), cols = 1 + Math.max(...nodes.map((n) => n.col)), say = SAY, least = LEAST, gap = 16 } = {}): Lay {
  const w = Math.max(least, Math.min((W - 2 * EDGE - gap * (cols - 1)) / cols, ((H - 2 * EDGE) / rows - say) * RATIO, 160)), h = w / RATIO;
  const step = cols > 1 ? Math.max(w + gap, Math.min((W - 2 * EDGE - w) / (cols - 1), w * 1.9)) : 0;
  return { w, h, x: (c) => EDGE + c * step, y: (r) => EDGE + r * (h + say), wide: 2 * EDGE + w + step * (cols - 1), deep: 2 * EDGE + rows * (h + say) };
}

/** How far the word under a picture may stand out past it on each side: into the way between two, and never into the next one's. */
export const sayOver = ({ w, x }: Lay): number => Math.max(4, Math.min(10, (x(1) - x(0) - w) / 2 - 4));

/** What a step is called under its picture: whose, where it is not the asker's; else what was said, or what changed; else where it stands. */
export const stepName = (n: LineNode): string => n.maker ?? n.words ?? n.changed ?? stands(n);
export const stands = (n: LineNode): string => (n.version === null || n.version === 1 ? (n.made_from ? 'Spin-off' : 'Original') : `${n.version}`);
/** The same, in the room there is: a name that has not the room whole is not cut, it says where the step stands. Chosen, it is said whole above. */
export const stepIn = (n: LineNode, fits: (words: string) => boolean): string => (fits(stepName(n)) ? stepName(n) : stands(n));

/** What a step was made from: the version before it, or for a page's first, the one it left. */
export function before(nodes: readonly LineNode[], n: LineNode): LineNode | undefined {
  return nodes.find((o) => o.row === n.row && o.col === n.col - 1) ?? nodes.find((o) => o.handle === n.made_from);
}

/** The way from one step to another: straight along a row; else down beside the picture, and in at the side. */
export function wayOf({ w, h, x, y }: Lay, a: { col: number; row: number }, b: { col: number; row: number }): string {
  const mid = y(b.row) + h / 2;
  if (a.row === b.row) return `M${x(a.col) + w} ${mid}H${x(b.col)}`;
  const X = x(a.col) + w * 0.82, r = Math.min(12, x(b.col) - X);
  return `M${X} ${y(a.row) + h}V${mid - r}Q${X} ${mid} ${X + r} ${mid}H${x(b.col)}`;
}

/** Where a key leads: along the line, back to what it was made from and on to what was made of it; up and down, to the nearest in the next row. */
export function goes(nodes: readonly LineNode[], n: LineNode, key: string): LineNode | undefined {
  if (key === 'ArrowLeft') return before(nodes, n);
  if (key === 'ArrowRight') return nodes.find((o) => o.row === n.row && o.col === n.col + 1) ?? nodes.find((o) => o.made_from === n.handle);
  const row = n.row + (key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : NaN);
  return nodes.filter((o) => o.row === row).sort((a, b) => Math.abs(a.col - n.col) - Math.abs(b.col - n.col))[0];
}
