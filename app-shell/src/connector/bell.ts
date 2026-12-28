/*
 * The line an app of a person's holds while it waits (wait.ts), and the ring that ends the waiting: one bell a person, in a
 * Worker of its own (bell/). Nothing is asked again and again: from one ring to the next neither the database nor the bell runs.
 * Where a place has no bell, whoever waits looks for itself now and then.
 */
export interface Bells { idFromName(name: string): unknown; get(id: never): { fetch(url: string, init: RequestInit): Promise<Response>; ring(): Promise<unknown> } }
export interface BellEnv { BELL?: Bells }
/** `next`: whether it rang within `ms`, or since it was last asked. */
export interface Line { next(ms: number): Promise<boolean>; close(): void }

const LOOK_MS = 3000;
const looks = (nap: (ms: number) => Promise<unknown>): Line => ({ next: async (ms) => { await nap(Math.min(ms, LOOK_MS)); return true; }, close: () => undefined });

export async function hold(env: BellEnv, person: string, nap: (ms: number) => Promise<unknown> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<Line> {
  if (!env.BELL) return looks(nap);
  const ws = await env.BELL.get(env.BELL.idFromName(person) as never).fetch('https://bell/', { headers: { upgrade: 'websocket' } }).then((r) => r.webSocket, () => null);
  if (!ws) return looks(nap);
  let rung = false, cut = false, heard: (() => void) | null = null;
  const go = (): void => { rung = true; heard?.(); };
  // Dropped, it rings: whoever holds it looks at once, and for itself from then on.
  const drop = (): void => { cut = true; go(); };
  ws.addEventListener('message', go); ws.addEventListener('close', drop); ws.addEventListener('error', drop); ws.accept();
  return {
    async next(ms) {
      if (cut) return looks(nap).next(ms);
      if (!rung) { let t: ReturnType<typeof setTimeout> | undefined; await Promise.race([new Promise<void>((r) => { heard = r; }), new Promise<void>((r) => { t = setTimeout(r, ms); })]); clearTimeout(t); heard = null; }
      const r = rung; rung = false; return r;
    },
    close() { try { ws.close(); } catch { /* Closed already. */ } },
  };
}

/** Whoever waits for this person looks now: something was said, or an app was switched off. */
export async function ring(env: BellEnv, person: string): Promise<void> {
  try { if (env.BELL) await env.BELL.get(env.BELL.idFromName(person) as never).ring(); } catch { console.error(JSON.stringify({ level: 'warn', event: 'bell.ring' })); }
}
