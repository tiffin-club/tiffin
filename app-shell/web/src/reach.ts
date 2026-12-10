import type { PageInfo } from './api.js';

/** The tiffins of the rail, one disk each, in the order the pages bring them. */
export const tiffinsOf = (pages: PageInfo[]): string[] => pages.map((p) => p.tiffin).filter((t, i, all) => all.indexOf(t) === i);

/** Where a sweep along the screen takes the rail: every page (null) comes before the first disk. Undefined at either end. */
export function neighbour(names: string[], on: string | null, step: 1 | -1): string | null | undefined {
  const at = on === null ? -1 : names.indexOf(on);
  const to = at + step;
  return to < -1 || to >= names.length ? undefined : to === -1 ? null : names[to];
}
