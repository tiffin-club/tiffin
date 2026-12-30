import { priceOf } from '../model/family.js';
import type { Row } from '../run/runs.js';
import { GATES, type Gates } from '../make/verdict.js';

/*
 * What a page cost to make and how fast (the in-app agent set against a connected one, page by page).
 * One row of page_meta a page, written when the page is made and read back with its page (GET /api/pages/{id}/meta,
 * `tiffin_pages`), and told to the server log as one `page.meta` line so a run can be read from `wrangler tail`.
 *
 * Two kinds of number, never mixed: made in the app, tiffin measured them from the run's ledger (run_cost); made by a
 * connected app, they are that app's word on its own work (publish_page's `meta`), marked `reported`. The first page
 * that could be opened is what `firstMs` times; `enriched` says a fixed page took its place behind it.
 */
export interface Reported { model?: string; thinking?: string; turns?: number; tokensIn?: number; tokensOut?: number; cacheRead?: number; cacheWrite?: number; costUsd?: number; ms?: number; firstMs?: number; firstPass?: boolean }

export interface PageMeta {
  page: string; source: string; run: string | null; models: string[]; turns: number | null;
  /** The thinking level said with each of `models`, in their order; null where none was said (CONTEXT.md, Made with). */
  thinking: (string | null)[];
  tokens: { in: number; out: number; cacheRead: number; cacheWrite: number } | null;
  /** US dollars: what tiffin paid (0 on the person's own plan), and the same tokens at list price. */
  costUsd: number | null; listUsd: number | null;
  ms: number | null; firstMs: number | null; enriched: boolean | null; reported: boolean; at: number;
  /** The five gates the page was kept under, as measured (src/make/verdict.ts); null where it was never judged. */
  gate: Gates | null;
}

