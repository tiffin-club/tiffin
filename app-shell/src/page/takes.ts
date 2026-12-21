/*
 * A subject's takes (CONTEXT.md Take, owner 12-17): the feed lists a subject once, by its first page, and its other takes
 * under it, oldest first, so the turn up and down stays one page a subject and a sweep sideways goes through its takes.
 */
type Row = { id: string; take_of?: string | null };
export type Nested<T> = Omit<T, 'take_of'> & { takes?: Omit<T, 'take_of'>[] };

const bare = <T extends Row>({ take_of: _, ...r }: T): Omit<T, 'take_of'> => r;

/** The listed pages, each with the takes of it among `takes` (in their order); a take whose page is not listed is left out. */
export function nest<T extends Row>(list: T[], takes: T[]): Nested<T>[] {
  return list.map((p) => {
    const of = takes.filter((t) => t.take_of === p.id).map(bare);
    return of.length ? { ...bare(p), takes: of } : bare(p);
  });
}

/** Every page that is a take of one listed, as listed takes are, oldest first; none hidden or taken down. */
export async function takesOf(db: D1Database, ids: string[]): Promise<{ id: string; take_of: string; title: string; tiffin: string; color: string; likes: number; cover?: string; uploaded?: true }[]> {
  if (!ids.length) return [];
  const pieces = Array.from({ length: Math.ceil(ids.length / 90) }, (_, i) => ids.slice(i * 90, i * 90 + 90));
  const rows = (await Promise.all(pieces.map(async (part) => (await db.prepare(`SELECT p.id, p.take_of, p.title, t.subject, p.color, p.cover, p.origin FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.take_of IN (${part.map(() => '?').join(',')}) AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL ORDER BY p.made_at, p.rowid`)
    .bind(...part).all<{ id: string; take_of: string; title: string; subject: string; color: string; cover: string | null; origin: string }>()).results))).flat();
  return rows.map((r) => ({ id: r.id, take_of: r.take_of, title: r.title, tiffin: r.subject, color: r.color, likes: 0, ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), ...(r.origin === 'person' ? { uploaded: true as const } : {}) }));
}
