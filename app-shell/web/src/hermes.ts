/** The seats as /api/hermes gives them (api.ts's HermesView); not imported, so the worker's tests can read this file. */
interface Seats { seats: { name: string; live: boolean }[] }

/*
 * Whether a Hermes that was just approved has come (owner 12-09: "헤르메스 연동된거냐 안된듯?"). Approving only lets the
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

/** What Hermes is doing, as the curtain says it (src/hermes/gateway.ts Step): a few words beside the umbrella, nothing for a step it does not know. */
const DOING: Readonly<Record<string, string>> = { guide: 'Planning the page', look: 'Finding pictures', write: 'Building the page' };
export const doingOf = (step: unknown): string | null => (typeof step === 'string' && Object.hasOwn(DOING, step) ? DOING[step]! : null);

/**
 * A page that comes after the person said something to Hermes (and before they lose interest: 15 minutes) opens in Mine on
 * its own; they asked for it. A page nobody asked for (a cron job's) only knocks. `askedAt` is when they last spoke.
 */
export const ASKED_FOR_MS = 15 * 60_000;
export const opensOnArrival = (askedAt: number, now = Date.now()): boolean => askedAt > 0 && now - askedAt <= ASKED_FOR_MS;
