import type { AiApp } from './api.js';

/*
 * The AIs a person has connected (`/api/connectors`), asked for once by all of the app that wants them. The stage, the way to connect one and the
 * settings each asked for themselves, and the stage again each time what it wants them for changed: five times as one work opened (owner 12-30).
 */
/** An answer this young does for a place that only comes to stand there; the ones that wait for a change ask anew (ms). */
export const YOUNG_MS = 10_000;
let last: { at: number; done: boolean; is: Promise<AiApp[] | null> } | null = null;

/** Them, or null where no answer came. One asked for already is waited for by all; `old`: how old an answer may be, none unless said. */
export function appsNow(old = 0): Promise<AiApp[] | null> {
  if (last && (!last.done || Date.now() - last.at < old)) return last.is;
  const mine: NonNullable<typeof last> = { at: Date.now(), done: false, is: fetch('/api/connectors', { credentials: 'same-origin' }).then(async (r) => (r.ok ? ((await r.json()) as { apps: AiApp[] }).apps : null)).catch(() => null) };
  last = mine;
  // No answer is no answer to the next who asks.
  void mine.is.then((a) => { mine.done = true; mine.at = Date.now(); if (!a) forgetApps(mine); });
  return mine.is;
}
/** What was heard is no longer so: an app was switched, or let go of. */
export function forgetApps(only?: typeof last): void { if (!only || last === only) last = null; }
let who: string | undefined;
/** Whose they are, as each reading of who is here says it: what was heard for somebody else, or for nobody, is let go. */
export function appsOf(person: string): void { if (who !== undefined && who !== person) forgetApps(); who = person; }
