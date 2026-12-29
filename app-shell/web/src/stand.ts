/*
 * What a reload gives back (QA 12-12): the page on stage, named by the address, and the card of a page made before it.
 * No import of the app: these are plain rules, held by tests/reload-stage.test.ts.
 */

/** The address that names the page on stage, so a reload opens it again; Mine's gallery, or nothing on stage, is the bare address. */
export const addressOf = (page: string | undefined, floor: 'page' | 'gallery' | null, key?: string | null): string => (page && floor !== 'gallery' ? `/?p=${page}${key ? `&k=${encodeURIComponent(key)}` : ''}` : '/');

/**
 * The address of a place in the Lounge (review 12-23: a reload led back to the first work): the work on its screen, once the
 * person has turned to it. It opens the Lounge there, never Focus, so it is no link to a page (`p`) and carries no key.
 */
export const loungeAddress = (work: string | null, turned: boolean): string => (work && turned ? `/?at=${encodeURIComponent(work)}` : '/');
/**
 * The address of the work on the Lounge's screen, or on a row's: its place in the Lounge where the Lounge has it (`placed`). Any
 * other stands under its own, with the key of its link where that is open: under a Lounge place it opened, for whoever was
 * given the address, on another work (12-30).
 */
export const standAddress = (work: string | null, turned: boolean, placed: boolean, key: string | null): string => (work && !placed && /^pg_/.test(work) ? addressOf(work, 'page', key) : loungeAddress(work, turned));
/** The work such an address names. */
export const loungeAt = (search: string): string | null => { const at = new URLSearchParams(search).get('at'); return at && /^[\w-]{1,64}$/.test(at) ? at : null; };

/**
 * A page's link to send: the page itself, with the key of its owner's live link (Mine) or the key it was opened by. It is
 * not put in the Lounge by sharing (the upload pivot, D7: the Lounge is the owner's own choice).
 */
export const linkOf = (origin: string, page: { id: string; key?: string }): string => origin + addressOf(page.id, 'page', page.key);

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

/** What the tab is called: the work playing, then tiffin; tiffin alone where none is (src/page/share.ts writes the same into a link's own page). */
export const titleOf = (work?: string | null): string => (work ? `${work} · tiffin` : 'tiffin');
