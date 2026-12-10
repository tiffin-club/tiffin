/*
 * A fresh item (owner 12-09, from the research's "the numbers changed and nobody said why"): an item of a page's data
 * that came in since its person last looked. Known by its source, or its title where it has none. The app says what is
 * fresh, person by person, when it serves the page; it is never kept in the data, so an agent that writes it is ignored.
 * A page shows it by place, weight or motion, never with a word like "new".
 */
type Item = Record<string, unknown>;
const itemsOf = (data: unknown): unknown[] | null =>
  data && typeof data === 'object' && !Array.isArray(data) && Array.isArray((data as { items?: unknown }).items) ? (data as { items: unknown[] }).items : null;
const keyOf = (i: unknown): string | null => {
  if (!i || typeof i !== 'object' || Array.isArray(i)) return null;
  const { source, title } = i as Item;
  return typeof source === 'string' && source ? source : typeof title === 'string' && title ? title : null;
};

/** The items of a page's data as the person sees them, by key. */
export function itemKeys(data: unknown): string[] {
  return (itemsOf(data) ?? []).map(keyOf).filter((k): k is string => k !== null);
}

/** The data with the items not among those last seen marked fresh; as it is for someone who never looked (seen null). */
export function freshFor(data: unknown, seen: readonly string[] | null): unknown {
  const items = itemsOf(data);
  if (!items || !seen) return data;
  const was = new Set(seen);
  return { ...(data as Item), items: items.map((i) => { const k = keyOf(i); return k && !was.has(k) ? { ...(i as Item), fresh: true } : i; }) };
}

/** The data as it is kept: no item says it is fresh. */
export function withoutFresh(data: unknown): unknown {
  const items = itemsOf(data);
  if (!items) return data;
  return { ...(data as Item), items: items.map((i) => { if (!i || typeof i !== 'object' || Array.isArray(i) || !('fresh' in i)) return i; const { fresh: _, ...rest } = i as Item; return rest; }) };
}

/** What a person last saw of a page, or null when they never looked. */
export async function seenOf(db: D1Database, pageId: string, personId: string): Promise<string[] | null> {
  const r = await db.prepare('SELECT items FROM page_seen WHERE page_id = ? AND person_id = ?').bind(pageId, personId).first<{ items: string }>();
  return r ? JSON.parse(r.items) as string[] : null;
}

/** Records that a person looked at a page holding these items. */
export async function looked(db: D1Database, pageId: string, personId: string, data: unknown, at = Date.now()): Promise<void> {
  await db.prepare('INSERT INTO page_seen (page_id, person_id, items, at) VALUES (?, ?, ?, ?) ON CONFLICT (page_id, person_id) DO UPDATE SET items = excluded.items, at = excluded.at')
    .bind(pageId, personId, JSON.stringify(itemKeys(data)), at).run();
}
