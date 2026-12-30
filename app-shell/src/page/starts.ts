/*
 * How long a work holds an iPhone's one thread as it starts, as the phones it played on timed it (web/src/starts.ts): a time and the work, never who
 * or what phone. The app reads it with the Lounge, and starts a work that holds it long only once it is on the screen.
 */
/** Longer than any start a person waits out. */
export const START_MOST = 20_000;
/** The time a phone tells, or null where it is none. */
export const startMs = (v: string | null): number | null => (v !== null && /^\d{1,6}$/.test(v) ? Math.min(START_MOST, Number(v)) : null);

/** Kept with those told before it: each new one moves it a quarter of the way, so no one phone decides it. */
export async function started(db: D1Database, id: string, ms: number): Promise<void> {
  await db.prepare('UPDATE pages SET start_ms = CASE WHEN start_ms IS NULL THEN ?2 ELSE (start_ms * 3 + ?2) / 4 END WHERE id = ?1').bind(id, ms).run();
}

/** What phones have told of a work so far; null where none has. */
export const startTold = async (db: D1Database, id: string): Promise<number | null> => (await db.prepare('SELECT start_ms AS ms FROM pages WHERE id = ?').bind(id).first<{ ms: number | null }>())?.ms ?? null;
