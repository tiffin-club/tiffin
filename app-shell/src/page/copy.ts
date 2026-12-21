/*
 * Share from Mine is one action (owner 12-18, VC Lounge S5): it sends a copy of the page to the Lounge, and the link
 * that goes out (KakaoTalk, iMessage) opens that copy, with no key. The copy's id is known before the tap (it is derived
 * from the page's), so the share sheet opens on the tap itself, as iOS asks, and the copy is made beside it.
 * The copy is the owner's page in the Lounge (origin 'share'): not listed in Mine, refreshed from the page on each share,
 * and gone when the page is deleted. Its files are the page's own, copied (its front, og:image, comes with them).
 */
export const SHARED = 'share';

const hex36 = (b: ArrayBuffer): string => Array.from(new Uint8Array(b).slice(0, 20), (x) => (x % 36).toString(36)).join('');
/** The id of a page's Lounge copy: the same for the same page, always. */
export async function copyIdOf(id: string): Promise<string> {
  return 'pg_' + hex36(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lounge-copy:' + id)));
}

interface CopyEnv { DB: D1Database; R2: R2Bucket; PLACE?: string }
type Row = { id: string; track_id: string; title: string; subtitle: string | null; cover: string | null; color: string; feat: string | null; datasets: string | null; remixed_from: string | null };

/** Sends (or brings up to date) the owner's page's copy to the Lounge. 404 for a page that is not theirs here, or is a copy. */
export async function shareCopy(env: CopyEnv, personId: string, id: string, now = Date.now()): Promise<[{ id: string } | { error: string }, number]> {
  const r = await env.DB.prepare("SELECT id, track_id, title, subtitle, cover, color, feat, datasets, remixed_from FROM pages WHERE id = ? AND made_by = ? AND place = ? AND disabled_at IS NULL AND deleted_at IS NULL AND origin != ?")
    .bind(id, personId, env.PLACE ?? '', SHARED).first<Row>();
  if (!r) return [{ error: 'NOT_FOUND' }, 404];
  const to = await copyIdOf(id);
  for (let cursor: string | undefined, more = true; more;) {
    const l = await env.R2.list({ prefix: `pages/${id}/`, ...(cursor ? { cursor } : {}) });
    for (const o of l.objects) {
      const got = await env.R2.get(o.key);
      if (got) await env.R2.put(`pages/${to}/${o.key.slice(`pages/${id}/`.length)}`, await got.arrayBuffer(), { httpMetadata: got.httpMetadata });
    }
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  await env.DB.prepare(`INSERT INTO pages (id, track_id, made_by, title, subtitle, cover, color, made_at, updated_at, lounge_at, origin, take_of, place, feat, datasets, remixed_from) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET title = excluded.title, subtitle = excluded.subtitle, cover = excluded.cover, color = excluded.color, feat = excluded.feat, datasets = excluded.datasets, remixed_from = excluded.remixed_from, updated_at = excluded.updated_at, hidden_at = NULL, lounge_at = COALESCE(pages.lounge_at, excluded.lounge_at)`)
    .bind(to, r.track_id, personId, r.title, r.subtitle, r.cover, r.color, now, now, now, SHARED, env.PLACE ?? '', r.feat, r.datasets, r.remixed_from).run();
  return [{ id: to }, 200];
}
