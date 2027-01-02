import { chainOf, type Chain } from '../play/chain.js';
import { codeOf, codeSent, foundOf, indexFound, type Sent } from './found.js';
import { filesStamp, stampOf, type Files } from './versions.js';

/** What a page weighs as it plays: its html and its files (R2 pages/<id>/). Kept beside the page, for the app to fetch by. */
type Env = { DB: D1Database; R2: R2Bucket };

async function sizesOf(r2: R2Bucket, id: string): Promise<Map<string, number>> {
  const sizes = new Map<string, number>(), all = `pages/${id}/`;
  for (let cursor: string | undefined, more = true; more;) {
    const l = await r2.list({ prefix: all, ...(cursor ? { cursor } : {}) });
    for (const o of l.objects) { const path = o.key.slice(all.length); if (path === 'index.html' || path.startsWith('assets/')) sizes.set(path, o.size ?? 0); }
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  return sizes;
}
const weightOf = (sizes: Map<string, number>): { n: number; bytes: number } => ({ n: sizes.size, bytes: [...sizes.values()].reduce((sum, x) => sum + x, 0) });
export const filesWeight = async (r2: R2Bucket, id: string): Promise<{ n: number; bytes: number }> => weightOf(await sizesOf(r2, id));

/** Reads a page's weight anew and keeps it, with what it asks for as it starts (play/chain.ts); where its weight is another, how it starts is to be timed anew too (starts.ts). It is only advice to the app, so one that fails is left to the clock. */
export async function weigh(env: Env, id: string, now = Date.now(), /** A page just put up: all of it as it was sent, so none is read back. */ sent?: Sent & { files: Files }): Promise<void> {
  try {
    const [sizes, code, stamp, p] = sent ? [new Map([['index.html', new TextEncoder().encode(sent.html).length], ...sent.assets.map((a) => ['assets/' + a.name, a.bytes.length] as const)] as [string, number][]), codeSent(sent), await stampOf(sent.files), { updated_at: now, copy_of: null }] : await Promise.all([sizesOf(env.R2, id), codeOf(env.R2, id), filesStamp(env.DB, id),
      env.DB.prepare('SELECT updated_at, copy_of FROM pages WHERE id = ?').bind(id).first<{ updated_at: number; copy_of: string | null }>()]);
    const chain: Chain = { of: stamp, files: chainOf(code.html ?? '', code.scripts, sizes) };
    await Promise.all([env.DB.prepare('UPDATE pages SET start_ms = CASE WHEN bytes = ?1 THEN start_ms END, bytes = ?1, bytes_at = ?2, chain = ?4 WHERE id = ?3').bind(weightOf(sizes).bytes, now, id, JSON.stringify(chain)).run(),
      // What its code loads is read as it changes, so that each project has the works that stand on it (found.ts).
      p && !p.copy_of ? foundOf(env.R2, id, p.updated_at, code).then((found) => indexFound(env.DB, id, found, now)) : null]);
  } catch (e) { console.error(JSON.stringify({ level: 'warn', event: 'page.weigh', page: id, error: String(e) })); }
}

/** The pages never weighed or read so, or changed since: some a tick, the Lounge's first. */
export async function weighDue(env: Env, most = 50, now = Date.now()): Promise<number> {
  const rows = (await env.DB.prepare('SELECT id FROM pages WHERE deleted_at IS NULL AND (bytes_at IS NULL OR chain IS NULL OR bytes_at < updated_at) ORDER BY lounge_at IS NULL, updated_at DESC LIMIT ?').bind(most).all<{ id: string }>()).results;
  for (let i = 0; i < rows.length; i += 10) await Promise.all(rows.slice(i, i + 10).map((r) => weigh(env, r.id, now)));
  return rows.length;
}
