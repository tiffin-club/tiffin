/** How long a mouse rests on a card before it plays: one passing over them wakes none. */
export const REST_MS = 300;

/**
 * Whether a card's page plays in it: only the one a mouse rests on, so one at a time. None while Mine is not the face shown,
 * is covered whole or in part (`on`), and none for a person who asked for less motion or less data. A finger rests on no card.
 */
export const playsOf = (key: string, s: { rests: string | null; on: boolean; calm: boolean }): boolean => s.on && !s.calm && key === s.rests;
