/*
 * Views and a page's Details (the upload pivot, D6). A view is the page played for two seconds or more (the app tells
 * it, VIEWED_AFTER), counted once a person a day and never its owner's own. Someone signed out is a visitor cookie.
 * Its owner alone sees views and people; saves, likes, comments, who uploaded it and its files are anyone's to see.
 */
import { withIn } from '../ask/second.js';
import { linkKey, linkOpens, type LinkEnv } from './link.js';
import { metaOf } from './meta.js';
import { shownName } from '../account/shown.js';
import { copyIdOf, idsOf, originalOf } from './copy.js';
import { remixAllowed } from './remix.js';
import type { PageEnv, Row } from './bundle.js';
import { heldStands } from './confirm.js';
import { besideList, foundAt, foundOf, indexFound } from './found.js';
import { stoodOn } from './opensource.js';
import { versionOf } from './versions.js';
import { filesWeight } from './weight.js';
import { worksOn } from './maker.js';
import { placeOf } from './place.js';
import type { Build } from './build.js';
import { shownTerms, type Commerce, type OpenSource, type Provenance } from './terms.js';

/** How long a page plays before the app counts it seen. */
export const VIEWED_AFTER = 2000;
const DAY = 86_400_000;
/** The cookie that makes someone signed out one viewer, a year long. */
export const VISITOR = 'tf_v';

type Page = { id: string; made_by: string; lounge_at: number | null; link_gen: number; subtitle?: string | null; updated_at?: number };

/** One view, as it waits in the views queue: the page played, by whom, how they came, and when. */
export interface ViewMsg { readonly view: string; viewer: string; via: 'link' | 'lounge'; at: number }
export const isView = (m: unknown): m is ViewMsg => typeof m === 'object' && m !== null && typeof (m as ViewMsg).view === 'string';

/**
 * Counts one view: by whom (a person's id, or 'v:' and the visitor's cookie), and whether it came by the link or the Lounge.
 * It waits in the queue, to be written with others (keepViews); where there is no queue, or it takes nothing, it is written here.
 */
export async function view(env: LinkEnv & { DB: D1Database; VIEWS?: Queue<ViewMsg> }, page: Page, viewer: string, key: string | null, now = Date.now()): Promise<void> {
  if (viewer === page.made_by) return;
  const m: ViewMsg = { view: page.id, viewer, via: page.lounge_at !== null && !(key && await linkOpens(env, page, key, now)) ? 'lounge' : 'link', at: now };
  const sent = env.VIEWS ? await env.VIEWS.send(m).then(() => true, () => false) : false;
  if (!sent) await keepViews(env.DB, [m]);
}

/**
 * Writes views together. A view that comes twice is one, by the table's own key: a person, a page and a day. One whose page or
 * person was deleted while it waited is not written.
 */
export async function keepViews(db: D1Database, views: readonly ViewMsg[]): Promise<void> {
  // Kept on the original, whichever of the two was played (copy.ts).
  const original = new Map(await Promise.all([...new Set(views.map((v) => v.view))].map(async (id) => [id, await originalOf(db, id)] as const)));
  await db.batch(views.map((v) => db.prepare(`INSERT INTO page_views (page_id, viewer, day, via, at) SELECT ?1, ?2, ?3, ?4, ?5
    WHERE EXISTS (SELECT 1 FROM pages WHERE id = ?1) AND (?2 LIKE 'v:%' OR EXISTS (SELECT 1 FROM people WHERE id = ?2)) ON CONFLICT DO NOTHING`).bind(original.get(v.view)!, v.viewer, Math.floor(v.at / DAY), v.via, v.at)));
}

/** Its maker opened it, in full: once a day, and never one of its views. Kept on the original, as they are; `home`, from the app on a Home Screen. */
export async function opened(db: D1Database, page: string, home: boolean, now = Date.now()): Promise<void> {
  await db.prepare(`INSERT INTO own_opens (page_id, day, home, at) SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM pages WHERE id = ?1)
    ON CONFLICT (page_id, day) DO UPDATE SET home = MAX(home, excluded.home), at = excluded.at`).bind(await originalOf(db, page), Math.floor(now / DAY), home ? 1 : 0, now).run();
}

