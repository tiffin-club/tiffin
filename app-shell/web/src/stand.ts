/*
 * What a reload gives back (QA 12-12): the card of a page made before it. No import of the app: a plain rule, held by tests/made-card.test.ts.
 */

/** What a run says of itself (RunView in api.ts), as far as a made page's card needs. */
export interface MadeRun<S> { id: string; state: string; steps: S[]; tiffin: { name: string; fresh: boolean } | null; startedAt: number; endedAt: number | null; page: { id: string; title: string; color: string } | null; link: string | null }

/** The card a made page keeps in the talk: its link, its title and colour, and how long it took. Null for a run that made nothing. */
export function madeCard<S>(v: MadeRun<S>, id: number): { id: number; run: string; from: number; steps: S[]; tiffin?: { name: string; fresh: boolean }; made: { id: string; title: string; color: string; link: string; took: number } } | null {
  if (v.state !== 'made' || !v.page || !v.link) return null;
  return { id, run: v.id, from: v.startedAt, steps: v.steps, ...(v.tiffin ? { tiffin: v.tiffin } : {}), made: { id: v.page.id, title: v.page.title, color: v.page.color, link: v.link, took: (v.endedAt ?? v.startedAt) - v.startedAt } };
}
