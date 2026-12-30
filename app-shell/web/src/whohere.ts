import type { Me } from './api.js';

/*
 * Who is here, as tiffin says it. Not told is not nobody (owner 12-30: signed out again and again): where no answer comes, or one that says
 * nothing of it, it is asked again by itself, and what was known stands. Somebody is signed out only where tiffin says so.
 */
/** How long before each asking after one with no answer: twice quickly, for the first screen waits on it, and then ever later. */
const WAITS = [300, 900, 3_000, 8_000, 20_000, 60_000] as const, QUICK = 2;
/** An answer is as good as new for so long: the app seen again sooner does not ask. One left hanging longer than the other is none. */
const FRESH = 60_000, PATIENCE = 10_000;

/** Whether an answer says who is here at all: a network's own sign-in page or an error's words do not. */
export const saysWho = (m: unknown): m is Me => typeof m === 'object' && m !== null && 'person' in m;
/** Signed out by their own hand, before it is asked again. */
export const without = (me: Me | null): Me | null => me && { ...me, person: null, joining: null, needsAgent: false };

export interface Asker {
  /** Asks, or joins what is being asked: what is said, or null for no answer (it goes on asking where nothing is known). */
  now: () => Promise<Me | null>;
  /** Something changed who is here: what was asked before that says nothing any more. */
  anew: () => Promise<Me | null>;
  /** The app is seen again, or the network is back. */
  back: () => void;
  stop: () => void;
}
export function asker(ask: () => Promise<Me>, said: (m: Me) => void, /** Nothing said at first, and it goes on being asked: called once. */ silent: () => void, clock: () => number = () => Date.now()): Asker {
  let known = false, at = 0, misses = 0, turn = 0, hushed = false, timer: ReturnType<typeof setTimeout> | undefined, going: Promise<Me | null> | null = null;
  const once = async (mine: number): Promise<Me | null> => {
    let late: ReturnType<typeof setTimeout> | undefined;
    const m = await Promise.race([ask().catch(() => null), new Promise<null>((ok) => { late = setTimeout(ok, PATIENCE, null); })]);
    clearTimeout(late);
    if (mine !== turn) return null;
    going = null;
    if (m) { known = true; misses = 0; at = clock(); said(m); return m; }
    if (known) return null;
    timer = setTimeout(() => void now(), WAITS[Math.min(misses++, WAITS.length - 1)]);
    if (misses > QUICK && !hushed) { hushed = true; silent(); }
    return null;
  };
  const now = (): Promise<Me | null> => { clearTimeout(timer); return going ??= once(turn); };
  const drop = (): void => { turn++; going = null; clearTimeout(timer); };
  return { now, anew: () => { drop(); known = false; misses = 0; return now(); }, back: () => { if (!known || clock() - at >= FRESH) void now(); }, stop: drop };
}

/** Asks as the app is seen again, by whichever of them a browser tells it. */
export function whenBack(back: () => void): () => void {
  const seen = (): void => { if (document.visibilityState === 'visible') back(); };
  document.addEventListener('visibilitychange', seen); addEventListener('pageshow', seen); addEventListener('online', back);
  return () => { document.removeEventListener('visibilitychange', seen); removeEventListener('pageshow', seen); removeEventListener('online', back); };
}
