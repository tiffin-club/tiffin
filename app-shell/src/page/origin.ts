import { HELD } from './report.js';
import { shaOf } from './versions.js';
import type { Fault } from '../track/character.js';

/*
 * Proof of origin (owner 2026-12-24). A print of an upload is a sample of the runs of five words and signs in its html,
 * code and data: the same run sampled in every page, so two pages are compared by their samples. A near copy differs by
 * little in all, not merely in proportion: two apps on one framework share most of their runs and still differ by
 * thousands. The earliest print of a work stands for when it first appeared, so its maker's later uploads are never
 * caught by a copy of them. No model. What refuses is written in POLICY_CHANGELOG.md.
 */

export interface Print { mod: number; sample: number[] }
const RUN = 5, SAMPLES = 6000, KEYS = 24, SHARED_KEYS = 8;
/** Below this many runs a page is too small to say anything: a hello page is anyone's. */
const ENOUGH = 250;
/** What a near copy may differ by: a twentieth of it, and never more than this many runs. */
const APART = 250, APART_SHARE = 0.05;

function hash(tokens: readonly string[], at: number): number {
  let h = 0x811c9dc5;
  for (let i = at; i < at + RUN; i++) {
    const t = tokens[i]!;
    for (let j = 0; j < t.length; j++) h = Math.imul(h ^ t.charCodeAt(j), 0x01000193);
    h = Math.imul(h ^ 31, 0x01000193);
  }
  // Mixed, so that taking every mod-th value is a fair sample.
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}

