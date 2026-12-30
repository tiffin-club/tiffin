import { foundOf, indexFound } from './found.js';

/** What a page weighs as it plays: its html and its files (R2 pages/<id>/). Kept beside the page, for the app to fetch by. */
type Env = { DB: D1Database; R2: R2Bucket };

export async function filesWeight(r2: R2Bucket, id: string): Promise<{ n: number; bytes: number }> {
  let n = 0, bytes = 0;
  for (let cursor: string | undefined, more = true; more;) {
    const l = await r2.list({ prefix: `pages/${id}/`, ...(cursor ? { cursor } : {}) });
    for (const o of l.objects) if (o.key === `pages/${id}/index.html` || o.key.startsWith(`pages/${id}/assets/`)) { n++; bytes += o.size ?? 0; }
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  return { n, bytes };
}

/** Reads a page's weight anew and keeps it; where that is another, how it starts is to be timed anew too (starts.ts). It is only advice to the app, so one that fails is left to the clock. */
export async function weigh(env: Env, id: string, now = Date.now()): Promise<void> {
  try {
    await env.DB.prepare('UPDATE pages SET start_ms = CASE WHEN bytes = ?1 THEN start_ms END, bytes = ?1, bytes_at = ?2 WHERE id = ?3').bind((await filesWeight(env.R2, id)).bytes, now, id).run();
    // What its code loads is read as it changes, so that each project has the works that stand on it (found.ts).
    const p = await env.DB.prepare('SELECT updated_at, copy_of FROM pages WHERE id = ?').bind(id).first<{ updated_at: number; copy_of: string | null }>();
    if (p && !p.copy_of) await indexFound(env.DB, id, await foundOf(env.R2, id, p.updated_at), now);
  } catch (e) { console.error(JSON.stringify({ level: 'warn', event: 'page.weigh', page: id, error: String(e) })); }
}

/** The pages never weighed, or changed since: some a tick, the Lounge's first. */
export async function weighDue(env: Env, most = 50, now = Date.now()): Promise<number> {
  const rows = (await env.DB.prepare('SELECT id FROM pages WHERE deleted_at IS NULL AND (bytes_at IS NULL OR bytes_at < updated_at) ORDER BY lounge_at IS NULL, updated_at DESC LIMIT ?').bind(most).all<{ id: string }>()).results;
  for (let i = 0; i < rows.length; i += 10) await Promise.all(rows.slice(i, i + 10).map((r) => weigh(env, r.id, now)));
  return rows.length;
}
