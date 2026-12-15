import { end } from './runs.js';

/*
 * What the runs queue does with a message whose work threw (wrangler.toml: max_retries, dead_letter_queue). Before,
 * the consumer acked every message and a thrown run was lost without a word until its row went STALE. Now a throw is
 * tried again, a bounded number of times, each later than the last, and a message that throws every time goes to the
 * dead-letter queue with its run closed as failed, so nothing is lost silently and nothing loops.
 *
 * The waits add up to 30 + 120 + 480 = 630 s, inside the 20 minutes a run may stay open (STALE_MS), so a retried
 * run is still open when it comes back.
 */
export const MAX_RETRIES = 3;
export const FIRST_WAIT_S = 30;

/** The wait before attempt `attempts + 1`: 30 s, then four times longer each time. */
export const backoff = (attempts: number): number => FIRST_WAIT_S * 4 ** Math.max(0, attempts - 1);

export interface Delivery<T> { readonly body: T; readonly attempts?: number; ack(): void; retry(o?: { delaySeconds?: number }): void }

/**
 * Does one message's work and settles it: acked when it went through, retried later when it threw and has tries
 * left, and on its last try `last` is called (to close what it was for) before it is handed to the dead-letter queue.
 */
export async function settle<T>(m: Delivery<T>, what: Record<string, unknown>, work: () => Promise<void>, last: () => Promise<void> = async () => undefined): Promise<'done' | 'retry' | 'dead'> {
  try { await work(); m.ack(); return 'done'; } catch (e) {
    const attempts = m.attempts ?? 1, message = e instanceof Error ? e.message.slice(0, 200) : 'unknown';
    if (attempts <= MAX_RETRIES) {
      const wait = backoff(attempts);
      console.error(JSON.stringify({ level: 'warn', event: 'queue.retry', ...what, attempts, wait, message }));
      m.retry({ delaySeconds: wait });
      return 'retry';
    }
    await last().catch(() => undefined);
    console.error(JSON.stringify({ level: 'error', event: 'queue.dead', ...what, attempts, message }));
    // With no tries left, a retry hands the message to the dead-letter queue, where it is kept to be read.
    m.retry();
    return 'dead';
  }
}

/** A run that comes back after a throw and had already begun is closed, not made again: its spend is not doubled. */
export async function begun(db: D1Database, runId: string): Promise<boolean> {
  const r = await db.prepare("SELECT (steps != '[]') AS told, EXISTS (SELECT 1 FROM run_cost WHERE run_id = ?) AS spent FROM runs WHERE id = ?").bind(runId, runId).first<{ told: number; spent: number }>();
  return Boolean(r && (r.told || r.spent));
}

export async function closeRetried(db: D1Database, runId: string): Promise<void> { await end(db, runId, { state: 'failed', code: 'RETRIED' }); }
export async function closeDead(db: D1Database, runId: string): Promise<void> { await end(db, runId, { state: 'failed', code: 'RETRIES' }); }
