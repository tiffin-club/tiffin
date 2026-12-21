/*
 * Mine as three shelves (the Mine redesign, C2), worked out once when the covers come, so a cover played stays on its
 * shelf until the next visit. DOM-free, with its own types (a test of it must not pull in api.ts).
 * New: what came to the person since they last looked, a tiffin whose latest chapter they have not seen.
 * Continue: a tiffin they began and did not finish, its latest seen. All: every tiffin, by when it began, so it never moves.
 */
type Shelved = { count: number; seen: number; fresh: boolean; latest: number; began: number };

export function shelvesOf<C extends Shelved>(covers: readonly C[]): { fresh: C[]; going: C[]; all: C[] } {
  const latest = (a: C, b: C): number => b.latest - a.latest;
  return {
    fresh: covers.filter((c) => c.fresh).sort(latest),
    going: covers.filter((c) => !c.fresh && c.seen > 0 && c.seen < c.count).sort(latest),
    all: [...covers].sort((a, b) => b.began - a.began),
  };
}
