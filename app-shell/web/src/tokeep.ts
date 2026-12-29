import { keepLine } from './guest.js';

/*
 * A draft somebody's AI put up (src/carried/open.ts) opens by an address that holds the key it is kept by. The key is taken out of the
 * address into this browser as it opens, so that the address sent on, by the browser's own Share too, hands the work to nobody. DOM-free.
 */
/** As long as a draft is there (src/carried/visit.ts); and how long a Save pressed before the sign-in is waited for, as its way back is (src/account/auth.ts THEN_S). */
export const DRAFT_MS = 7 * 24 * 60 * 60_000, PRESSED_MS = 15 * 60_000;
type Held = [page: string, key: string, at: number, pressed?: number];
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const AT = 'tiffin.tokeep', KEY = /^keep\.[A-Za-z0-9_-]{43}$/;

function all(store: Store, now: number): Held[] {
  try { const l: unknown = JSON.parse(store.getItem(AT) ?? '[]'); return (Array.isArray(l) ? l as Held[] : []).filter((d) => Array.isArray(d) && now - d[2] < DRAFT_MS); } catch { return []; }
}
const put = (store: Store, l: Held[]): boolean => { try { store.setItem(AT, JSON.stringify(l.slice(0, 20))); return true; } catch { return false; } };

/** The key a draft is kept by, from its address or as this browser has it. `out`: it is held here now, and may leave the address. */
export function keyToKeep(store: Store, page: string | null, k: string | null, now = Date.now()): { key: string | null; out: boolean } {
  const had = all(store, now), its = had.find(([p]) => p === page);
  if (!page || !k || !KEY.test(k)) return { key: its?.[1] || null, out: false };
  return { key: k, out: put(store, [[page, k, now, its?.[3]], ...had.filter(([p]) => p !== page)]) };
}
/** Save was pressed on it here, signed out: it is kept as they come back signed in. */
export function pressKeep(store: Store, page: string, now = Date.now()): void {
  const had = all(store, now), its = had.find(([p]) => p === page);
  put(store, [[page, its?.[1] ?? '', its?.[2] ?? now, now], ...had.filter(([p]) => p !== page)]);
}
/** Whether it was, once: an address alone, whoever made it, keeps nothing. */
export function pressedKeep(store: Store, page: string, now = Date.now()): boolean {
  const had = all(store, now), its = had.find(([p]) => p === page);
  if (!its?.[3]) return false;
  put(store, its[1] ? had.map((d) => (d === its ? [d[0], d[1], d[2]] : d)) : had.filter((d) => d !== its));
  return now - its[3] < PRESSED_MS;
}
/** Signed out, or their data deleted: the next one at this device keeps nothing of theirs. */
export function forgetKeys(): void { try { localStorage.removeItem(AT); keepLine(localStorage, null); } catch { /* It kept none. */ } }
