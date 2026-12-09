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
