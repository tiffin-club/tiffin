/*
 * What a work took to make, as its maker says it (src/page/build.ts, CONTEXT.md "Build info"), in the words it is read in. What was not
 * said is not here: no blank and no dash stands for it.
 */
export interface Build { active_time_min?: number; total_tokens?: number; cache_hit_pct?: number; est_cost_usd?: number; threads?: number; pricing_basis?: string; note?: string }
/** One of its numbers: `est` marks the one that is worked out and was not paid. */
export interface Took { key: string; value: string; unit: string; est?: true }

const STEPS = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const;
const short = (n: number): string => { for (const [at, by] of STEPS) if (n >= at * .99995) return `${+(n / at).toFixed(1)}${by}`; return String(n); };
/** 76 minutes read as 1h 16m. */
export const timeOf = (min: number): string => { const m = Math.max(1, Math.round(min)), h = Math.floor(m / 60); return h ? `${h.toLocaleString('en-US')}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`; };
const cents = (n: number): Intl.NumberFormatOptions => (n === 0 || n >= 1000 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const costOf = (usd: number): string => '$' + (usd > 0 ? Math.max(usd, .01) : 0).toLocaleString('en-US', cents(usd));

/** Its numbers in the order they matter: how long, for how much, and then what of. */
export function tookOf(b: Build | undefined): Took[] {
  if (!b) return [];
  const out: Took[] = [];
  if (b.active_time_min !== undefined) out.push({ key: 'time', value: timeOf(b.active_time_min), unit: '' });
  if (b.est_cost_usd !== undefined) out.push({ key: 'cost', value: costOf(b.est_cost_usd), unit: '', est: true });
  if (b.total_tokens !== undefined) out.push({ key: 'tokens', value: short(b.total_tokens), unit: b.total_tokens === 1 ? 'token' : 'tokens' });
  if (b.cache_hit_pct !== undefined) out.push({ key: 'cached', value: `${+b.cache_hit_pct.toFixed(1)}%`, unit: 'cached' });
  if (b.threads !== undefined) out.push({ key: 'threads', value: b.threads.toLocaleString('en-US'), unit: b.threads === 1 ? 'thread' : 'threads' });
  return out;
}
/** What Est. means, in the one place it is asked. */
export const EST = 'Its maker’s own estimate, not a bill';
/** The whole of it in words, for whoever hears the screen. */
export const tookSaid = (b: Build): string => tookOf(b).map((t) => `${t.est ? 'estimated ' : ''}${t.value}${t.unit ? ` ${t.unit}` : ''}`).join(', ');
