import { personalIn } from '../make/personal.js';

/*
 * What a work took to make, as its maker says it, for whoever opens its Details (CONTEXT.md, Build info). Each number is theirs: tiffin
 * reads that it is one, and neither measures it, works it out nor adds to it. It is apart from `meta` (meta.ts), which an agent reports of
 * its own run and only the page's owner sees: nothing told there is shown here.
 *
 * A field that is not what it should be is left out and named to whoever sent it, and the page goes up all the same. The model is said once,
 * where every upload says it (meta.ts madeSaid).
 */
export interface Build { active_time_min?: number; total_tokens?: number; cache_hit_pct?: number; est_cost_usd?: number; threads?: number; /** What the cost was worked out at. */ pricing_basis?: string; /** One line of how it was made. */ note?: string }

export const BASIS_MAX = 100, NOTE_MAX = 120;
/** Each number: the least and the most it can be, whether it is whole, and what it is. */
const NUMBERS = {
  active_time_min: [0.1, 5_000_000, false, 'minutes, a number over 0'],
  total_tokens: [1, 1e14, true, 'a whole number over 0'],
  cache_hit_pct: [0, 100, false, 'a percentage, 0 to 100'],
  est_cost_usd: [0, 10_000_000, false, 'US dollars, 0 or more'],
  threads: [1, 1_000_000, true, 'a whole number over 0'],
} as const;
export const BUILD_NUMBERS = Object.keys(NUMBERS) as (keyof typeof NUMBERS)[];

/** One line of plain words: no control, no markup, no character that turns the line around. */
const line = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu, ' ').replace(/\s+/g, ' ').trim();
  return s && s.length <= max ? s : null;
};
/** Whether a line everyone will read holds somebody's own things. That it is told in their own words is what it is for. */
const bare = (s: string): boolean => personalIn({ title: s, html: '', files: [] }).every((k) => k === 'own');

/** What was sent, read field by field: what is kept, null where no number is, and each field left out with what it should have been. */
export function buildOf(v: unknown): { build: Build | null; left: string[] } {
  if (typeof v === 'string') try { v = JSON.parse(v); } catch { /* read as no object, below */ }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { build: null, left: ['build_meta: an object of the fields it names'] };
  const f = v as Record<string, unknown>, build: Build = {}, left: string[] = [];
  const said = (k: string): boolean => f[k] !== undefined && f[k] !== null && f[k] !== '';
  for (const k of BUILD_NUMBERS) {
    if (!said(k)) continue;
    const [least, most, whole, is] = NUMBERS[k], n = f[k];
    if (typeof n === 'number' && n >= least && n <= most && (!whole || Number.isInteger(n))) build[k] = n; else left.push(`${k}: ${is}`);
  }
  if (!Object.keys(build).length) return { build: null, left: left.length ? left : ['build_meta: at least one number of ' + BUILD_NUMBERS.join(', ')] };
  if (said('pricing_basis')) {
    const s = line(f.pricing_basis, BASIS_MAX);
    if (build.est_cost_usd === undefined) left.push('pricing_basis: only with est_cost_usd'); else if (s && bare(s)) build.pricing_basis = s; else left.push(`pricing_basis: one line of at most ${BASIS_MAX} characters`);
  }
  if (said('note')) { const s = line(f.note, NOTE_MAX); if (s && bare(s)) build.note = s; else left.push(`note: one line of at most ${NOTE_MAX} characters, with nobody's name, contact or private matter in it`); }
  return { build, left };
}
