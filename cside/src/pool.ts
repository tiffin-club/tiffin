/*
 * The boxes C-Side may run, and what happens to one that hangs. Kept apart from index.ts, which imports
 * cloudflare:workers, so the tests can run it.
 */

/** At most this many boxes run at once (wrangler.toml max_instances): whatever the app names its box, it lands on one of these. */
export const POOL = 60;
/**
 * One caller's loads take this many boxes. Past that they take a free box only while more than SPARE are free, and
 * otherwise share the caller's own, so one caller that sends without end never takes the boxes the others need.
 */
export const EACH = 6, SPARE = 20;
/** A box is warm this long after its last load (index.ts sleepAfter). */
export const WARM_MS = 10_000;
/** A box up this long is given no new load while another is free, so it sleeps and starts afresh before MAX_LIFE_MS. */
export const TIRED_MS = 8 * 60_000;

/** What the pool knows of one box: the loads on it, the name that used it last, when its last load ended, and since when it is up. */
export interface Slot { loads: { id: string; who: string; until: number }[]; name?: string; ended?: number; up?: number }
export type Slots = Record<string, Slot>;

/** Who a box name is for: the person, whatever they ask of the box (`publish-g_1`, `preview-g_1`), or the name itself. */
export const whoOf = (name: string): string => name.replace(/^(?:mcp|hermes|pub|publish|preview|audit)-/, '');

/**
 * The box a load goes to. A free one: the box this name just used, so an upload's second load finds its box warm; else any
 * warm one; else one asleep. With none free for this caller, the one with the fewest loads. A load that never says it
 * ended lapses after the longest a load may run.
 */
export function take(slots: Slots, name: string, id: string, now: number, n = POOL): { slots: Slots; box: string; shared: boolean } {
  const who = whoOf(name), next: Slots = {};
  for (let i = 0; i < n; i++) { const s = slots[`cside-${i}`]; next[`cside-${i}`] = { ...s, loads: (s?.loads ?? []).filter((l) => l.until > now) }; }
  const all = Object.keys(next), free = all.filter((b) => !next[b]!.loads.length), mine = all.filter((b) => next[b]!.loads.some((l) => l.who === who));
  const warm = (s: Slot): boolean => s.ended !== undefined && now - s.ended < WARM_MS;
  const rank = (b: string): number => { const s = next[b]!; return !warm(s) ? 2 : now - (s.up ?? now) > TIRED_MS ? 3 : s.name === name ? 0 : 1; };
  const own = mine.length < EACH || free.length > SPARE;
  const least = (bs: string[], of: (b: string) => number): string => bs.reduce((a, b) => (of(b) < of(a) ? b : a));
  const box = own && free.length ? least(free, rank) : least(mine.length >= EACH ? mine : all, (b) => next[b]!.loads.length);
  const s = next[box]!, shared = s.loads.length > 0;
  next[box] = { ...s, name, up: shared || warm(s) ? s.up ?? now : now, loads: [...s.loads, { id, who, until: now + LOAD_MS + WARM_MS }] };
  return { slots: next, box, shared };
}

/** A load ended: its box is free again, and warm where it still stands. */
export function give(slots: Slots, box: string, id: string, stands: boolean, now: number): Slots {
  const s = slots[box];
  return s ? { ...slots, [box]: { ...s, loads: s.loads.filter((l) => l.id !== id), ended: stands ? now : undefined } } : slots;
}

/** The longest one request may hold a box: the app's longest wait (a look on a cold box, 40 s of the app's 150 s budget
 * per round, covers 90 s) and room for a cold start of up to a minute. */
export const LOAD_MS = 130_000;

/**
 * One box's requests. A request that throws kills the box (`kill`), unless another request is still running on it: then
 * the box is left to its sleep, which kills it too (index.ts). A request the app gave up (its signal aborted) leaves the
 * box to its sleep: the box is not at fault, and killing it made the app's next request wait out a cold start. A request that outlives `ms`
 * kills the box whatever else runs on it: a hung load keeps the box awake, and its sleep may never come; the other
 * request fails, and its caller makes do without the box.
 */
export class Guard {
  busy = 0;
  constructor(private readonly kill: () => Promise<unknown>, private readonly ms = LOAD_MS) {}

  async run<T>(work: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    this.busy++;
    let timer: ReturnType<typeof setTimeout> | undefined, onAbort: (() => void) | undefined, hung = false;
    try {
      return await Promise.race([
        work(),
        new Promise<never>((_, no) => {
          timer = setTimeout(() => { hung = true; no(new Error(`C-Side box timeout after ${this.ms} ms`)); }, this.ms);
          onAbort = () => no(new Error('C-Side box timeout: the app gave up'));
          if (signal?.aborted) onAbort(); else signal?.addEventListener('abort', onAbort, { once: true });
        }),
      ]);
    } catch (e) {
      // Killed when it hung or its work threw; an app that gave up leaves it to its sleep.
      if (hung || (!signal?.aborted && this.busy === 1)) await this.kill().catch(() => undefined);
      throw e;
    } finally {
      clearTimeout(timer);
      if (onAbort) signal?.removeEventListener('abort', onAbort);
      this.busy--;
    }
  }
}

/*
 * The last nets: nothing above may rely on the container library's own
 * alarm. A watchdog (index.ts scheduled) looks at every box of the pool and kills one that has run too long or sits idle.
 * Each box keeps the seconds it ran today and the seconds it worked, and one that ran far past its work is said (`idles`).
 */
/** No box runs longer than this in one go, whatever it is doing; a make's loads start a fresh one. */
export const MAX_LIFE_MS = 15 * 60_000;
/** A running box with no load for this long is killed by the watchdog (its own sleep should have taken it at 10 s). */
export const IDLE_KILL_MS = 2 * 60_000;
/** A box whose day ran this much longer than its loads, and over four times as long, stays up for nothing. */
export const IDLE_DAY_S = 3600;
export const idles = (ran: number, worked: number): boolean => ran - worked > IDLE_DAY_S && ran > 4 * worked;

export interface BoxState { running: boolean; startedAt?: number; activeAt?: number; busy: number }

/** What the watchdog does with a box: keep it, or kill it because it is too old or idle. */
export function verdict(now: number, s: BoxState): 'keep' | 'old' | 'idle' {
  if (!s.running) return 'keep';
  if (s.startedAt !== undefined && now - s.startedAt > MAX_LIFE_MS) return 'old';
  if (s.busy === 0 && now - (s.activeAt ?? s.startedAt ?? 0) > IDLE_KILL_MS) return 'idle';
  return 'keep';
}

export const dayOf = (t: number): string => new Date(t).toISOString().slice(0, 10);

/** The seconds a box has run today: what it counted when it stopped, and the run it is in now. */
export function ranToday(now: number, counted: number, startedAt?: number): number {
  const midnight = Date.parse(dayOf(now) + 'T00:00:00Z');
  return counted + (startedAt === undefined ? 0 : Math.max(0, Math.ceil((now - Math.max(startedAt, midnight)) / 1000)));
}
