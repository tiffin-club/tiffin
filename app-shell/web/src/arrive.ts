import { linkedOf } from './reach.js';

/*
 * A link that names a page (/?p=<id>) is answered before any feed (owner 12-18: a link to a page opened, signed out in
 * ChatGPT's in-app browser, on the weather page with "That page is gone"). The page it names plays first; where it does
 * not open, the stage says why, and no other page stands in for it. Where no answer comes at all (cut on the way, or the
 * server's own fault) it is asked twice more, and then the stage holds the page's place and its address, to be asked again.
 */
type Linked = NonNullable<ReturnType<typeof linkedOf>>;
export type Arrived = Linked | { closed: Closed };
/** Why a named page does not open: it is in its maker's Mine (or was taken out of the Lounge), no page is there, or no answer came. */
export type Closed = 'private' | 'missing' | 'unanswered';

const PAGE = /^pg_[a-z0-9]{12,32}$/;
/** Whether the address names one page the app keeps (the house page and a store's tiffin are not answered here). */
export const namesPage = (id: string | null): id is string => id !== null && PAGE.test(id);

type Get = (url: string) => Promise<Response>;
/** Waited for no longer than this: a request left hanging is one with no answer. */
const PATIENCE = 8_000;
/** The question public/look.js asked before the app's own code was there, by its address: answered once, to the first who asks the same. */
const before = globalThis as { tiffinAsked?: Record<string, Promise<Response>> };
const soon = (url: string): Promise<Response> | undefined => { const r = before.tiffinAsked?.[url]; delete before.tiffinAsked; return r; };
const asked: Get = (url) => soon(url) ?? fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(PATIENCE) } as RequestInit);

/** How long before each asking after the first. */
const WAITS: readonly number[] = [600, 2_000];
/** Asked until something is said, a few times at most: null, no answer came to any. The TV asks the same way (tv/tvData.ts). */
export async function untilSaid<T>(ask: () => Promise<T | null>, waits: readonly number[] = WAITS): Promise<T | null> {
  let said = await ask();
  for (const ms of waits) { if (said) break; await new Promise((r) => setTimeout(r, ms)); said = await ask(); }
  return said;
}

/** The page a link names, or why it does not open. */
export async function arrive(id: string, key: string | null, get: Get = asked, waits?: readonly number[]): Promise<Arrived> {
  return (await untilSaid(async (): Promise<Arrived | null> => {
    const r = await get('/api/pages/' + encodeURIComponent(id) + (key ? '?k=' + encodeURIComponent(key) : '')).catch(() => null);
    if (r?.status === 403) return { closed: 'private' };
    if (r?.status === 404) return { closed: 'missing' };
    return r?.ok ? linkedOf(id, await r.json().catch(() => null) as Parameters<typeof linkedOf>[1], key) : null;
  }, waits)) ?? { closed: 'unanswered' };
}
