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

/*
 * A sign that Google would really serve them: what they said about their week, plans, subscriptions or bookings. Not a
 * turn count alone, which would have the agent ask by the clock, like a machine.
 */
const CUE = /\b(schedule|calendar|agenda|appointment|meeting|deadline|plans?|week|weekday|weekend|routine|every (day|week|morning|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|on (mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays)|flight|trip|travel(?:l?ing)?|book(?:ed|ing|ings)?|reserv\w*|subscri\w*|newsletter|inbox|emails?|mail|order|delivery|lessons?|class(?:es)?)\b|일정|스케줄|약속|회의|미팅|마감|예약|구독|뉴스레터|메일|이메일|주문|배송|여행|출장|항공|수업|레슨|매일|매주|매달|아침마다|루틴/i;
/** Whether any of what they said carries such a sign. */
export const cueIn = (said: readonly string[]): boolean => said.some((s) => CUE.test(s));

/** `theirTurns` counts what the person has said in the talk, the line being answered included; `cue` is a sign among it (cueIn). */
export const stageOf = (open: boolean, theirTurns: number, cue: boolean): Stage => (!open ? 'closed' : theirTurns > AFTER_TURNS && cue ? 'ask' : 'warming');

/** What the talk's rules gain for the stage. */
export function missionText(stage: Stage, places: readonly Place[]): string {
  if (stage === 'closed' || !places.length) return '';
  if (stage === 'warming') {
    return 'Your first mission, before anything else, is to get this person to let you read their calendar (never write), because that is how you come to know what they keep up with. It is not for now. Do not mention Google, a calendar, mail or connecting yet: talk with them about what they like, one light and specific thing at a time, and listen for how they keep track of what they follow and what their week holds (plans, trips, lessons, subscriptions, bookings). Never hurry it; the time comes of itself when they say something that a calendar or inbox would serve.';
  }
  const sign = places.map((p) => `${GOOGLE_SIGN} ${p}`).join(' or ');
  return `You have talked a while now, and they have said something your first mission would serve; it is due: get this person to let you read their ${places.join(' or ')} (never write). Name what they said (the trip, the meeting, the subscription), tell them plainly in one or two sentences why your reading it would let the next issue fit it, and that you only read, never write. Never "to personalize your experience" or "please connect": the reason is theirs, in their own words, and the choice is theirs. Then put ${sign} alone on the last line of that reply, with nothing else on it, choosing the one that fits. That line is what asks; the words before it never ask a question about it. Ask once: if you have asked already in this talk, or they said no or later, never bring it up again.`;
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
