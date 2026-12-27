import type { Turn } from './ais.js';

/*
 * What stands over a work that plays, between the ✕ and the ⋯: it is watched first (owner 12-26), and worked on by whoever calls for it.
 * At rest there is one mark, the way to their AIs (Door.tsx). How it stands is said over the work only as it happens in front of them, and is gone
 * once it is read; from then on, and on every later visit, a dot on the ⋯ tells of it, and the whole line stands under the work set back.
 * DOM-free.
 */
/** How long what asks nothing of them stays to be read. */
export const READ_MS = 6000;

/** What the line would tell, as one thing: theirs on its way, whoever has it; what came of it, before and after their Keep; that it did not. None where nothing is theirs to know. */
export const thingOf = ({ is, ask, held }: Pick<Turn, 'is' | 'ask' | 'held'>): string | null =>
  is === 'done' || is === 'held' ? `${ask?.id ?? held?.change ?? ''} came` : is === 'failed' ? `${ask!.id} failed` : is === 'waiting' || is === 'taken' ? `${ask!.id} said` : null;
/** It asks something of them, so no clock takes it away: their word on a change they alone see yet, or saying it once more. */
export const needsThem = ({ is, held }: Pick<Turn, 'is' | 'held'>): boolean => Boolean(held) || is === 'failed';

/** The dot on the ⋯: what the line would tell and does not, for as long as it is on its way or asks something of them. What came and has been read is done with. */
export const dotOf = (turn: Pick<Turn, 'is' | 'ask' | 'held'>, shown: boolean, read: string | null): boolean => {
  const thing = thingOf(turn);
  return thing !== null && !shown && !(turn.is === 'done' && !turn.held && read === thing);
};

export function overOf(o: { /** The work is set back. */ back: boolean; /** The line is what they are at: the page as it was is on the stage, or their yes has just gone through. */ was: boolean; /** There is someone to say something to. */ may: boolean; thing: string | null; /** It happened in front of them, this visit. */ here: boolean; /** The thing they have read. */ read: string | null }): 'line' | 'door' | 'none' {
  return o.back || o.was || (o.thing !== null && o.here && o.read !== o.thing) ? 'line' : o.may ? 'door' : 'none';
}
