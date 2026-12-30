import { SHARED } from './copy.js';
import { branchesOf, type Branch } from './line.js';

/*
 * What each of a person's agents did, from what tiffin keeps: the latest work it put up or changed for them, what that work
 * came of (another's work, open source) and what others made from it. Nothing is said that no record holds.
 */
export interface AgentRecord {
  /** The app's name, as it connected. */ app: string; /** How many of their works it has put up or changed. */ n: number;
  work: { id: string; title: string; color: string; cover?: string };
  libs: { url: string; name: string }[]; branch?: Branch;
}
interface Row { app: string; id: string; title: string; color: string; cover: string | null }
const LIBS = 4;

export async function agentRecords(db: D1Database, person: string, place: string): Promise<AgentRecord[]> {
  const rows = (await db.prepare(`SELECT substr(v.by, 5) AS app, p.id, p.title, p.color, p.cover FROM page_versions v JOIN pages p ON p.id = v.page_id
    WHERE p.made_by = ?1 AND p.place = ?2 AND p.origin NOT IN ('${SHARED}', 'journal') AND p.deleted_at IS NULL AND p.disabled_at IS NULL AND v.by LIKE 'app:%'
    ORDER BY v.at DESC, v.version DESC LIMIT 500`).bind(person, place).all<Row>()).results;
  const of = new Map<string, { latest: Row; works: Set<string> }>();
  for (const r of rows) { const is = of.get(r.app) ?? { latest: r, works: new Set<string>() }; is.works.add(r.id); of.set(r.app, is); }
  if (!of.size) return [];
  const branches = await branchesOf(db, place, [...of.values()].map((x) => x.latest.id), person);
  return Promise.all([...of].map(async ([app, { latest: w, works }]) => ({
    app, n: works.size,
    work: { id: w.id, title: w.title, color: w.color, ...(w.cover ? { cover: `/play/${w.id}/assets/${w.cover}` } : {}) },
    libs: (await db.prepare('SELECT url, name FROM page_open_sources WHERE page_id = ? AND pos < 100 ORDER BY pos LIMIT ?').bind(w.id, LIBS).all<{ url: string; name: string }>()).results,
    ...(branches.has(w.id) ? { branch: branches.get(w.id)! } : {}),
  })));
}