export interface Details {
  /** Its one line, as its maker gave it. */
  subtitle?: string;
  saved: number; likes: number; comments: number;
  files: { n: number; bytes: number };
  /** Who uploaded it: the app or agent that sent it, and the models it said it used (src/page/meta.ts). */
  by: { source: string; models: string[]; thinking?: (string | null)[]; /** The one that made the version it plays, where that is known. */ now?: { model: string; thinking?: string } } | null;
  /** Its owner's alone. */
  views?: number; people?: number; byLink?: number; byLounge?: number;
  link?: { on: boolean; key: string | null };
  /** The page it was remixed from (src/page/remix.ts), while that page is up and plays for the asker (or its Lounge copy is up); `open` where the asker may go to it. */
  remixedFrom?: { id: string; title: string; open?: true };
  /** Other works put together in it (src/ask/second.ts). */
  with?: { id: string; title: string; open: true }[];
  /** Who first put the work up, and when (origin.ts): the original's, under a copy too. */
  first?: { name: string; at: number };
  /** The asker may remix it: said to everyone but its owner. */
  remix?: true;
  /** Its owner's: whether others may remix it. */
  allowRemix?: boolean;
  /** On a Lounge copy, for its owner: the original the numbers and words are kept on (src/page/copy.ts). */
  original?: { id: string; title: string };
  /** What it sells, and whose work and money is in it, as its upload said (terms.ts). Never the brief it was made to. */
  commerce?: Commerce; provenance?: Provenance;
  /** The repository it is built from (repo.ts), as its maker said it. A spin-off names only its own. */
  repo?: string;
  /** The open source it stands on (terms.ts), as its maker said it: none where nobody said. */
  openSource?: OpenSource[];
  /** What it took to make (build.ts), as its maker said it of the work as it stands. */
  build?: Build;
  /** What its code loads that the list does not name, as tiffin read it there (found.ts). */
  found?: OpenSource[];
  /** How many works of the Lounge stand on each of those, and then of these, in their order (maker.ts worksOn). */
  worksOn?: number[];
}

