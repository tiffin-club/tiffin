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

/** The longest one request may hold a box: the app's longest wait (covers, 90 s) and a little more. */
export const LOAD_MS = 100_000;

/**
 * One box's requests. A request that throws or is given up by the app kills the box (`kill`), unless another request
 * is still running on it: then the box is left to its sleep, which kills it too (index.ts). A request that outlives `ms`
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
      if (this.busy === 1 || hung) await this.kill().catch(() => undefined);
      throw e;
    } finally {
      clearTimeout(timer);
      if (onAbort) signal?.removeEventListener('abort', onAbort);
      this.busy--;
    }
  }
}
