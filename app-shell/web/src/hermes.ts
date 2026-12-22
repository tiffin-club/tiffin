/** The seats as /api/hermes gives them (api.ts's HermesView); not imported, so the worker's tests can read this file. */
interface Seats { seats: { name: string; live: boolean }[] }

/*
 * Whether a Hermes that was just approved has come ("헤르메스 연동된거냐 안된듯?"). Approving only lets the
 * machine collect its token; it is there when its gateway asks tiffin for words (the seat is live). A seat that is not
 * live has its token but its gateway has not loaded the plugin yet: it needs a restart. No seat at all: the terminal
 * never collected the approval.
 */
export type Arrival = 'live' | 'asleep' | 'none';

export function arrivalOf(view: Seats | null, host: string): Arrival {
  const seat = view?.seats.find((s) => s.name === host);
  return !seat ? 'none' : seat.live ? 'live' : 'asleep';
}

/** How long the talk waits for it: a check every two seconds, a restart's worth before it asks for one, then two minutes. */
export const LOOK_MS = 2000, NUDGE_AFTER = 10, GIVE_UP_AFTER = 60;

/**
 * How long the umbrella waits for a sign of Hermes (marathon 12-11: it took 91 s to answer 63 characters, and a Hermes that
 * never answers left it turning for good). The count starts when the person speaks and again at each sign of it at work;
 * past it, with Hermes not at work, the talk says so. 90 s is how long a silent Hermes is believed to be working (gateway.ts TYPING_MS).
 */
export const QUIET_MS = 90_000;
export const hasGoneQuiet = (since: number, working: boolean, now = Date.now()): boolean => since > 0 && !working && now - since > QUIET_MS;

/** What Hermes is doing, as the curtain says it (src/hermes/gateway.ts Step): a few words beside the umbrella, nothing for a step it does not know. */
const DOING: Readonly<Record<string, string>> = { read: 'Reading the page', guide: 'Planning the page', look: 'Finding pictures', write: 'Building the page' };
export const doingOf = (step: unknown): string | null => (typeof step === 'string' && Object.hasOwn(DOING, step) ? DOING[step]! : null);

/**
 * A page that comes after the person said something to Hermes (and before they lose interest: 15 minutes) opens in Mine on
 * its own; they asked for it. A page nobody asked for (a cron job's) only knocks. `askedAt` is when they last spoke.
 */
export const ASKED_FOR_MS = 15 * 60_000;
export const opensOnArrival = (askedAt: number, now = Date.now()): boolean => askedAt > 0 && now - askedAt <= ASKED_FOR_MS;

/**
 * The umbrella while Hermes works (it showed none while Hermes answered): once it has spoken and is still
 * at it, a waiting turn stands under its words; it goes when Hermes is done, and one the person has answered past stops waiting.
 */
export function holdWorking<T extends { step: string; waiting?: boolean; doing?: string }>(turns: T[], working: boolean, asked: boolean, doing: string | null): (T | { step: string; lines: string[]; waiting: true; doing?: string })[] {
  const t = turns.map((x, i) => (x.step === 'working' && x.waiting && i < turns.length - 1 ? { ...x, waiting: false } : x));
  const end = t.at(-1);
  if (working && asked && end && !end.waiting) return [...t, { step: 'working', lines: [], waiting: true, ...(doing ? { doing } : {}) }];
  if (!working && end?.step === 'working') return t.slice(0, -1);
  return t;
}

/**
 * Where the wait for a Hermes just approved stands after `i` looks (Profile → Hermes, HermesConnect.tsx): here once its seat
 * is live; asked for a restart once, a restart's worth in, if it has its token but is not listening; given up after
 * GIVE_UP_AFTER looks; else still waiting.
 */
export type Wait = 'here' | 'wake' | 'wait' | 'lost';
export function waitOf(i: number, at: Arrival): Wait {
  if (at === 'live') return 'here';
  if (i >= GIVE_UP_AFTER) return 'lost';
  return i >= NUDGE_AFTER && at === 'asleep' ? 'wake' : 'wait';
}