/** A page's Details, as the asker may see them. */
export async function detailsOf(env: LinkEnv & { DB: D1Database; R2: R2Bucket; PLACE?: string }, page: Page, asker: string | null, /** A twin's Lounge start (bundle.ts loungeSince). */ since = 0, /** Its maker's own look at an earlier version: what that one stood on. */ version = 0): Promise<Details> {
  const db = env.DB, ids = await idsOf(db, page.id), own = asker === page.made_by;
  const n = async (sql: string): Promise<number> => (await db.prepare(sql).bind(...ids).first<{ n: number }>())?.n ?? 0;
  // Nothing here waits for anything else here, so all of it is asked at once.
  const [saved, likes, comments, meta, from, others, original, files, terms, open, first, v, key, now, v0, held] = await Promise.all([
    n("SELECT COUNT(*) AS n FROM kept_pages k JOIN pages p ON p.id = k.page_id WHERE k.page_id IN (?, ?) AND (p.lounge_at IS NOT NULL OR (k.gen = p.link_gen AND p.link_gen > 0))"),
    n("SELECT COUNT(*) AS n FROM marks WHERE page_id IN (?, ?) AND kind = 'like'"),
    n('SELECT COUNT(*) AS n FROM comments WHERE page_id IN (?, ?)'),
    // A Lounge copy says what its original was made with.
    metaOf(db, page.made_by, ids[0]),
    sourceFor(db, page.id, asker),
    withIn(db, ids[0], asker),
    own && ids[0] !== page.id ? db.prepare('SELECT id, title FROM pages WHERE id = ? AND deleted_at IS NULL').bind(ids[0]).first<{ id: string; title: string }>() : null,
    filesWeight(env.R2, page.id),
    shownTerms(db, page.id),
    remixAllowed(db, page.id),
    db.prepare(`SELECT ${shownName('a')} AS name, p.made_at AS at FROM pages p JOIN people a ON a.id = p.made_by WHERE p.id = ?`).bind(ids[0]).first<{ name: string | null; at: number }>(),
    own ? db.prepare("SELECT COUNT(*) AS views, COUNT(DISTINCT viewer) AS people, SUM(via = 'link') AS byLink, SUM(via = 'lounge') AS byLounge FROM (SELECT viewer, MIN(via) AS via FROM page_views WHERE page_id IN (?, ?) GROUP BY viewer, day)").bind(...ids).first<{ views: number; people: number; byLink: number | null; byLounge: number | null }>() : null,
    own ? linkKey(env, page.id, page.link_gen) : null,
    // A Lounge copy plays the version of its original that has its html.
    db.prepare('SELECT v.model, v.thinking FROM page_versions v WHERE v.page_id = ?1 AND v.model IS NOT NULL AND v.html_sha = (SELECT html_sha FROM page_versions WHERE page_id = ?2 ORDER BY version DESC LIMIT 1) ORDER BY v.version DESC LIMIT 1').bind(ids[0], page.id).first<{ model: string; thinking: string | null }>(),
    // Its maker is told of what they look at: an earlier version, or the change that waits for their word.
    own && version ? versionOf(db, page.id, version) : null,
    own && !version ? heldStands(env as PageEnv & typeof env, page as unknown as Row).catch(() => null) : null,
  ]);
  const out: Details = { ...(page.subtitle ? { subtitle: page.subtitle } : {}), saved, likes, comments, files, by: meta ? { source: meta.source, models: meta.reported ? meta.models : [], ...(meta.reported && meta.thinking.some((t) => t !== null) ? { thinking: meta.thinking } : {}), ...(meta.reported && now ? { now: { model: now.model, ...(now.thinking ? { thinking: now.thinking } : {}) } } : {}) } : null, ...(from ? { remixedFrom: from } : {}), ...(others.length ? { with: others } : {}), ...(original ? { original } : {}), ...terms };
  // Its own code is read too: a list is as whole as whoever wrote it. That it could not be read keeps nobody from the rest.
  const list = v0 ? await stoodOn(db, page.id, version) ?? [] : held?.list;
  if (list?.length) out.openSource = list; else if (list) delete out.openSource;
  // It is said of the work as it stands, and of no version before.
  if (v0) delete out.build;
  const beside = besideList(held ? held.found : await (v0 ? foundAt(env, page as unknown as Parameters<typeof foundAt>[1], v0) : foundOf(env.R2, page.id, page.updated_at ?? 0)).catch(() => []), out.openSource ?? []);
  if (beside.length) { out.found = beside; if (!v0 && !held) await indexFound(db, ids[0], beside).catch(() => undefined); }
  const all = [...(out.openSource ?? []), ...(out.found ?? [])]; if (all.length) out.worksOn = await worksOn(db, all.map((o) => o.url), placeOf(env), since);
  if (first?.name) out.first = { name: first.name, at: first.at };
  if (!own) return { ...out, ...(open && asker ? { remix: true as const } : {}) };
  return { ...out, allowRemix: open, views: v?.views ?? 0, people: v?.people ?? 0, byLink: v?.byLink ?? 0, byLounge: v?.byLounge ?? 0, link: { on: page.link_gen > 0, key } };
}

/**
 * Where a remix came from, as the asker may know it. It is named only to someone that page plays for (attack test 12-24: a
 * remix in the Lounge named its link-only source, id and title, to everyone, after Stop link too): anyone while it is in
 * the Lounge, its maker (both may go to it); and, by name alone as before, anyone while its Lounge copy is up, and someone
 * who came to it by the link that is live still: they saved it, or this remix is what came of what they said to it (asks.ts).
 */
export async function sourceFor(db: D1Database, page: string, asker: string | null): Promise<Details['remixedFrom'] | null> {
  const src = await db.prepare('SELECT s.id, s.title, s.made_by, s.lounge_at, s.link_gen FROM pages p JOIN pages s ON s.id = p.remixed_from WHERE p.id = ? AND s.disabled_at IS NULL AND s.deleted_at IS NULL').bind(page).first<{ id: string; title: string; made_by: string; lounge_at: number | null; link_gen: number }>();
  if (!src) return null;
  if (src.lounge_at !== null || src.made_by === asker) return { id: src.id, title: src.title, open: true };
  const named = (await Promise.all([
    db.prepare('SELECT 1 FROM pages WHERE id = ? AND lounge_at IS NOT NULL AND disabled_at IS NULL AND deleted_at IS NULL').bind(await copyIdOf(src.id)).first(),
    asker !== null && src.link_gen > 0 ? db.prepare('SELECT 1 FROM kept_pages WHERE person_id = ?1 AND page_id = ?2 AND gen = ?3 UNION ALL SELECT 1 FROM asks WHERE person_id = ?1 AND page_id = ?2 AND gen = ?3 AND made_id = ?4 LIMIT 1').bind(asker, src.id, src.link_gen, page).first() : null,
  ])).some(Boolean);
  return named ? { id: src.id, title: src.title } : null;
}
