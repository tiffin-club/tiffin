/*
 * One tick's job at a time (the keeper's tick, src/worker.ts scheduled). A tick runs its jobs and does not wait for
 * them to end; a job still going when the next tick comes (a slow C-Side cover, a keeping that waits on the model) was
 * started again beside itself. Each job now takes a lease on the held table first: a second tick that finds the lease
 * taken skips the job and says so, and the lease is given back when the job ends, or lapses on its own if the worker
 * died with it.
 */
export const LEASE_MS = 15 * 60_000;

/** Runs `work` only if no other tick holds `job`; returns null when it was skipped. */
export async function once<T>(db: D1Database, job: string, work: () => Promise<T>, now = Date.now(), ms = LEASE_MS): Promise<T | null> {
  const key = 'tick:' + job, token = crypto.randomUUID();
  let got: { key: string } | null = null;
  try {
    got = await db.prepare('INSERT INTO held (key, value, expires_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at WHERE held.expires_at < ? RETURNING key')
      .bind(key, JSON.stringify(token), now + ms, now).first<{ key: string }>();
  } catch (e) {
    // No lease can be taken: the job waits for the next tick rather than run unguarded.
    console.error(JSON.stringify({ level: 'warn', event: 'tick.lease_down', job, message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
    return null;
  }
  if (!got) { console.log(JSON.stringify({ event: 'tick.skipped', job })); return null; }
  try { return await work(); } finally {
    await db.prepare('DELETE FROM held WHERE key = ? AND value = ?').bind(key, JSON.stringify(token)).run().catch(() => undefined);
  }
}
