/** The tiffins of the rail, one disk each, in the order the pages bring them. */
export const tiffinsOf = (pages: { tiffin: string }[]): string[] => pages.map((p) => p.tiffin).filter((t, i, all) => all.indexOf(t) === i);

/** Which tiffin Mine shows: the one picked, else the first on the rail. A tiffin is its pages, 1, 2, 3 …, never mixed with another's. */
export const shownOf = (names: string[], picked: string | null): string | null => (picked && names.includes(picked) ? picked : names[0] ?? null);

/** Where a sweep along the screen takes the rail: the next disk (+1) or the one before (-1). Undefined at either end. */
export const neighbour = (names: string[], on: string | null, step: 1 | -1): string | undefined => names[names.indexOf(on ?? '') + step];
