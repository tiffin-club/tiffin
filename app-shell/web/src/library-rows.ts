/** How much room an open source project's page has: a phone, a tablet stood up, beside the work, and wide. */
export type Room = 'small' | 'mid' | 'side' | 'big';
const MOST = { mid: 3, side: 4, big: 5 } as const;

/** Past the cover on a wide screen: as few rows as hold them all, each filled to its end. */
export function rowsOf<T>(rest: readonly T[], room: Exclude<Room, 'small'>): T[][] {
  const rows = Math.ceil(rest.length / MOST[room]), out: T[][] = [];
  for (let r = 0, i = 0; r < rows; r++) { const n = Math.ceil((rest.length - i) / (rows - r)); out.push(rest.slice(i, i + n)); i += n; }
  return out;
}

/** Past the cover on a phone: two beside each other, one alone at the right, two the other way round, one across. A last one alone stands across. */
export type Spread = 'two' | 'right' | 'owt' | 'across';
export function spreadOf<T>(rest: readonly T[]): { as: Spread; of: T[] }[] {
  const out: { as: Spread; of: T[] }[] = [];
  for (let i = 0, n = 0; i < rest.length; n++) {
    const left = rest.length - i, alone = left === 1 || (n % 2 === 1 && left !== 2), k = alone ? 1 : 2;
    out.push({ as: alone ? (n % 4 === 1 ? 'right' : 'across') : n % 4 > 1 ? 'owt' : 'two', of: rest.slice(i, i + k) }); i += k;
  }
  return out;
}