/** The print of a page's words, or null where it holds too little. */
export function printOf(texts: readonly string[]): Print | null {
  const tokens = texts.join('\n').replace(/data:[^"'\s)]+/g, '').match(/[\p{L}\p{N}_$]+|[^\s\p{L}\p{N}_$]/gu) ?? [];
  if (tokens.length - RUN + 1 < ENOUGH) return null;
  const seen = new Set<number>();
  for (let i = 0; i + RUN <= tokens.length; i++) seen.add(hash(tokens, i));
  if (seen.size < ENOUGH) return null;
  let mod = 1;
  while (seen.size / mod > SAMPLES) mod *= 2;
  return { mod, sample: [...seen].filter((h) => h % mod === 0).sort((a, b) => a - b) };
}

/** Whether two prints are of nearly the same page. */
export function near(a: Print, b: Print): boolean {
  const mod = Math.max(a.mod, b.mod), x = a.sample.filter((h) => h % mod === 0), y = new Set(b.sample.filter((h) => h % mod === 0));
  const both = x.filter((h) => y.has(h)).length, all = x.length + y.size - both;
  if (!all) return false;
  return (all - both) * mod <= Math.min(APART, all * mod * APART_SHARE);
}

const READ = /\.(?:m?js|css|json|csv|txt|md|xml|svg)$/i;
/** What a page is made of, as printed. */
export const madeOf = (html: string, files: readonly { name: string; bytes: Uint8Array }[], data: string | null): string[] =>
  [html, ...files.filter((f) => READ.test(f.name)).sort((a, b) => (a.name < b.name ? -1 : 1)).map((f) => new TextDecoder().decode(f.bytes)), ...(data && data !== 'null' ? [data] : [])];

const pack = (s: readonly number[]): string => s.map((h) => h.toString(36)).join(' ');
const unpack = (s: string): number[] => (s ? s.split(' ').map((h) => parseInt(h, 36)) : []);
const keysOf = (p: Print): number[] => p.sample.slice(0, KEYS);

type Env = { DB: D1Database; R2: R2Bucket };
type Kept = { page_id: string; mod: number; sample: string; digest: string | null };
/** Where a page's samples stand, each named by its content. */
export const printsOf = (page: string): string => `prints/${page}/`;
/** A print as it was kept: from its file, or from its row where that has not moved yet (movePrints). */
const read = async (env: Env, r: Kept): Promise<Print> =>
  ({ mod: r.mod, sample: unpack(r.digest ? await (await env.R2.get(printsOf(r.page_id) + r.digest))?.text() ?? r.sample : r.sample) });
const write = async (env: Env, page: string, sample: string): Promise<string> => {
  if (!sample) return '';
  const digest = await shaOf(sample);
  await env.R2.put(printsOf(page) + digest, sample);
  return digest;
};

export interface Match { page: string; title: string; at: number; public: boolean }

/** The first work of the line a page came down (pages.remixed_from, one after another), or the page itself; a parent since erased still stands for its line. */
const DEEP = 64;
export const seedOf = async (db: D1Database, page: string): Promise<string> => (await db.prepare(`WITH RECURSIVE up (id, n) AS (SELECT ?1, 0
    UNION SELECT p.remixed_from, up.n + 1 FROM up JOIN pages p ON p.id = up.id WHERE p.remixed_from IS NOT NULL AND up.n < ${DEEP})
  SELECT id FROM up ORDER BY n DESC LIMIT 1`).bind(page).first<{ id: string }>())?.id ?? page;

/**
 * The earliest work of someone else that this print nearly is, and that appeared before this page's own such print.
 * `parent`: the work this one was made from. Every work of the same line, however many hands down, is no copy of it.
 */
export async function earlier(env: Env, person: string, place: string, print: Print, page: string | null, parent: string | null): Promise<Match | null> {
  const keys = keysOf(print);
  if (!keys.length) return null;
  const rows = (await env.DB.prepare(`SELECT r.page_id, r.at, r.mod, r.sample, r.digest, p.title,
      EXISTS (SELECT 1 FROM pages c WHERE (c.id = p.id OR c.copy_of = p.id) AND c.lounge_at IS NOT NULL AND c.hidden_at IS NULL AND c.deleted_at IS NULL AND c.disabled_at IS NULL) AS public
    FROM page_prints r JOIN pages p ON p.id = r.page_id
    WHERE r.id IN (SELECT print_id FROM page_print_keys WHERE h IN (${keys.map(() => '?').join(',')}) GROUP BY print_id HAVING COUNT(*) >= ? ORDER BY print_id LIMIT 50)
      AND p.made_by != ? AND p.place = ? AND p.deleted_at IS NULL AND p.disabled_at IS NULL AND p.id NOT IN (${HELD}) ORDER BY r.at`)
    .bind(...keys, Math.min(SHARED_KEYS, Math.ceil(keys.length / 3)), person, place).all<Kept & { at: number; title: string; public: number }>()).results;
  const prints = await Promise.all(rows.map((r) => read(env, r))), seed = parent ? await seedOf(env.DB, parent) : null;
  for (const [i, r] of rows.entries()) {
    if (!near(print, prints[i]!) || (seed && await seedOf(env.DB, r.page_id) === seed)) continue;
    const own = page ? (await env.DB.prepare('SELECT page_id, mod, sample, digest FROM page_prints WHERE page_id = ? AND at <= ?').bind(page, r.at).all<Kept>()).results : [];
    if ((await Promise.all(own.map((o) => read(env, o)))).some((o) => near(print, o))) return null;
    return { page: r.page_id, title: r.title, at: r.at, public: r.public === 1 };
  }
  return null;
}

export const copyFault = (m: Match): Fault => ({ code: 'COPY', at: 'the html', says: `this is nearly the same as "${m.title}", which someone else put on tiffin first; make a spin-off of it with copy_template where its maker allows that, or, if this work is yours, send it again with appeal, one line on why` });

/** Keeps a page's print. The same sample as its latest is not kept twice, so a work keeps the time it first appeared. */
export async function keepPrint(env: Env, page: string, print: Print, at: number, likeOf: string | null = null): Promise<void> {
  const db = env.DB, [digest, last] = await Promise.all([write(env, page, pack(print.sample)),
    db.prepare('SELECT digest FROM page_prints WHERE page_id = ? ORDER BY id DESC LIMIT 1').bind(page).first<{ digest: string | null }>()]);
  if (last?.digest === digest) return;
  const r = await db.prepare("INSERT INTO page_prints (page_id, at, mod, sample, digest, like_of) VALUES (?, ?, ?, '', ?, ?) RETURNING id").bind(page, at, print.mod, digest, likeOf).first<{ id: number }>();
  const keys = keysOf(print);
  if (keys.length) await db.batch(keys.map((h) => db.prepare('INSERT INTO page_print_keys (h, print_id) VALUES (?, ?)').bind(h, r!.id)));
}

/** Prints whose samples stand in their rows get them as files, some a time, the oldest first, and the rows let them go; how many did. */
export async function movePrints(env: Env, most = 100): Promise<number> {
  const rows = (await env.DB.prepare("SELECT id, page_id, sample FROM page_prints WHERE digest IS NULL OR sample != '' ORDER BY id LIMIT ?").bind(most).all<{ id: number; page_id: string; sample: string }>()).results;
  if (rows.length) await env.DB.batch(await Promise.all(rows.map(async (r) => env.DB.prepare("UPDATE page_prints SET digest = ?, sample = '' WHERE id = ?").bind(await write(env, r.page_id, r.sample), r.id))));
  return rows.length;
}

/** A page's prints, gone with it; their files go with the page's (bundle.ts forgetFiles). */
export const dropPrints = (db: D1Database, pages: string, ...bind: unknown[]): D1PreparedStatement[] => [
  db.prepare(`DELETE FROM page_print_keys WHERE print_id IN (SELECT id FROM page_prints WHERE page_id IN (${pages}))`).bind(...bind),
  db.prepare(`DELETE FROM page_prints WHERE page_id IN (${pages})`).bind(...bind),
];

/**
 * Pages put up before prints were kept are read on the clock, a few a time, as of when each was made: until a page is
 * read, nothing is compared with it. One too small to print keeps an empty row, so it is not read again.
 */
export async function backfillPrints(env: Env, most = 5): Promise<number> {
  const rows = (await env.DB.prepare("SELECT p.id, p.made_at FROM pages p WHERE p.origin IN ('person', 'app', 'hermes') AND p.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM page_prints r WHERE r.page_id = p.id) ORDER BY p.made_at LIMIT ?")
    .bind(most).all<{ id: string; made_at: number }>()).results;
  // A page that cannot be read now is read another tick.
  for (const r of rows) try {
    const html = await (await env.R2.get(`pages/${r.id}/index.html`))?.text() ?? '', data = await (await env.R2.get(`pages/${r.id}/data.json`))?.text() ?? null;
    const files: { name: string; bytes: Uint8Array }[] = [];
    const list = await env.R2.list({ prefix: `pages/${r.id}/assets/` });
    for (const o of list.objects) if (READ.test(o.key) && o.size <= 4_000_000) { const f = await env.R2.get(o.key); if (f) files.push({ name: o.key.slice(`pages/${r.id}/assets/`.length), bytes: new Uint8Array(await f.arrayBuffer()) }); }
    await keepPrint(env, r.id, printOf(madeOf(html, files, data)) ?? { mod: 1, sample: [] }, r.made_at);
  } catch (e) { console.error(JSON.stringify({ level: 'error', event: 'prints.backfill', page: r.id, error: String(e) })); }
  return rows.length;
}
