/*
 * A subject's takes (CONTEXT.md Take, docs/INTERACTION_SPEC.md §1): a sweep sideways on a page goes through its takes
 * first, and only past the first or the last does it do what it does on any page (the tiffin beside, the Lounge, the fold
 * into the gallery). One drag, one result: whether it steps a take is known when it locks, from where it is going.
 */

/** A page as the feed lists it, as far as its takes go (api.ts PageInfo). */
type PageInfo = { id: string; takes?: PageInfo[]; subject?: string; take?: number };

/** Which take of a subject is shown: 0 its first page, i its i-th other take. */
export type Chosen = ReadonlyMap<string, number>;

/** How many takes a subject has, its first page counted. */
export const takesIn = (p: PageInfo | undefined): number => 1 + (p?.takes?.length ?? 0);

/** The take shown for a subject, as a page of its own: its own id, title and likes, with the subject it belongs to. */
export function shownTake<P extends PageInfo>(p: P, at: number): P {
  const i = Math.max(0, Math.min(at, takesIn(p) - 1));
  return i === 0 ? p : { ...(p.takes![i - 1] as P), takes: p.takes, subject: p.id, take: i };
}

/** The take a step reaches (+1 the next, sweep left or →; -1 the one before), or null past the first or the last. */
export function takeStep(p: PageInfo | undefined, at: number, step: 1 | -1): number | null {
  const to = at + step;
  return p && to >= 0 && to < takesIn(p) ? to : null;
}
