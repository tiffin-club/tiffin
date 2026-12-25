/*
 * Views and a page's Details (the upload pivot, D6). A view is the page played for two seconds or more (the app tells
 * it, VIEWED_AFTER), counted once a person a day and never its owner's own. Someone signed out is a visitor cookie.
 * Its owner alone sees views and people; saves, likes, comments, who uploaded it and its files are anyone's to see.
 */
import { linkKey, linkOpens, type LinkEnv } from './link.js';
import { metaOf } from './meta.js';
import { shownName } from '../account/shown.js';
import { copyIdOf, idsOf, originalOf } from './copy.js';
import { remixAllowed } from './remix.js';
import { shownTerms, type Commerce, type Provenance } from './terms.js';

/** How long a page plays before the app counts it seen. */
export const VIEWED_AFTER = 2000;
const DAY = 86_400_000;
/** The cookie that makes someone signed out one viewer, a year long. */
export const VISITOR = 'tf_v';

type Page = { id: string; made_by: string; lounge_at: number | null; link_gen: number; subtitle?: string | null };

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

export interface Details {
  /** Its one line, as its maker gave it. */
  subtitle?: string;
  saved: number; likes: number; comments: number;
  files: { n: number; bytes: number };
  /** Who uploaded it: the app or agent that sent it, and the models it said it used (src/page/meta.ts). */
  by: { source: string; models: string[]; thinking?: (string | null)[] } | null;
  /** Its owner's alone. */
  views?: number; people?: number; byLink?: number; byLounge?: number;
  link?: { on: boolean; key: string | null };
  /** The page it was remixed from (src/page/remix.ts), while that page is up and plays for the asker (or its Lounge copy is up); `open` where the asker may go to it. */
  remixedFrom?: { id: string; title: string; open?: true };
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
}

/** A page's Details, as the asker may see them. */
export async function detailsOf(env: LinkEnv & { DB: D1Database; R2: R2Bucket }, page: Page, asker: string | null): Promise<Details> {
  const ids = await idsOf(env.DB, page.id);
  const n = async (sql: string): Promise<number> => (await env.DB.prepare(sql).bind(...ids).first<{ n: number }>())?.n ?? 0;
  const [saved, likes, comments, meta] = await Promise.all([
    n("SELECT COUNT(*) AS n FROM kept_pages k JOIN pages p ON p.id = k.page_id WHERE k.page_id IN (?, ?) AND (p.lounge_at IS NOT NULL OR (k.gen = p.link_gen AND p.link_gen > 0))"),
    n("SELECT COUNT(*) AS n FROM marks WHERE page_id IN (?, ?) AND kind = 'like'"),
    n('SELECT COUNT(*) AS n FROM comments WHERE page_id IN (?, ?)'),
    // A Lounge copy says what its original was made with.
    metaOf(env.DB, page.made_by, ids[0]),
  ]);
  const src = await env.DB.prepare('SELECT s.id, s.title, s.made_by, s.lounge_at, s.link_gen FROM pages p JOIN pages s ON s.id = p.remixed_from WHERE p.id = ? AND s.disabled_at IS NULL AND s.deleted_at IS NULL').bind(page.id).first<{ id: string; title: string; made_by: string; lounge_at: number | null; link_gen: number }>();
  // Where it came from is named only to someone that page plays for (attack test 12-24: a remix in the Lounge named its
  // link-only source, id and title, to everyone, after Stop link too): anyone while it is in the Lounge, its maker (both may
  // go to it); and, by name alone as before, anyone while its Lounge copy is up, and someone who saved it by its live link.
  const goes = !!src && (src.lounge_at !== null || src.made_by === asker);
  const named = goes || (!!src && (
    !!(await env.DB.prepare('SELECT 1 FROM pages WHERE id = ? AND lounge_at IS NOT NULL AND disabled_at IS NULL AND deleted_at IS NULL').bind(await copyIdOf(src.id)).first())
    || (asker !== null && src.link_gen > 0 && !!(await env.DB.prepare('SELECT 1 FROM kept_pages WHERE person_id = ? AND page_id = ? AND gen = ?').bind(asker, src.id, src.link_gen).first()))));
  const from = src && named ? { id: src.id, title: src.title, ...(goes ? { open: true as const } : {}) } : null;
  const original = asker === page.made_by && ids[0] !== page.id ? await env.DB.prepare('SELECT id, title FROM pages WHERE id = ? AND deleted_at IS NULL').bind(ids[0]).first<{ id: string; title: string }>() : null;
  let count = 0, bytes = 0;
  for (let cursor: string | undefined, more = true; more;) {
    const l = await env.R2.list({ prefix: `pages/${page.id}/`, ...(cursor ? { cursor } : {}) });
    for (const o of l.objects) if (o.key === `pages/${page.id}/index.html` || o.key.startsWith(`pages/${page.id}/assets/`)) { count++; bytes += o.size ?? 0; }
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  const out: Details = { ...(page.subtitle ? { subtitle: page.subtitle } : {}), saved, likes, comments, files: { n: count, bytes }, by: meta ? { source: meta.source, models: meta.reported ? meta.models : [], ...(meta.reported && meta.thinking.some((t) => t !== null) ? { thinking: meta.thinking } : {}) } : null, ...(from ? { remixedFrom: from } : {}), ...(original ? { original } : {}), ...(await shownTerms(env.DB, page.id)) };
  const open = await remixAllowed(env.DB, page.id);
  const first = await env.DB.prepare(`SELECT ${shownName('a')} AS name, p.made_at AS at FROM pages p JOIN people a ON a.id = p.made_by WHERE p.id = ?`).bind(ids[0]).first<{ name: string | null; at: number }>();
  if (first?.name) out.first = { name: first.name, at: first.at };
  if (asker !== page.made_by) return { ...out, ...(open && asker ? { remix: true as const } : {}) };
  const v = await env.DB.prepare("SELECT COUNT(*) AS views, COUNT(DISTINCT viewer) AS people, SUM(via = 'link') AS byLink, SUM(via = 'lounge') AS byLounge FROM (SELECT viewer, MIN(via) AS via FROM page_views WHERE page_id IN (?, ?) GROUP BY viewer, day)").bind(...ids).first<{ views: number; people: number; byLink: number | null; byLounge: number | null }>();
  return { ...out, allowRemix: open, views: v?.views ?? 0, people: v?.people ?? 0, byLink: v?.byLink ?? 0, byLounge: v?.byLounge ?? 0, link: { on: page.link_gen > 0, key: await linkKey(env, page.id, page.link_gen) } };
}
