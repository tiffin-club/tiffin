import { seenIn } from './seen-in.js';

/*
 * Where a work stands to the Lounge, for the one button that says it and changes it: in Mine, on a new work and on the card in a chat
 * (src/connector/card.ts). A new work goes there by itself in ten minutes (src/page/byitself.ts); one press holds it, one more lets it
 * go on with what it had left. In the Lounge, or held, it says first what it would do, in its own place, and does it when pressed again.
 */
export type Stand = { st: 'goes'; /** When it goes; none while its check is not in. */ at?: number } | { st: 'rest'; /** What it had left, in ms. */ left: number } | { st: 'in' } | { st: 'held'; /** What of somebody's own was seen in it. */ why?: string };
export type Does = 'hold' | 'on' | 'send' | 'out';
/** What a new work waits (src/page/byitself.ts WAIT_MS). */
export const TEN = 600_000;
/** Pressed twice at once is one press; what it would do stays said for so long. */
export const FIRST_MS = 300, ARM_MS = 4000;

export const minsOf = (left: number): number => Math.max(1, Math.ceil(left / 60_000));
export const WORDS = { goes: ['Lounge', 'Goes to the Lounge', 'Hold it'], rest: ['Held', 'Held, not in the Lounge', 'Let it go on'], in: ['In the Lounge', 'In the Lounge, everyone can play it', 'Take out'], held: ['Held', 'Held, not in the Lounge', 'To the Lounge'] } as const;
export function reads(s: Stand, now = Date.now()): { says: string; more: string; alt: string; label: string } {
  const [says, whole, does] = WORDS[s.st], more = s.st === 'goes' ? (s.at === undefined ? '' : `in ${minsOf(s.at - now)} min`) : s.st === 'held' ? s.why ?? '' : '';
  return { says, more, alt: s.st === 'in' || s.st === 'held' ? does : '', label: `${whole}${more && (s.st === 'goes' ? ' ' : ', ') + more}. ${does}` };
}
/** What a press does; `since`, ms since the press that said it first. */
export const armed = (s: Stand, since: number | null): Does | 'arm' => (s.st === 'goes' ? 'hold' : s.st === 'rest' ? 'on' : since === null || since <= FIRST_MS ? 'arm' : s.st === 'in' ? 'out' : 'send');
/** How full its ring stands, and from where it fills by itself. */
export function ringOf(s: Stand, now = Date.now()): { q: number; dl: number } {
  const left = s.st === 'goes' ? (s.at === undefined ? TEN : Math.min(TEN, Math.max(0, s.at - now))) : s.st === 'rest' ? Math.min(TEN, s.left) : 0;
  return { q: 1 - left / TEN, dl: s.st === 'goes' ? Math.round(left - TEN) : 0 };
}
export const whereSays = (p: { in?: boolean; goes?: number; waits?: boolean; rest?: number; asks?: readonly string[] }): Stand => (p.in ? { st: 'in' } : p.goes !== undefined ? { st: 'goes', at: p.goes } : p.waits ? { st: 'goes' } : p.rest !== undefined ? { st: 'rest', left: p.rest } : { st: 'held', ...(p.asks?.length ? { why: seenIn(p.asks) } : {}) });

/** Whether Mine says it: while it is on its way, or held for something seen in it. One that is in says nothing of it, and one its maker keeps is only theirs. */
export const told = (s: Stand): boolean => s.st === 'goes' || s.st === 'rest' || (s.st === 'held' && Boolean(s.why));

/** What the small tag under a work says: that a change of it waits for its maker, where others have the work as it was; else that the work is theirs alone. */
export const onlyYours = (at: { open: boolean } | undefined, waits: boolean | undefined): string => (waits && at?.open !== false ? 'New version, only you' : 'Only you');

/** The ring, and in it the mark of what a press does or of where the work is. */
export const RING = '<circle class="rgt" cx="12" cy="12" r="10"/><circle class="rgp" cx="12" cy="12" r="10" pathLength="1"/><path class="rg0" d="M9.75 8.5v7M14.25 8.5v7"/><path class="rg1" d="M10.25 8.25l5.5 3.75-5.5 3.75z"/><circle class="rg2" cx="12" cy="12" r="4"/><g class="rg3"><path d="M9.25 11V9.25a2.75 2.75 0 0 1 5.5 0V11" fill="none"/><rect x="7.5" y="11" width="9" height="6.5" rx="1.5"/></g>';
