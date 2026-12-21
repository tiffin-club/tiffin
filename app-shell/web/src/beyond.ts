/** Whether a step `d` from leaf `at` of `n` would leave the turn: a key the turn around it takes (P1-4, audit 12-21). DOM-free. */
export const beyondOf = (d: number, at: number, n: number): boolean => (d > 0 ? at >= n - 1 : at <= 0);
