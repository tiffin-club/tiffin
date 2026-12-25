/** How long a mouse rests on a card before it plays: one passing over them wakes none. */
export const REST_MS = 300;

/** What a card does: its page plays in it, stands still there, or is not there. */
export type Plays = 'live' | 'held' | null;

/**
 * Which card plays: the one a mouse rests on, else the wall's large one (`first`), which stands still meanwhile and goes on from
 * there; one at a time. None of them while Mine is not the face shown or is covered whole (`on`), the large one still while
 * something lies over a part of it (`clear`), and none for a person who asked for less motion or less data. A finger rests on no card.
 */
export const playsOf = (key: string, s: { first: string | null; rests: string | null; on: boolean; clear: boolean; calm: boolean }): Plays =>
  !s.on || s.calm ? null : key === (s.rests ?? s.first) ? (s.clear ? 'live' : 'held') : key === s.first ? 'held' : null;
