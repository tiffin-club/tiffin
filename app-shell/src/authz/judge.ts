/*
 * Who may do what to a page (security review 12-21, A1): one judge, instead of `made_by = ?` written by hand in each
 * route. Deterministic, so code (CLAUDE.md "Where the model goes"). Routes move to it one at a time, each in its own PR;
 * until the last has, a route that has not moved keeps its own check.
 *
 * An actor is who asks, with the person they act for (`person`), so a team or a payee later is one more kind here and
 * not a change to every route. An AI app's scopes and binding stay where #917 and #918 put them (src/connector/mcp.ts).
 */
export type Actor = { kind: 'person'; person: string } | { kind: 'visitor' };
/** What is done to one page by its owner: send it to the Lounge or take it back; pin it to their @name page or let it go. More join as their routes move. */
export type Action = 'lounge' | 'pin';
/** What the judge reads of a page. */
export interface PageFacts { made_by: string; origin?: string | null; lounge_at?: number | null }
export type Verdict = { ok: true } | { ok: false; error: 'NOT_YOURS' | 'SQUIRREL_PRIVATE' | 'NOT_IN_LOUNGE'; status: 403 | 409 };

/** Whether the actor may do this to the page, and if not, the answer the route gives. */
export function can(actor: Actor, action: Action, page: PageFacts): Verdict {
  // A journal page is the person's alone (src/squirrel/page.ts): never sent to the Lounge, whoever asks.
  if (action === 'lounge' && page.origin === 'journal') return { ok: false, error: 'SQUIRREL_PRIVATE', status: 409 };
  if (actor.kind !== 'person' || actor.person !== page.made_by) return { ok: false, error: 'NOT_YOURS', status: 403 };
  // A pin is on the maker's @name page, which lists only their Lounge works (src/page/maker.ts).
  if (action === 'pin' && !page.lounge_at) return { ok: false, error: 'NOT_IN_LOUNGE', status: 409 };
  return { ok: true };
}
