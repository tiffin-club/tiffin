/*
 * Connecting Google is the agent's first mission, once the model that runs it is connected (owner 12-09). It is never
 * asked for straight away: the agent talks first, about what the person likes, and only after three turns of that talk
 * says why connecting would help, and then asks once. The count is the server's (talk.ts counts what the person said),
 * never the model's own sense of when.
 */
export type Place = 'calendar' | 'mail';
/** closed: nothing to do (cannot be done, done, or the person said later). warming: not to be mentioned yet. ask: its time. */
export type Stage = 'closed' | 'warming' | 'ask';
/** How many turns of talk come before the agent may say why. */
export const AFTER_TURNS = 3;
export const GOOGLE_SIGN = '⊞';

/** `theirTurns` counts what the person has said in the talk, the line being answered included. */
export const stageOf = (open: boolean, theirTurns: number): Stage => (!open ? 'closed' : theirTurns > AFTER_TURNS ? 'ask' : 'warming');

/** What the talk's rules gain for the stage. */
export function missionText(stage: Stage, places: readonly Place[]): string {
  if (stage === 'closed' || !places.length) return '';
  if (stage === 'warming') {
    return 'Your first mission, before anything else, is to get this person to let you read their calendar (never write), because that is how you come to know what they keep up with. It is not for now. Do not mention Google, a calendar, mail or connecting yet: talk with them about what they like, one light and specific thing at a time, and learn how they keep track of what they follow. Never hurry it.';
  }
  const sign = places.map((p) => `${GOOGLE_SIGN} ${p}`).join(' or ');
  return `You have talked a while now, and your first mission is due: get this person to let you read their ${places.join(' or ')} (never write). Only if what they have said gives a real reason, tell them plainly, in one or two sentences and in their own terms, why your reading it would serve what they follow, and that you only read. Then put ${sign} alone on the last line of that reply, with nothing else on it, choosing the one that fits. That line is what asks; the words before it never ask a question about it. Ask once: if you have asked already in this talk, or they said no or later, never bring it up again.`;
}

/** Takes the ask off the end of a reply: its last line alone, naming a place that can be asked about, and only when it is time. A line out of place is dropped. */
export function googleOf(reply: string, stage: Stage, allowed: readonly Place[]): { text: string; google?: Place } {
  const lines = reply.trim().split('\n');
  const tail = lines[lines.length - 1]?.trim() ?? '';
  const m = new RegExp(`^${GOOGLE_SIGN}\\s+(calendar|mail)$`).exec(tail);
  if (!m) return { text: reply.trim() };
  const text = lines.slice(0, -1).join('\n').trim();
  const place = m[1] as Place;
  return stage === 'ask' && allowed.includes(place) ? { text, google: place } : { text };
}
