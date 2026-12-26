import { QUIET_MS } from '../ask/asks.js';
import { connected } from './oauth.js';

/*
 * What is known of each AI a person has connected, for the places that show them side by side. Only what was seen to happen is
 * told: it called (`at`), what they say reaches it as they say it (`hears`), it took an ask and has been heard from since
 * (`doing`), it put this up (`did`), it said it runs on this (`runs`). An app that is open and has said nothing to tiffin is not known to be, and is not said to be.
 */
export interface Doing { ask: string; /** The work it was said to, and as it was seen: in the Lounge, its copy there. */ page: string; as: string; title: string; words: string; since: number }
export interface Did { page: string; title: string; /** What it says changed. */ said: string | null; at: number }
interface Ran { app: string; model: string; thinking: string | null; at: number }
export type Mate = Awaited<ReturnType<typeof connected>>[number] & { /** The last taken first. */ doing?: Doing[]; /** The last it put up, of what is still there. */ did?: Did; /** The model it said it was, the last time it said one, and its thinking level: what it runs on now is its own settings', and tiffin is not told. */ runs?: { model: string; thinking?: string; at: number } };

export async function team(db: D1Database, person: string, place: string, now = Date.now()): Promise<Mate[]> {
  const [apps, doing, did, taken, put] = await Promise.all([
    connected(db, person),
    db.prepare("SELECT k.app, k.id AS ask, k.page_id AS page, k.seen_id AS 'as', p.title, k.words, k.taken_at AS since FROM asks k JOIN pages p ON p.id = k.page_id WHERE k.person_id = ? AND k.state = 'taken' AND k.heard_at > ? AND p.place = ? AND p.deleted_at IS NULL ORDER BY k.taken_at DESC").bind(person, now - QUIET_MS, place).all<Doing & { app: string }>(),
    // With MAX, the row's other columns are of the row it was found in (SQLite).
    db.prepare("SELECT v.by, v.page_id AS page, p.title, v.message AS said, MAX(v.at) AS at FROM pages p JOIN page_versions v ON v.page_id = p.id WHERE p.made_by = ? AND p.place = ? AND p.deleted_at IS NULL AND v.by LIKE 'app:%' GROUP BY v.by").bind(person, place).all<Did & { by: string }>(),
    db.prepare('SELECT app, model, thinking, MAX(heard_at) AS at FROM asks WHERE person_id = ? AND app IS NOT NULL AND model IS NOT NULL GROUP BY app').bind(person).all<Ran>(),
    // The first of a page's models is the one that made it, and the app that put it up said it (src/page/meta.ts).
    db.prepare("SELECT m.source AS app, json_extract(m.models, '$[0]') AS model, json_extract(m.thinking, '$[0]') AS thinking, MAX(m.at) AS at FROM page_meta m JOIN pages p ON p.id = m.page_id WHERE p.made_by = ? AND p.place = ? AND m.reported = 1 AND json_array_length(m.models) > 0 GROUP BY m.source").bind(person, place).all<Ran>(),
  ]);
  return apps.map((a) => {
    const at = doing.results.filter((d) => a.live && d.app === a.name).map(({ app: _, ...d }) => d), last = did.results.find((d) => d.by === 'app:' + a.name);
    const ran = [...taken.results, ...put.results].filter((r) => r.app === a.name).sort((x, y) => y.at - x.at)[0];
    return { ...a, ...(at.length ? { doing: at } : {}), ...(last ? { did: { page: last.page, title: last.title, said: last.said, at: last.at } } : {}), ...(ran ? { runs: { model: ran.model, ...(ran.thinking ? { thinking: ran.thinking } : {}), at: ran.at } } : {}) };
  });
}
