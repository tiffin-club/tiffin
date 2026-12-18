import { linkedOf } from './reach.js';

/*
 * A link that names a page (/?p=<id>) is answered before any feed (owner 12-18: a link to a page opened, signed out in
 * ChatGPT's in-app browser, on the weather page with "That page is gone"). The page it names plays first; where it does
 * not open, the stage says why, and no other page stands in for it.
 */
type Linked = NonNullable<ReturnType<typeof linkedOf>>;
export type Arrived = Linked | { closed: Closed };
/** Why a named page does not open: it is in its maker's Mine (or was taken out of the Lounge), or no page is there. */
export type Closed = 'private' | 'missing';

const PAGE = /^pg_[a-z0-9]{12,32}$/;
/** Whether the address names one page the app keeps (the house page and a store's tiffin are not answered here). */
export const namesPage = (id: string | null): id is string => id !== null && PAGE.test(id);

type Get = (url: string) => Promise<Response>;
const asked: Get = (url) => fetch(url, { credentials: 'same-origin' } as RequestInit);

/** The page a link names, or why it does not open; null when no answer came (the app then opens as it would). */
export async function arrive(id: string, key: string | null, get: Get = asked): Promise<Arrived | null> {
  const r = await get('/api/pages/' + encodeURIComponent(id) + (key ? '?k=' + encodeURIComponent(key) : '')).catch(() => null);
  if (!r) return null;
  if (r.status === 403) return { closed: 'private' };
  if (r.status === 404) return { closed: 'missing' };
  return r.ok ? linkedOf(id, await r.json().catch(() => null) as Parameters<typeof linkedOf>[1], key) : null;
}
