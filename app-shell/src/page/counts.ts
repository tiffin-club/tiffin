/** How many people love each of these pages, all but the one asking (the app adds their own), and how many words are under it. Both are the original's: a page is counted with its copy or its original (copy.ts groupsOf). */
export async function countsFor(db: D1Database, groups: ReadonlyMap<string, readonly string[]>, asker: string | null = null): Promise<(id: string) => { likes: number; comments: number }> {
  const ids = [...new Set([...groups.values()].flat())], liked = new Map<string, number>(), said = new Map<string, number>();
  // Asked in pieces: D1 binds at most 100 values to one query.
  await Promise.all(Array.from({ length: Math.ceil(ids.length / 90) }, (_, i) => ids.slice(i * 90, i * 90 + 90)).flatMap((part) => {
    const those = part.map(() => '?').join(',');
    return [
      db.prepare(`SELECT page_id, COUNT(*) AS n FROM marks WHERE kind = 'like' AND person_id != ? AND page_id IN (${those}) GROUP BY page_id`).bind(asker ?? '', ...part).all<{ page_id: string; n: number }>().then((r) => { for (const x of r.results) liked.set(x.page_id, x.n); }),
      db.prepare(`SELECT page_id, COUNT(*) AS n FROM comments WHERE page_id IN (${those}) GROUP BY page_id`).bind(...part).all<{ page_id: string; n: number }>().then((r) => { for (const x of r.results) said.set(x.page_id, x.n); }),
    ];
  }));
  const sum = (of: Map<string, number>, id: string): number => [...new Set(groups.get(id))].reduce((n, x) => n + (of.get(x) ?? 0), 0);
  return (id) => ({ likes: sum(liked, id), comments: sum(said, id) });
}
