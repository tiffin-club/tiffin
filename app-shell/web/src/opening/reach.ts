import { bringable, bringBack, likeBack } from '../fork.js';

/*
 * A work plays for anyone who has its link, to its end and with no account (CONTEXT.md, Link). What is reached for next needs
 * one: then the screen of Reach.tsx stands over the work, says in one line what is on its other side, and signing in comes back
 * to the same work with that done. DOM-free.
 */
export type Act = 'like' | 'save' | 'favorite' | 'comments' | 'details' | 'follow' | 'ask' | 'connect';

export const LINE: Record<Act, string> = {
  like: 'Keep what you love',
  save: 'Keep it close',
  favorite: 'Keep it close',
  comments: 'Say what you think',
  details: 'See how it was made',
  follow: 'Follow what comes next',
  ask: 'Make it your own',
  connect: 'Bring your agent',
};

/**
 * Where signing in comes back to: the work, by the link it was opened by. Two acts are said in the address itself (fork.ts), and the
 * server keeps it (src/account/auth.ts PAGE_THEN). None for what was said to a work: it is kept with its work (asking.ts, pageask.ts).
 */
export const wayTo = (act: Act, id: string, key: string | null): string | null =>
  act === 'ask' ? null : act === 'like' ? likeBack(id, key) : act === 'save' && bringable(id) ? bringBack(id, key) : `/?p=${id}${key ? `&k=${encodeURIComponent(key)}` : ''}`;
/** Google's start, on the way to there. */
export const startTo = (then: string | null): string => '/auth/google/start' + (then ? '?then=' + encodeURIComponent(then) : '');

/** The others are kept in this tab as they go to sign in, and done once, on the work they were asked for. */
export type Later = Extract<Act, 'favorite' | 'comments' | 'details' | 'follow' | 'connect'>;
const LATER: readonly string[] = ['favorite', 'comments', 'details', 'follow', 'connect'] satisfies Later[];
const HELD = 'tiffin.reach', HELD_MS = 60 * 60_000;

export function hold(store: Pick<Storage, 'setItem' | 'removeItem'>, page: string, act: Act, now = Date.now()): void {
  try { if (LATER.includes(act)) store.setItem(HELD, JSON.stringify({ page, act, at: now })); else store.removeItem(HELD); } catch { /* A tab that keeps nothing: they press it again. */ }
}

/** What they came back for on this work, once: it is gone when it is read, and nothing comes of it on another work or an hour later. */
export function held(store: Pick<Storage, 'getItem' | 'removeItem'>, page: string | null, now = Date.now()): Later | null {
  try {
    const h = JSON.parse(store.getItem(HELD) ?? 'null') as { page: string; act: string; at: number } | null;
    store.removeItem(HELD);
    return h && h.page === page && LATER.includes(h.act) && now - h.at < HELD_MS ? h.act as Later : null;
  } catch { return null; }
}
