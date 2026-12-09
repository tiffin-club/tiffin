/** The dial's ring is at least this many places: with fewer, its three laid sets would not cover a phone's width. */
export const RING_MIN = 6;

/** How many places the dial lays for n kept tiffins: each laid round again, evenly, until the ring is wide enough. */
export const ringOf = (n: number): number => (n < 1 ? 0 : n * Math.ceil(RING_MIN / n));
