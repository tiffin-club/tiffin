/*
 * Short-lived answers kept in D1 (the held table): the sign-in under way, the account waiting on the birth date and
 * the agreement, and the birth date's verdict for a device. Each has its own lifetime; an expired row reads as absent
 * and is swept the next time something is held.
 */
export async function hold(db: D1Database, key: string, value: unknown, seconds: number, now = Date.now()): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM held WHERE expires_at < ?').bind(now),
    db.prepare('INSERT INTO held (key, value, expires_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at').bind(key, JSON.stringify(value), now + seconds * 1000),
  ]);
}

export async function held<T>(db: D1Database, key: string, now = Date.now()): Promise<T | null> {
  const row = await db.prepare('SELECT value FROM held WHERE key = ? AND expires_at >= ?').bind(key, now).first<{ value: string }>();
  return row ? JSON.parse(row.value) as T : null;
}

export async function drop(db: D1Database, key: string): Promise<void> {
  await db.prepare('DELETE FROM held WHERE key = ?').bind(key).run();
}

/** Takes a held answer once: read and dropped together, so it cannot be used twice. */
export async function take<T>(db: D1Database, key: string, now = Date.now()): Promise<T | null> {
  const row = await db.prepare('DELETE FROM held WHERE key = ? AND expires_at >= ? RETURNING value').bind(key, now).first<{ value: string }>();
  return row ? JSON.parse(row.value) as T : null;
}
