/*
 * M1 (UI/UX review 12-21, Kiwon approved D6): the Lounge plays in place. The card on screen runs its page live, muted; the
 * next tiffin down is loaded and held, so it is ready when the turn comes; every other card stays a poster. A page drawn
 * crossfades over its poster. Focus (a slow press through the shield) is unchanged: there the page is touched. DOM-free.
 */

/** How far a card is from the screen: 0 on it, 1 next down (loaded, held), 2 and more poster only. */
export function stagedOf(parent: number, rel: number, way: 'down' | 'across'): number {
  if (rel === 0) return parent;
  return parent + (rel === 1 && way === 'down' ? 1 : 2);
}

/** What a card runs: its page playing, its page loaded and held, or its poster alone (covered by Focus or a sheet, or reduced motion). */
export function liveOf(staged: number, quiet: boolean, still: boolean): 'live' | 'held' | null {
  if (quiet || still) return null;
  return staged === 0 ? 'live' : staged === 1 ? 'held' : null;
}

/** Which version of a page an address names: when it last changed (the Lounge's `changed`, else Mine's `day`). */
export const versionOf = (p: { changed?: number; day?: number }): number | undefined => p.changed ?? p.day;

/**
 * The page's address in a card: the same play route Focus opens, so the browser keeps one copy. It names the page's
 * version, so a page changed under the same link is a new address and a phone never plays its copy of the old one
 * (owner 12-21: Focus showed an iPhone the old page).
 */
export const playSrc = (id: string, key?: string, safe?: string, v?: number): string => {
  const q = [...(safe ? [`tfsafe=${safe}`] : []), ...(v ? [`v=${v}`] : []), ...(key ? [`k=${encodeURIComponent(key)}`] : [])];
  return `/play/${id}${q.length ? '?' + q.join('&') : ''}`;
};
