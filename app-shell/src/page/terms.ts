import { originalOf } from './copy.js';
import { repoOf } from './repo.js';

/*
 * What an upload says of a page beside the page itself (owner 2026-12-24): what it sells (commerce), whose work and
 * money is in it (provenance), and the brief it was made to (for_whom). The first two are said in the page's Details,
 * to whoever may open them. The brief is never shown: only its owner's own agent reads it back (get_page_source), to
 * change the page to the same brief. The repository it is built from (repo.ts) is linked in Details too. Said of the original; its Lounge copy reads them there. A remix
 * carries the credits (provenance.attribution), since the work they name is in it too, and nothing else of these.
 */

export const FOR_WHOM_MAX = 300, LINE_MAX = 200, NAME_MAX = 80;
export interface Commerce { product: string; price?: number; currency?: string; url?: string }
export interface Provenance { sponsor?: string; attribution?: string; disclosure?: string }
/** What an upload sent: a field left out stays as it was, null lets go of it. */
export interface Terms { commerce?: Commerce | null; provenance?: Provenance | null; for_whom?: string | null; repo?: string | null }

/** One line of plain words: no control, no markup, no character that turns the line around. */
const line = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu, ' ').replace(/\s+/g, ' ').trim();
  return s && s.length <= max ? s : null;
};
const web = (v: unknown): string | null => {
  if (typeof v !== 'string' || v.length > 500) return null;
  try { const u = new URL(v.trim()); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') ? u.href : null; } catch { return null; }
};
/** Its fields as an object, or none: an app that holds an older list sends an object as its JSON. */
const fields = (v: unknown): Record<string, unknown> | null => {
  if (typeof v === 'string') try { v = JSON.parse(v); } catch { return null; }
  return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;
};
const given = (v: unknown): boolean => v !== undefined && v !== null && v !== '';

function commerceOf(v: unknown): Commerce | null {
  const f = fields(v), product = line(f?.product, NAME_MAX);
  if (!f || !product) return null;
  const out: Commerce = { product };
  if (given(f.price) || given(f.currency)) {
    // A price with no currency reads as the reader's own money.
    const code = typeof f.currency === 'string' ? f.currency.trim().toUpperCase() : '';
    if (typeof f.price !== 'number' || !Number.isFinite(f.price) || f.price < 0 || f.price > 1e12 || !/^[A-Z]{3}$/.test(code)) return null;
    out.price = f.price; out.currency = code;
  }
  if (given(f.url)) { const u = web(f.url); if (!u) return null; out.url = u; }
  return out;
}
function provenanceOf(v: unknown): Provenance | null {
  const f = fields(v), out: Provenance = {};
  if (!f) return null;
  for (const [k, max] of [['sponsor', NAME_MAX], ['attribution', LINE_MAX], ['disclosure', LINE_MAX]] as const) {
    if (!given(f[k])) continue;
    const s = line(f[k], max);
    if (!s) return null;
    out[k] = s;
  }
  return Object.keys(out).length ? out : null;
}

export function termsOf(b: Record<string, unknown>): Terms | { error: 'BAD_COMMERCE' | 'BAD_PROVENANCE' | 'BAD_FOR_WHOM' | 'BAD_REPO' } {
  const out: Terms = {};
  if (b.commerce !== undefined) { out.commerce = b.commerce === null ? null : commerceOf(b.commerce); if (b.commerce !== null && !out.commerce) return { error: 'BAD_COMMERCE' }; }
  if (b.provenance !== undefined) { out.provenance = b.provenance === null ? null : provenanceOf(b.provenance); if (b.provenance !== null && !out.provenance) return { error: 'BAD_PROVENANCE' }; }
  if (b.for_whom !== undefined) { out.for_whom = b.for_whom === null ? null : line(b.for_whom, FOR_WHOM_MAX); if (b.for_whom !== null && !out.for_whom) return { error: 'BAD_FOR_WHOM' }; }
  // Empty, it is taken off: a tool's text argument has no null.
  if (b.repo !== undefined) { const none = b.repo === null || b.repo === ''; out.repo = none ? null : repoOf(b.repo); if (!none && !out.repo) return { error: 'BAD_REPO' }; }
  return out;
}

export async function keepTerms(db: D1Database, page: string, t: Terms, now: number): Promise<void> {
  const cols = (['commerce', 'provenance', 'for_whom', 'repo'] as const).filter((k) => t[k] !== undefined);
  if (!cols.length) return;
  const of = (k: (typeof cols)[number]): string | null => { const v = t[k]; return v === null || v === undefined ? null : typeof v === 'string' ? v : JSON.stringify(v); };
  await db.prepare(`INSERT INTO page_terms (page_id, at, ${cols.join(', ')}) VALUES (?, ?${', ?'.repeat(cols.length)}) ON CONFLICT (page_id) DO UPDATE SET at = excluded.at, ${cols.map((k) => `${k} = excluded.${k}`).join(', ')}`)
    .bind(page, now, ...cols.map(of)).run();
}

/** What a page's Details say of it; never the brief. */
export async function shownTerms(db: D1Database, page: string): Promise<{ commerce?: Commerce; provenance?: Provenance; repo?: string }> {
  const r = await db.prepare('SELECT commerce, provenance, repo FROM page_terms WHERE page_id = ?').bind(await originalOf(db, page)).first<{ commerce: string | null; provenance: string | null; repo: string | null }>();
  return { ...(r?.commerce ? { commerce: JSON.parse(r.commerce) as Commerce } : {}), ...(r?.provenance ? { provenance: JSON.parse(r.provenance) as Provenance } : {}), ...(r?.repo ? { repo: r.repo } : {}) };
}
/** Its maker says it alone, of the page or of its Lounge copy: the page itself is not sent again. False for a page that is not theirs. */
export async function sayRepo(db: D1Database, person: string, id: string, repo: string | null, now = Date.now()): Promise<boolean> {
  const page = await originalOf(db, id);
  if (!(await db.prepare("SELECT 1 FROM pages WHERE id = ? AND made_by = ? AND origin != 'journal'").bind(page, person).first())) return false;
  await keepTerms(db, page, { repo }, now);
  return true;
}
/** The brief, for its owner's own agent. The caller has checked whose page it is. */
export const briefOf = async (db: D1Database, page: string): Promise<string | null> => (await db.prepare('SELECT for_whom FROM page_terms WHERE page_id = ?').bind(page).first<{ for_whom: string | null }>())?.for_whom ?? null;

/** The rows of the pages `pages` names (a `?` or a subquery), let go with them. */
export const dropTerms = (db: D1Database, pages: string, ...bind: unknown[]): D1PreparedStatement => db.prepare(`DELETE FROM page_terms WHERE page_id IN (${pages})`).bind(...bind);
