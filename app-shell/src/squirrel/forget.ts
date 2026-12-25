/** What a person dropped in goes with their account (src/account/profile.ts): every file under squirrel/{person}/ and every row. */
export async function forgetSquirrel(env: { DB: D1Database; R2?: R2Bucket }, person: string): Promise<void> {
  if (env.R2) for (let cursor: string | undefined, more = true; more;) {
    const l = await env.R2.list({ prefix: `squirrel/${person}/`, ...(cursor ? { cursor } : {}) });
    if (l.objects.length) await env.R2.delete(l.objects.map((o) => o.key));
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM squirrel_events WHERE person_id = ?').bind(person),
    env.DB.prepare('DELETE FROM squirrel_decisions WHERE issue_id IN (SELECT id FROM squirrel_issues WHERE person_id = ?)').bind(person),
    env.DB.prepare('DELETE FROM squirrel_issues WHERE person_id = ?').bind(person),
    env.DB.prepare('DELETE FROM squirrel_items WHERE person_id = ?').bind(person),
    env.DB.prepare('DELETE FROM ingest_tokens WHERE person_id = ?').bind(person),
  ]);
}
