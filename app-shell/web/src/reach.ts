/** Past this share of the screen, a talk has outgrown the lean-in and is Full (owner 12-10: by its length, not a button). */
export const FULL_SHARE = 0.51;

/** About how tall the lines will stand once written, in pixels: wrapped at the screen's width, each in its own bubble. */
export function heightOf(lines: readonly string[], width: number): number {
  const perRow = Math.max(12, Math.floor((Math.min(width, 520) - 80) / 8.4));
  return 56 + lines.reduce((sum, l) => sum + Math.max(1, Math.ceil(l.length / perRow)) * 22 + 24, 0);
}

/** Whether the talk would fill more than half the screen: then it is not a peek any more. */
export function outgrown(lines: readonly string[], width: number, height: number): boolean {
  return heightOf(lines, width) > FULL_SHARE * height;
}

/** The tiffins of the rail, one disk each, in the order the pages bring them. */
export const tiffinsOf = (pages: { tiffin: string }[]): string[] => pages.map((p) => p.tiffin).filter((t, i, all) => all.indexOf(t) === i);

/** Which tiffin Mine shows: the one picked, else the first on the rail. A tiffin is its pages, 1, 2, 3 …, never mixed with another's. */
export const shownOf = (names: string[], picked: string | null): string | null => (picked && names.includes(picked) ? picked : names[0] ?? null);

/** Where a sweep along the screen takes the rail: the next disk (+1) or the one before (-1). Undefined at either end. */
export const neighbour = (names: string[], on: string | null, step: 1 | -1): string | undefined => names[names.indexOf(on ?? '') + step];
