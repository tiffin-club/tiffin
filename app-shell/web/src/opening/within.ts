/** Whether a point is inside an outline, its ends taken as joined. */
export function within([x, y]: [number, number], P: [number, number][]): boolean {
  let yes = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i]!, [c, d] = P[j]!; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) yes = !yes; }
  return yes;
}
