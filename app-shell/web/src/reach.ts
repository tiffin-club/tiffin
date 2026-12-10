/** The tiffins of the rail, one disk each, in the order the pages bring them. */
export const tiffinsOf = (pages: { tiffin: string }[]): string[] => pages.map((p) => p.tiffin).filter((t, i, all) => all.indexOf(t) === i);

/** Which tiffin Mine shows: the one picked, else the first on the rail. A tiffin is its pages, 1, 2, 3 …, never mixed with another's. */
export const shownOf = (names: string[], picked: string | null): string | null => (picked && names.includes(picked) ? picked : names[0] ?? null);

/** Where a sweep along the screen takes the rail: the next disk (+1) or the one before (-1). Undefined at either end. */
export const neighbour = (names: string[], on: string | null, step: 1 | -1): string | undefined => names[names.indexOf(on ?? '') + step];

/** Where a sweep along the screen takes the person: another tiffin on Mine's rail, or across to the other tab (Lounge is before the first tiffin, Mine after it). */
export type Move = { tiffin: string } | { tab: 'lounge' | 'mine' } | null;
export function moveOf(tab: string, names: string[], on: string | null, step: 1 | -1): Move {
  if (tab === 'lounge') return step === 1 ? { tab: 'mine' } : null;
  if (tab !== 'mine') return null;
  const to = neighbour(names, on, step);
  return to !== undefined ? { tiffin: to } : step === -1 ? { tab: 'lounge' } : null;
}
