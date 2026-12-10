/*
 * The arithmetic of the birth-date wheels (Wheels.tsx), kept apart so it can be held by tests. Owner 12-09: the year
 * wheel comes to rest on 2000, and a roll should feel like a ratchet, one click for every row it passes.
 */

/** The year the year wheel comes to rest on before it is touched. */
export const START_YEAR = 2000;

/** This year and the hundred before it, newest first. */
export const yearsBack = (now: number): string[] => Array.from({ length: 101 }, (_, i) => String(now - i));

/** The row a wheel starts on: the year asked for, or the top where it is not on the list. */
export const startRow = (years: readonly string[], year: number): number => Math.max(0, years.indexOf(String(year)));

/** How many rows a roll passed from one scroll position to another: a click for each, whichever way it went. */
export const ticks = (from: number, to: number, row: number): number => Math.abs(Math.round(to / row) - Math.round(from / row));

/*
 * Owner 12-09 ("대칭감 없고"): the month and day wheels go round, as the year wheel has rows above and below its
 * window, so no column stands empty above its first row. A going-round wheel is its list laid LAPS times; it starts,
 * and comes back to rest, in the middle lap.
 */
export const LAPS = 7;

/** The row of a value in the middle lap. */
export const lapRow = (value: number, n: number): number => Math.floor(LAPS / 2) * n + value;

/** The value a row shows. */
export const valueOf = (row: number, n: number): number => ((row % n) + n) % n;

/** The middle-lap row showing the same value as `row`. */
export const recentre = (row: number, n: number): number => lapRow(valueOf(row, n), n);

/*
 * Owner 12-09 ("라쳇느낌없음"): iOS has no vibration for a page and a muted phone plays no tick, so the ratchet must be
 * seen. A wheel is drawn by a detent: between two rows, where the roll really is (0..1) is drawn held near the row it
 * left, then snapped through the half to the next one.
 */
export const detent = (p: number): number => (p < 0.5 ? 4 * p ** 3 : 1 - 4 * (1 - p) ** 3);
