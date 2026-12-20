/*
 * The issue's log read after a cursor (spec §3-4-4), the same for the app, a script with an ingest token and an agent's
 * connector. With wait, it holds the answer up to 25 s for something new, reading D1 every 2 s.
 */
export type Ev = { n: number; op: string; actor: string; at: number; payload: unknown };
export async function eventsAfter(db: D1Database, person: string, issueId: string, after: number, wait = 0, sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))): Promise<{ events: Ev[]; cursor: string } | null> {
  if (!(await db.prepare('SELECT 1 FROM squirrel_issues WHERE id = ? AND person_id = ?').bind(issueId, person).first())) return null;
  const until = Date.now() + Math.min(25, Math.max(0, wait)) * 1000;
  for (;;) {
    const rows = (await db.prepare('SELECT n, op, actor, payload, at FROM squirrel_events WHERE issue_id = ? AND n > ? ORDER BY n LIMIT 100').bind(issueId, after).all<{ n: number; op: string; actor: string; payload: string; at: number }>()).results;
    if (rows.length || Date.now() >= until) return { events: rows.map((r) => ({ n: r.n, op: r.op, actor: r.actor, at: r.at, payload: JSON.parse(r.payload) as unknown })), cursor: String(rows.at(-1)?.n ?? after) };
    await sleep(2000);
  }
}