const count = (v: unknown, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v) : undefined);
const MODEL = /^[\w.:@/ ()[\]-]{1,80}$/;
/** A model as its agent said it, kept so and named where it is shown (web/src/modelname.ts); undefined where it is no name. */
const saidModel = (v: unknown): string | undefined => (typeof v === 'string' && MODEL.test(v.trim()) ? v.trim() : undefined);
const LEVEL = /^[\w .+-]{1,24}$/;
/** A thinking level as its agent said it: a word or a number; undefined where it is neither. */
const saidLevel = (v: unknown): string | undefined => { const s = typeof v === 'number' ? String(v) : v; return typeof s === 'string' && LEVEL.test(s.trim()) ? s.trim() : undefined; };
/** What an app is called is not the model it runs. */
const APP_NAME = /^(claude|chatgpt|gpt|gemini|grok|none)$/i;
/** What says nothing, kept as nothing said. "none" is a level, reasoning switched off. */
const UNSAID = /\bunknown\b|^(n\/?a|null|undefined|unspecified|not[ _-]?(sure|known|specified)|unsure|default|-|model|ai|llm|assistant|agent)$/i;
/** The same two said in the page's head, for an app whose tool list is from before `thinking` (as tiffin-keep is). */
export const MADE_BLOCK = /<script\s+type=["']application\/json["']\s+id=["']tiffin-made-with["']\s*>([\s\S]*?)<\/script>\s*/i;
function madeInHtml(html: unknown): { model?: unknown; thinking?: unknown } {
  const block = typeof html === 'string' ? html.match(MADE_BLOCK)?.[1] : undefined;
  if (!block) return {};
  try { const v = JSON.parse(block) as unknown; return v && typeof v === 'object' ? v as { model?: unknown; thinking?: unknown } : {}; } catch { return {}; }
}
/**
 * The model and thinking level a connected app's upload states, by its arguments, else the page's head. "unknown" and its
 * like state neither, and an app's name (a known one, or `app`, the one uploading) states no model. What is not stated is
 * undefined, so it takes the place of what was sent, and the page goes up without it (owner 2026-12-25).
 */
export function madeSaid(args: Record<string, unknown>, app = ''): { model: string | undefined; thinking: string | undefined } {
  const head = madeInHtml(args.html), of = (v: unknown): { model?: unknown } => (v && typeof v === 'object' ? v : {});
  return {
    model: [args.model, of(args.build_meta).model, of(args.meta).model, head.model].map(saidModel).find((m) => m !== undefined && !APP_NAME.test(m) && !UNSAID.test(m) && m.toLowerCase() !== app.toLowerCase()),
    thinking: [args.thinking, head.thinking].map(saidLevel).find((t) => t !== undefined && !UNSAID.test(t)),
  };
}
/** How many models one page keeps. */
const MODELS_MOST = 8;

/**
 * What a connected app said of its own work, read strictly: a field that is not what it should be is left out. Null when
 * nothing is left. Its model is what `madeSaid` read, else the one named in `meta`.
 */
export function reportedOf(raw: unknown, said?: unknown, level?: unknown): Reported | null {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const own = saidModel(o.model), model = saidModel(said) ?? (own && !APP_NAME.test(own) && !UNSAID.test(own) ? own : undefined);
  const thinking = saidLevel(level);
  const cost = typeof o.cost_usd === 'number' && Number.isFinite(o.cost_usd) && o.cost_usd >= 0 && o.cost_usd <= 1000 ? o.cost_usd : undefined;
  const r: Reported = {
    ...(model ? { model } : {}),
    ...(thinking ? { thinking } : {}),
    ...(count(o.turns, 1000) !== undefined ? { turns: count(o.turns, 1000)! } : {}),
    ...(count(o.tokens_in, 1e9) !== undefined ? { tokensIn: count(o.tokens_in, 1e9)! } : {}),
    ...(count(o.tokens_out, 1e9) !== undefined ? { tokensOut: count(o.tokens_out, 1e9)! } : {}),
    ...(count(o.cache_read, 1e9) !== undefined ? { cacheRead: count(o.cache_read, 1e9)! } : {}),
    ...(count(o.cache_write, 1e9) !== undefined ? { cacheWrite: count(o.cache_write, 1e9)! } : {}),
    ...(cost !== undefined ? { costUsd: cost } : {}),
    ...(count(o.ms, 1e8) !== undefined ? { ms: count(o.ms, 1e8)! } : {}),
    ...(count(o.first_ms, 1e8) !== undefined ? { firstMs: count(o.first_ms, 1e8)! } : {}),
    ...(typeof o.first_pass === 'boolean' ? { firstPass: o.first_pass } : {}),
  };
  return Object.keys(r).length ? r : null;
}

/** Tokens at list price, in US dollars × 1,000,000; null for a model that is not one of the families whose price tiffin knows. */
const listMicros = (model: string, t: { in: number; out: number; cacheRead: number; cacheWrite: number }, searches = 0): number | null => {
  if (!/haiku|sonnet|opus/i.test(model)) return null;
  const p = priceOf(model);
  return Math.round(t.in * p.in + t.out * p.out + t.cacheRead * p.cacheRead + t.cacheWrite * p.cacheWrite + searches * p.search * 1_000_000);
};

const usd = (micros: number | null): number | null => (micros === null ? null : Math.round(micros) / 1_000_000);

interface Written { page: string; source: string; run: string | null; models: string[]; thinking?: (string | null)[]; turns: number | null; tokens: { in: number; out: number; cacheRead: number; cacheWrite: number } | null; cost: number | null; list: number | null; ms: number | null; firstMs: number | null; enriched: boolean | null; reported: boolean }

async function write(db: D1Database, w: Written, now: number): Promise<void> {
  await db.prepare('INSERT OR REPLACE INTO page_meta (page_id, source, run_id, models, turns, tokens_in, tokens_out, cache_read, cache_write, cost_micros, list_micros, ms, first_ms, enriched, reported, at, thinking) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(w.page, w.source, w.run, JSON.stringify(w.models), w.turns, w.tokens?.in ?? null, w.tokens?.out ?? null, w.tokens?.cacheRead ?? null, w.tokens?.cacheWrite ?? null, w.cost, w.list, w.ms, w.firstMs, w.enriched === null ? null : Number(w.enriched), Number(w.reported), now, w.thinking?.some((t) => t !== null) ? JSON.stringify(w.thinking) : null).run();
  console.log(JSON.stringify({ level: 'info', event: 'page.meta', page: w.page, source: w.source, run: w.run, models: w.models, turns: w.turns, tokens_in: w.tokens?.in ?? null, tokens_out: w.tokens?.out ?? null, cost_usd: usd(w.cost), list_usd: usd(w.list), ms: w.ms, first_ms: w.firstMs, enriched: w.enriched, reported: w.reported }));
}

/** Where a page came from, as `page_meta.source` says it: the app's own agent, a connected app by name, or the person. */
export const sourceOf = (by: string): string => (by === 'tiffin' ? 'app' : by.startsWith('app:') ? by.slice(4) : by);

/** The model that made the version now standing, where its agent said one. */
const ofVersion = async (db: D1Database, page: string, r: Reported): Promise<void> => {
  await db.prepare('UPDATE page_versions SET model = ?1, thinking = ?2 WHERE page_id = ?3 AND version = (SELECT MAX(version) FROM page_versions WHERE page_id = ?3)').bind(r.model, r.thinking ?? null, page).run();
};

/**
 * A page a connected app published: what it reported of its work, as it said it (reported). The page's own time to be
 * made is what tiffin cannot see, so `ms` is only what the app reported.
 */
export async function recordReported(db: D1Database, page: string, by: string, r: Reported | null, now = Date.now()): Promise<void> {
  const t = r && (r.tokensIn !== undefined || r.tokensOut !== undefined) ? { in: r.tokensIn ?? 0, out: r.tokensOut ?? 0, cacheRead: r.cacheRead ?? 0, cacheWrite: r.cacheWrite ?? 0 } : null;
  const list = r?.costUsd !== undefined ? Math.round(r.costUsd * 1_000_000) : t && r?.model ? listMicros(r.model, t) : null;
  await write(db, {
    page, source: sourceOf(by), run: null, models: r?.model ? [r.model] : [], thinking: r?.model ? [r.thinking ?? null] : [], turns: r?.turns ?? null, tokens: t, cost: null, list,
    ms: r?.ms ?? null, firstMs: r?.firstMs ?? null, enriched: r?.firstPass === undefined ? null : !r.firstPass, reported: true,
  }, now);
  if (r?.model) await ofVersion(db, page, r);
}

/**
 * A model that changed a page joins the ones that made it (CONTEXT.md, Made with): named once, with the thinking level it
 * last said, and nothing else on the row is touched. A page tiffin's own agent made names no model, whoever changed it.
 */
export async function recordChanger(db: D1Database, page: string, r: Reported | null): Promise<void> {
  if (!r?.model) return;
  await ofVersion(db, page, r);
  const row = await db.prepare('SELECT models, thinking FROM page_meta WHERE page_id = ? AND reported = 1').bind(page).first<{ models: string; thinking: string | null }>();
  if (!row) return;
  const was = JSON.parse(row.models) as string[], levels = levelsOf(row.thinking, was.length);
  // "unknown", taken for part of 12-24, gives way to a model that says its name.
  const named = was.map((m) => !UNSAID.test(m));
  const models = was.filter((_, k) => named[k]), thinking = levels.filter((_, k) => named[k]);
  let i = models.indexOf(r.model);
  if (i < 0) { if (models.length >= MODELS_MOST) return; i = models.push(r.model) - 1; thinking.push(null); }
  if (r.thinking) thinking[i] = r.thinking;
  await db.prepare('UPDATE page_meta SET models = ?, thinking = ? WHERE page_id = ?')
    .bind(JSON.stringify(models), thinking.some((t) => t !== null) ? JSON.stringify(thinking) : null, page).run();
}

/** The kept levels, one a model; null where a row from before has none. */
export function levelsOf(raw: string | null | undefined, n: number): (string | null)[] {
  let v: unknown = null;
  try { v = raw ? JSON.parse(raw) : null; } catch { /* a row that is no list has no levels */ }
  return Array.from({ length: n }, (_, i) => (Array.isArray(v) && typeof v[i] === 'string' ? v[i] as string : null));
}

/** What a work says it was made with, as anyone who may play it reads it; undefined where nothing was stated. */
export interface MadeWith { models: string[]; thinking: (string | null)[] }
export function madeFrom(r: { models?: string | null; thinking?: string | null; reported?: number | null } | null): MadeWith | undefined {
  // A model tiffin's own agent used is named to nobody.
  if (!r?.reported || !r.models) return undefined;
  const models = JSON.parse(r.models) as string[];
  return models.length ? { models, thinking: levelsOf(r.thinking, models.length) } : undefined;
}
export const madeWithOf = async (db: D1Database, page: string): Promise<MadeWith | undefined> => madeFrom(await db.prepare('SELECT models, thinking, reported FROM page_meta WHERE page_id = ?').bind(page).first<{ models: string; thinking: string | null; reported: number }>());

/** A remix is the original's work until an agent changes it: it keeps what the original was made with. */
export async function copyMade(db: D1Database, from: string, to: string): Promise<void> {
  await db.prepare('UPDATE page_meta SET (models, thinking, reported) = (SELECT models, thinking, reported FROM page_meta WHERE page_id = ?1) WHERE page_id = ?2 AND EXISTS (SELECT 1 FROM page_meta WHERE page_id = ?1)').bind(from, to).run();
}

/** A page the app made: summed from the run's ledger, with when the first page could be opened and whether a fixed one took its place. */
export async function recordRun(db: D1Database, run: Row, page: string, shown: { firstMs: number; enriched: boolean }, now = Date.now()): Promise<void> {
  const calls = (await db.prepare('SELECT model, tokens_in AS tin, tokens_out AS tout, cache_read AS cr, cache_write AS cw, searches, cost_micros AS cost FROM run_cost WHERE run_id = ? ORDER BY at, rowid').bind(run.id).all<{ model: string; tin: number; tout: number; cr: number; cw: number; searches: number; cost: number }>()).results;
  const tokens = calls.reduce((a, c) => ({ in: a.in + c.tin, out: a.out + c.tout, cacheRead: a.cacheRead + c.cr, cacheWrite: a.cacheWrite + c.cw }), { in: 0, out: 0, cacheRead: 0, cacheWrite: 0 });
  // Every call at its own model's price: a page is made by more than one (the work order on one, the page on another).
  const list = calls.reduce((n, c) => n + (listMicros(c.model, { in: c.tin, out: c.tout, cacheRead: c.cr, cacheWrite: c.cw }, c.searches) ?? 0), 0);
  await write(db, {
    page, source: 'app', run: run.id, models: [...new Set(calls.map((c) => c.model).filter(Boolean))], turns: calls.length, tokens,
    cost: calls.reduce((n, c) => n + c.cost, 0), list, ms: now - run.started_at, firstMs: shown.firstMs, enriched: shown.enriched, reported: false,
  }, now);
}

interface Stored { source: string; run_id: string | null; models: string; turns: number | null; tokens_in: number | null; tokens_out: number | null; cache_read: number | null; cache_write: number | null; cost_micros: number | null; list_micros: number | null; ms: number | null; first_ms: number | null; enriched: number | null; reported: number; at: number; gate?: string | null; thinking?: string | null }

const fromRow = (page: string, r: Stored): PageMeta => ({
  page, source: r.source, run: r.run_id, models: JSON.parse(r.models) as string[], thinking: levelsOf(r.thinking, (JSON.parse(r.models) as string[]).length), turns: r.turns,
  tokens: r.tokens_in === null && r.tokens_out === null ? null : { in: r.tokens_in ?? 0, out: r.tokens_out ?? 0, cacheRead: r.cache_read ?? 0, cacheWrite: r.cache_write ?? 0 },
  costUsd: usd(r.cost_micros), listUsd: usd(r.list_micros), ms: r.ms, firstMs: r.first_ms, enriched: r.enriched === null ? null : r.enriched === 1, reported: r.reported === 1, at: r.at, gate: gateOf(r.gate),
});

/** The gates as kept, read strictly: anything that is not five verdicts is null. */
function gateOf(raw: string | null | undefined): Gates | null {
  try {
    const g = raw ? JSON.parse(raw) as Partial<Gates> : null;
    return g && GATES.every((k) => g[k] === 'pass' || g[k] === 'fail' || g[k] === 'unchecked') ? { ...g, says: Array.isArray(g.says) ? g.says : [] } as Gates : null;
  } catch { return null; }
}

/** The gates a page was kept under, on its meta row (the pictures stay in R2); a page with no row yet is given one. */
export async function recordGate(db: D1Database, page: string, g: Gates, now = Date.now()): Promise<void> {
  const { shots: _, ...kept } = g;
  await db.prepare('INSERT INTO page_meta (page_id, source, at, gate) SELECT id, origin, ?, ? FROM pages WHERE id = ? ON CONFLICT(page_id) DO UPDATE SET gate = excluded.gate')
    .bind(now, JSON.stringify(kept), page).run();
}

/** A page's meta, for the person who made it only; null for any other page or a page without one. */
export async function metaOf(db: D1Database, personId: string, page: string): Promise<PageMeta | null> {
  const r = await db.prepare('SELECT m.* FROM page_meta m JOIN pages p ON p.id = m.page_id WHERE m.page_id = ? AND p.made_by = ?').bind(page, personId).first<Stored>();
  return r ? fromRow(page, r) : null;
}

/** The meta of several of a person's pages at once, by page id. */
export async function metasOf(db: D1Database, personId: string, pages: readonly string[]): Promise<Map<string, PageMeta>> {
  if (!pages.length) return new Map();
  // As one value: D1 binds a hundred at most.
  const rows = (await db.prepare(`SELECT m.*, m.page_id AS pid FROM page_meta m JOIN pages p ON p.id = m.page_id WHERE p.made_by = ? AND m.page_id IN (SELECT value FROM json_each(?))`).bind(personId, JSON.stringify(pages)).all<Stored & { pid: string }>()).results;
  return new Map(rows.map((r) => [r.pid, fromRow(r.pid, r)]));
}

/** One line of it, for an agent that asked about a page (`tiffin_pages`). */
export function metaLine(m: PageMeta): string {
  const n = (v: number | null, unit: string): string | null => (v === null ? null : `${v}${unit}`);
  return [
    m.reported ? `${m.source} reported` : 'measured',
    // A model is named only as a connected app reported its own; tiffin's own agent's is named to nobody.
    m.reported && m.models.length ? m.models.map((x, i) => (m.thinking?.[i] ? `${x} (thinking ${m.thinking[i]})` : x)).join('+') : null,
    m.turns === null ? null : `${m.turns} turn${m.turns === 1 ? '' : 's'}`,
    m.tokens ? `${m.tokens.in}+${m.tokens.out} tokens` : null,
    m.listUsd === null ? null : `$${m.listUsd.toFixed(3)} at list price`,
    m.costUsd === null ? null : `$${m.costUsd.toFixed(3)} paid`,
    n(m.ms, ' ms'), m.firstMs === null ? null : `first page ${m.firstMs} ms`,
    m.enriched === null ? null : m.enriched ? 'made better behind the first page' : 'first page stayed',
  ].filter(Boolean).join(', ');
}
