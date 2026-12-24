/*
 * The boxes C-Side may run, and what happens to one that hangs (issue #546: on 12-14 the boxes stayed up all day for
 * 82 requests, 200 hours of box time). Kept apart from index.ts, which imports cloudflare:workers, so the tests can run it.
 */

/** At most this many boxes run at once (wrangler.toml max_instances): whatever the app names its box, it lands on one of these. */
export const POOL = 3;

/** The box a name lands on, the same box for the same name, so the loads of one make keep one warm box. */
export function poolOf(name: string, n = POOL): string {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return `cside-${(h >>> 0) % n}`;
}

/**
 * The box to use for a name: its own while that has seconds left today, else the next of the pool that has. On 12-21 one
 * box had run 3,824 of its 3,600 s, and everyone whose name fell on it was refused until midnight while the others had
 * room. With none left, its own, which says so. The day's most is the same: BOX_DAY_S a box, POOL boxes.
 */
export async function boxFor(name: string, spent: (box: string) => Promise<boolean>, n = POOL): Promise<string> {
  const own = poolOf(name, n), first = Number(own.slice('cside-'.length));
  for (let i = 0; i < n; i++) {
    const box = `cside-${(first + i) % n}`;
    if (!(await spent(box))) return box;
  }
  return own;
}

/** The longest one request may hold a box: the app's longest wait (a look on a cold box, 40 s of the app's 150 s budget
 * per round, covers 90 s) and room for a cold start of up to a minute. */
export const LOAD_MS = 130_000;

/**
 * One box's requests. A request that throws kills the box (`kill`), unless another request is still running on it: then
 * the box is left to its sleep, which kills it too (index.ts). A request the app gave up (its signal aborted) leaves the
 * box to its sleep: the box is not at fault, and killing it made the app's next request wait out a cold start. A request that outlives `ms`
 * kills the box whatever else runs on it: a hung load keeps the box awake, and its sleep may never come (owner 12-15,
 * "C side 안전망"); the other request fails, and its caller makes do without the box.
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
 * The last nets (owner 12-16, "C-Side 훨씬 더 안전하고 안정적으로"): nothing above may rely on the container library's own
 * alarm. A watchdog (index.ts scheduled) looks at every box of the pool and kills one that has run too long or sits idle,
 * and each box keeps the seconds it really ran today, the unit the bill counts, and will not start past its share.
 */
/** No box runs longer than this in one go, whatever it is doing; a make's loads start a fresh one. */
export const MAX_LIFE_MS = 15 * 60_000;
/** A running box with no load for this long is killed by the watchdog (its own sleep should have taken it at 10 s). */
export const IDLE_KILL_MS = 2 * 60_000;
/** The seconds one box may run in a UTC day; the pool's three run at most 24 hours (owner 12-24; 3,600 before). */
export const BOX_DAY_S = 28_800;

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
