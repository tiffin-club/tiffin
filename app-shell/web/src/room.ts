import { wayOf, type Ai } from './ais.js';
import { cameOf, isOpen, lineOf, standOf, type Ask } from './asking.js';
import { ago } from './living.js';
import { nameOf } from './madeby.js';
import { modelName } from './modelname.js';

/*
 * The room (Room.tsx): the whole screen that opens as something is said to a work, where the AI it went to answers. What it says there, of
 * an ask: how that stands, what was said on both sides in the order it came, the last thing the AI did for it, and the one thing to do now.
 * Every word is of something that happened. DOM-free.
 */
/** One word of either side. `heard`: theirs, added later, and the AI has been given it. */
export interface Word { by: 'me' | 'ai'; words: string; at: number; heard?: boolean }
/** The one thing to do now. `open`: the AI's own app, by its address, or the words to paste in it. */
export type Go = { /** `again`: to say it another way, in the field. */ is: 'connect' | 'again' | 'leave' | 'play' } | { is: 'open'; name: string; open: string | null; copy: string | null };
export interface Room { is: ReturnType<typeof standOf> | 'done' | 'failed' | 'stopped'; /** The AI it is with, by the name it connected with. */ who: string | null; says: string; /** The last thing it did, and how long ago. */ last: string; talk: Word[]; /** Which of those is read first: the AI's newest. */ loud: number; go: Go; /** Another of theirs that hears by itself, where the one it went to has not answered. */ give: string | null }

const DID: Record<string, string> = { read: 'Read the page', studied: 'Looked at other works', played: 'Played it through', sent: 'Sent it' };

export function roomOf(a: Ask, ais: readonly Ai[], now = Date.now()): Room {
  const who = a.app ?? a.told?.app ?? a.for ?? null, is = isOpen(a) ? standOf(a, ais, now) : a.state as 'done' | 'failed' | 'stopped';
  const said = (a.talk ?? []).filter((l) => l.who !== 'did').map((l): Word => ({ by: l.who === 'ai' ? 'ai' : 'me', words: l.words, at: l.at, ...(l.who === 'person' ? { heard: Boolean(l.told) } : {}) }));
  const talk: Word[] = [{ by: 'me', words: a.words, at: a.at }, ...said];
  // What came of it, or why it could not be made, is its last word.
  const end = is === 'done' ? cameOf(a) : is === 'failed' ? a.said : undefined;
  if (end && talk.findLast((w) => w.by === 'ai')?.words !== end) talk.push({ by: 'ai', words: end, at: a.ended ?? now });
  const did = a.talk?.findLast((l) => l.who === 'did'), when = (at: number): string => { const t = ago(at, now); return t === 'now' ? 'just now' : `${t} ago`; };
  const last = is === 'on' ? (did ? `${DID[did.words] ?? 'At it'}, ${when(did.at)}` : `Took it ${when(a.taken ?? a.at)}`) : is === 'asked' ? when(a.told?.at ?? a.at) : '';
  const name = (a.model && modelName(a.model)) || (who && nameOf(who)) || 'Your AI';
  const says = is === 'done' ? (a.made && a.made.page !== a.page ? `${name} made your spin-off` : `${name} changed it`) : is === 'failed' ? `${name} could not make it` : lineOf(a, ais, now);
  const stuck = is === 'unsent' || is === 'quiet', way = stuck ? wayOf(a, ais, now) : null;
  const go: Go = is === 'done' ? { is: 'play' } : is === 'failed' || is === 'stopped' ? { is: 'again' } : !stuck ? { is: 'leave' } : !ais.length ? { is: 'connect' } : way ? { is: 'open', ...way } : { is: 'leave' };
  return { is, who, says, last, talk, loud: talk.findLastIndex((w) => w.by === 'ai'), go, give: stuck ? ais.find((x) => x.hears && x.name !== who)?.name ?? null : null };
}
