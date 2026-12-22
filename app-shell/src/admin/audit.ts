/*
 * The audit log (security review 12-21, A3): what an operator did on /admin, a refresh token used twice (S2) and an
 * account deleted, each with who, in which role, on what, before and after, and in which place (staging or hermes, one
 * D1). Written only: nothing here or anywhere deletes or changes a row. Never a token, a key or a page's content.
 */
export interface AuditEntry { actor: string; role?: string | null; action: string; target?: string | null; before?: unknown; after?: unknown; place?: string }

const text = (v: unknown): string | null => (v === undefined || v === null ? null : JSON.stringify(v).slice(0, 2000));

/** Writes one entry. A failure to write is said in the log and never stops what was done. */
export async function audit(db: D1Database, e: AuditEntry, now = Date.now()): Promise<void> {
  await db.prepare('INSERT INTO audit_log (at, actor, role, action, target, before, after, place) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(now, e.actor.slice(0, 200), e.role ?? null, e.action.slice(0, 80), e.target?.slice(0, 200) ?? null, text(e.before), text(e.after), e.place ?? '').run()
    .catch((err: unknown) => console.log(JSON.stringify({ level: 'error', event: 'audit.failed', action: e.action, message: err instanceof Error ? err.message : String(err) })));
}
