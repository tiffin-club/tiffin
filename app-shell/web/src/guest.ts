import type { Ask } from './asking.js';

/*
 * What somebody with no account said about a work, on its way through an AI of theirs and back (src/carried/carried.ts), as this browser
 * has it. The server knows what was said and what came; the line to paste holds a code that is given once, so it is kept here for as long
 * as it lives. DOM-free.
 */
export type CarriedIs = 'out' | 'taken' | 'expired' | 'made' | 'stopped' | 'failed';
export interface Carried { ask: string; page: string; /** Where it was said. */ as: string; words: string; at: number; app: string | null; state: CarriedIs; until: number | null; made: { page: string; kept: boolean; v: number } | null }
export interface CarriedLine { ask: string; line: string; until: number }

/** How often what became of it is asked after, while it is looked at; and how long an AI has it before the file it may have given them is asked for. */
export const LOOKS_MS = 4000, LATE_MS = 20_000;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const AT = 'tiffin.carry';
/** The last line this browser was given; one that is over still says that something was asked here. */
export function lineKept(store: Store): CarriedLine | null {
  try { const l = JSON.parse(store.getItem(AT) ?? 'null') as CarriedLine | null; return l && typeof l.ask === 'string' && typeof l.line === 'string' && typeof l.until === 'number' ? l : null; } catch { return null; }
}
export function keepLine(store: Store, l: CarriedLine | null): void { try { if (l) store.setItem(AT, JSON.stringify(l)); else store.removeItem(AT); } catch { /* It lives as long as the tab. */ } }
/** The line for this ask, where it can still be pasted: a new one would end it for the AI it may be with already. */
export const lineFor = (l: CarriedLine | null, ask: string, now = Date.now()): CarriedLine | null => (l && l.ask === ask && now < l.until ? l : null);

/** What is under way on this work, said to it or to what came of it; null where nothing is, or it was let go. */
export const underWay = (all: readonly Carried[] | null, page: string): Carried | null => { const a = all?.find((x) => x.as === page || x.page === page || x.made?.page === page); return a && (a.state === 'out' || a.state === 'expired' || a.state === 'taken') ? a : null; };
/** What came of what was said to this work, and is nobody's yet. */
export const cameTo = (all: readonly Carried[] | null, page: string): Carried | null => { const a = all?.find((x) => x.page === page || x.as === page || x.made?.page === page); return a?.state === 'made' && a.made && !a.made.kept ? a : null; };
/** Whether this browser made it. */
export const madeHere = (all: readonly Carried[] | null, page: string): boolean => Boolean(all?.some((x) => x.made?.page === page && !x.made.kept));

/** The same, as the talk over a work reads it (Talk.tsx). */
export const asAsk = (a: Carried, now = Date.now()): Ask => ({ id: a.ask, page: a.page, as: a.as, words: a.words, at: a.at, state: 'taken', heard: now, ...(a.app ? { app: a.app } : {}) }) as Ask;
/** The line's first words, which are the person's; what stands under them is for the AI. */
export const firstOf = (line: string): string => line.split('\n')[0]!;
