import { originalOf, SHARED } from './copy.js';
import { branchesOf, type Branch } from './line.js';

/*
 * What each of a person's agents did, from what tiffin keeps: the latest work it put up or changed for them, what that work
 * came of (another's work, open source) and what others made from it. Nothing is said that no record holds.
 */
export interface AgentRecord {
  /** The app's name, as it connected. */ app: string; /** How many of their works it has put up or changed: `work`, the latest, and `rest`. */ n: number; rest: { id: string; title: string; color: string; cover?: string }[];
  work: { id: string; title: string; color: string; cover?: string };
  /** What others made from it, to be brought into it: an ask with that work put to it (src/ask/asks.ts), `asked` while one is open. */
  theirs: { id: string; title: string; maker: string; color: string; cover?: string; asked?: true; /** Their AI has sent the new version. */ brought?: true }[];
  libs: { url: string; name: string }[]; branch?: Branch;
}
interface Row { app: string; id: string; title: string; color: string; cover: string | null }
const LIBS = 4;
const shown = (w: Row) => ({ id: w.id, title: w.title, color: w.color, ...(w.cover ? { cover: `/play/${w.id}/assets/${w.cover}` } : {}) });

export async function agentRecords(db: D1Database, person: string, place: string): Promise<AgentRecord[]> {
  const rows = (await db.prepare(`SELECT substr(v.by, 5) AS app, p.id, p.title, p.color, p.cover FROM page_versions v JOIN pages p ON p.id = v.page_id
    WHERE p.made_by = ?1 AND p.place = ?2 AND p.origin NOT IN ('${SHARED}', 'journal') AND p.deleted_at IS NULL AND p.disabled_at IS NULL AND v.by LIKE 'app:%'
    AND v.version = (SELECT MAX(x.version) FROM page_versions x WHERE x.page_id = v.page_id AND x.by = v.by)
    ORDER BY v.at DESC, v.version DESC`).bind(person, place).all<Row>()).results;
  const of = new Map<string, { latest: Row; works: Map<string, Row> }>();
  for (const r of rows) { const is = of.get(r.app) ?? { latest: r, works: new Map<string, Row>() }; is.works.set(r.id, r); of.set(r.app, is); }
  if (!of.size) return [];
  const branches = await branchesOf(db, place, [...of.values()].map((x) => x.latest.id), person);
  const open = new Set(await Promise.all((await db.prepare("SELECT with_id AS id FROM asks WHERE person_id = ? AND state IN ('waiting', 'taken') AND with_id IS NOT NULL").bind(person).all<{ id: string }>()).results.map((r) => originalOf(db, r.id))));
  const done = new Set(await Promise.all((await db.prepare("SELECT with_id AS id FROM asks WHERE person_id = ? AND state = 'done' AND with_id IS NOT NULL").bind(person).all<{ id: string }>()).results.map((r) => originalOf(db, r.id))));
  const theirs = async (b: Branch | undefined): Promise<AgentRecord['theirs']> => (await Promise.all((b?.kids ?? []).map(async (k) => {
    const id = await originalOf(db, k.id), by = await db.prepare('SELECT made_by FROM pages WHERE id = ?').bind(id).first<{ made_by: string }>();
    return by && by.made_by !== person ? [{ id: k.id, title: k.title, maker: k.maker, color: k.color, ...(k.cover ? { cover: k.cover } : {}), ...(open.has(id) ? { asked: true as const } : done.has(id) ? { brought: true as const } : {}) }] : [];
  }))).flat();
  return Promise.all([...of].map(async ([app, { latest: w, works }]) => ({
    app, n: works.size, rest: [...works.values()].filter((r) => r.id !== w.id).map(shown),
    work: shown(w),
    libs: (await db.prepare('SELECT url, name FROM page_open_sources WHERE page_id = ? AND pos < 100 ORDER BY pos LIMIT ?').bind(w.id, LIBS).all<{ url: string; name: string }>()).results,
    ...(branches.has(w.id) ? { branch: branches.get(w.id)! } : {}),
    theirs: await theirs(branches.get(w.id)),
  })));
}
