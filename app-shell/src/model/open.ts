import type { Part } from '../safety/outside.js';

/*
 * The page the person has open while they talk (audit 12-10, pillar 4). The app says only which page; what is known of it
 * is read here, from the person's own rows and the page's data, never from the app's words about it. A page that is
 * not theirs, or one that is not a made page (the house's), is not described.
 */
const ITEMS = 14, WORDS = 90;
const cut = (v: unknown, n: number): string => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** The page id an ask names as open, if it looks like one of ours. */
export const openId = (body: unknown): string | null => {
  const id = (body as { open?: { page?: unknown } } | null)?.open?.page;
  return typeof id === 'string' && /^pg_[a-z0-9]{12,32}$|^pg_[a-z0-9]{1,32}$/i.test(id) ? id : null;
};

/** The open page as material for the model, or null when there is none to describe. */
export async function openPart(env: { DB: D1Database; R2?: R2Bucket }, personId: string, id: string | null): Promise<Part | null> {
  if (!id) return null;
  const row = await env.DB.prepare('SELECT p.title, p.subtitle, t.subject FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ? AND p.made_by = ? AND t.person_id = ?').bind(id, personId, personId).first<{ title: string; subtitle: string | null; subject: string }>();
  if (!row) return null;
  const lines = [`page: ${cut(row.title, 120)}${row.subtitle ? ` (${cut(row.subtitle, 120)})` : ''}`, `in the tiffin: ${cut(row.subject, 120)}`];
  const o = await env.R2?.get(`pages/${id}/data.json`).catch(() => null);
  const data = o ? await o.text().then((t) => JSON.parse(t) as unknown).catch(() => null) : null;
  const items = (data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items) ? (data as { items: unknown[] }).items : []).slice(0, ITEMS);
  for (const i of items) {
    if (!i || typeof i !== 'object') continue;
    const { title, source, summary } = i as Record<string, unknown>;
    const head = cut(title, WORDS);
    if (head) lines.push(`- ${head}${source ? ` (${cut(source, 40)})` : ''}${summary ? `: ${cut(summary, WORDS)}` : ''}`);
  }
  return { name: 'open', text: lines.join('\n') };
}
