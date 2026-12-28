/*
 * The model portfolio: one family per kind of work, each at its latest. Looking things up and browsing
 * (the scout tier) runs on the latest Haiku: it is cheap, and it is good enough at reading a page and finding the
 * pictures on it. Writing a page runs on the latest Opus. When a family is updated, the line here changes and every
 * call follows; no other file writes a model id (tests/family.test.ts).
 *
 * Prices are US dollars per million tokens, for prompts up to 100K tokens; cache reads and writes are a tenth and one
 * and a quarter of the input price.
 */
export const LATEST = { opus: 'claude-opus-5-5', sonnet: 'claude-sonnet-5-5', haiku: 'claude-haiku-5-5' } as const;
/** The same model by the name OpenRouter has for it. */
export const atOpenRouter = (model: string): string => `anthropic/${model.replace(/-(\d+)-(\d+)$/, '-$1.$2')}`;

export interface Price { readonly in: number; readonly out: number; readonly cacheRead: number; readonly cacheWrite: number; readonly search: number }
const priced = (input: number, out: number): Price => ({ in: input, out, cacheRead: input / 10, cacheWrite: input * 1.25, search: 0.01 });

/** What a call costs by the family of the model that answered it; a call that names no model is priced as the Opus. */
export function priceOf(model = ''): Price {
  // The Sonnet's price is an estimate between the two (not read off a price list): the ledger's cost for it is to be confirmed.
  return /haiku/i.test(model) ? priced(0.1, 0.5) : /sonnet/i.test(model) ? priced(1, 5) : priced(4, 20);
}

/**
 * The newest of a person's plan models in a family: the highest version in its name wins, whatever order the plan
 * lists them in. Undefined where the plan has none (the caller falls back to its main model).
 */
export function newest(models: readonly string[], family: RegExp): string | undefined {
  const version = (m: string): number[] => (m.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  const later = (a: number[], b: number[]): number => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (b[i] ?? 0) - (a[i] ?? 0); if (d) return d; } return 0; };
  return models.filter((m) => family.test(m)).sort((a, b) => later(version(a), version(b)))[0];
}
