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

/** When the way to say something comes over a work opened by its link: after two touches, once the hand has rested; and how long it stands, in ms. */
export const DOOR = { touches: 2, rest: 500, stays: 3600 } as const;
/** `none`: the work alone. `seen`: it has stood its time, and stays a mark. */
export interface DoorAt { n: number; is: 'none' | 'up' | 'small'; seen: boolean }
export const shut: DoorAt = { n: 0, is: 'none', seen: false }, stood: DoorAt = { n: 0, is: 'small', seen: true };
export function doorOn(d: DoorAt, what: 'touch' | 'rest' | 'stayed'): DoorAt {
  if (what === 'touch') return { ...d, n: d.n + 1, is: d.is === 'up' ? 'small' : d.is };
  if (what === 'rest') return d.n >= DOOR.touches && !d.seen && d.is !== 'up' ? { ...d, is: 'up' } : d;
  return d.is === 'up' ? { ...d, is: 'small', seen: true } : d;
}

export interface Other { id: string; name: string; picture: string; text: string; likes: number }
/** Whose words stand beside theirs: the two most liked that were said to the work, the newer first where two are alike. */
export const othersOf = (l: readonly (Other & { at: number; hearted?: boolean; reported?: boolean })[]): Other[] => l.filter((c) => c.text.trim() && !c.reported).sort((a, b) => b.likes - a.likes || b.at - a.at).slice(0, 2).map(({ id, name, picture, text, likes }) => ({ id, name, picture, text, likes }));

/** What other people said of it, as somewhere to begin a change of it: as many as there is room for, and never their own words. */
export const beginsOf = (l: readonly (Other & { at: number; mine?: boolean; hearted?: boolean; reported?: boolean })[], room: number): Other[] => othersOf(l.filter((c) => !c.mine)).slice(0, Math.max(0, room));

/** The words of others they would say too, by a heart and with no account: kept in this browser, and told to the server once they are signed in. Nobody else's number is moved by it before. */
const HEARTS = 'tiffin.hearts', HEARTS_MOST = 40;
export function heartsKept(store: Store): string[] { try { const l = JSON.parse(store.getItem(HEARTS) ?? '[]') as unknown; return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string').slice(-HEARTS_MOST) : []; } catch { return []; } }
export function keepHearts(store: Store, l: readonly string[]): void { try { if (l.length) store.setItem(HEARTS, JSON.stringify(l.slice(-HEARTS_MOST))); else store.removeItem(HEARTS); } catch { /* They last as long as the page. */ } }
