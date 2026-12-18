/*
 * What a reload gives back (QA 12-12): the page on stage, named by the address, and the card of a page made before it.
 * No import of the app: these are plain rules, held by tests/reload-stage.test.ts.
 */

/** The address that names the page on stage, so a reload opens it again; Mine's gallery, or nothing on stage, is the bare address. */
export const addressOf = (page: string | undefined, floor: 'page' | 'gallery' | null, key?: string | null): string => (page && floor !== 'gallery' ? `/?p=${page}${key ? `&k=${encodeURIComponent(key)}` : ''}` : '/');

/**
 * A page's link to send. The person's own page names its Lounge copy (owner 12-18: Share is one action, src/page/copy.ts),
 * which plays for anyone with no key; any other page names itself, with the key it was opened by, if any.
 */
export const linkOf = (origin: string, page: { id: string; key?: string; copy?: string }): string => origin + (page.copy ? addressOf(page.copy, 'page') : addressOf(page.id, 'page', page.key));

/**
 * Where a list asked for again keeps the stage: on the page that was there, unless a page is named (that one opens) or the
 * face a turn brought back has its own place (`stood`). -1 where the list no longer holds it.
 */
export const staysOn = (ids: readonly string[], want: string | null, was: string | undefined, stood: number | null): number => (want || stood !== null || !was ? -1 : ids.indexOf(was));

/** What a run says of itself (RunView in api.ts), as far as a made page's card needs. */
export interface MadeRun<S> { id: string; state: string; steps: S[]; tiffin: { name: string; fresh: boolean } | null; startedAt: number; endedAt: number | null; page: { id: string; title: string; color: string; cover?: string | null } | null; link: string | null; costUsd?: number | null }

/** The card a made page keeps in the talk: its link, its title and colour, and how long it took. Null for a run that made nothing. */
export function madeCard<S>(v: MadeRun<S>, id: number): { id: number; run: string; from: number; steps: S[]; tiffin?: { name: string; fresh: boolean }; made: { id: string; title: string; color: string; link: string; took: number; cover?: string | null; cost?: number | null } } | null {
  if (v.state !== 'made' || !v.page || !v.link) return null;
  return { id, run: v.id, from: v.startedAt, steps: v.steps, ...(v.tiffin ? { tiffin: v.tiffin } : {}), made: { id: v.page.id, title: v.page.title, color: v.page.color, link: v.link, took: (v.endedAt ?? v.startedAt) - v.startedAt, cover: v.page.cover ?? null, cost: v.costUsd ?? null } };
}

/**
 * Asks where only the last one asked is answered (#633, QA 12-15): the feed is asked on load and again once who is signed in
 * is known, and an answer that came back after a newer ask was made put back the tiffin it was asked under, over the page
 * the address named. `ask()` hands each ask its own check: true while no newer ask has been made.
 */
export function lastAsk(): { ask: () => () => boolean } {
  let n = 0;
  return { ask: () => { const mine = ++n; return () => mine === n; } };
}
