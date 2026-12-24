import { madeWith } from './modelname.js';

/** How a page was made, one line for its owner (More): who made it, when, how long and what it cost, measured or reported. */
export interface MadeBy { source: string; models: string[]; thinking?: (string | null)[]; costUsd: number | null; listUsd: number | null; ms: number | null; reported: boolean; at: number }

const NAMES: Record<string, string> = { app: 'tiffin', chatgpt: 'ChatGPT', claude: 'Claude', hermes: 'Hermes', person: 'you' };
export const nameOf = (source: string): string => NAMES[source.toLowerCase()] ?? source.charAt(0).toUpperCase() + source.slice(1);

export function madeByLine(m: MadeBy): string {
  const who = nameOf(m.source);
  const when = new Date(m.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const usd = m.costUsd ?? m.listUsd;
  return [
    `Made by ${who}`,
    // A model is named only as a connected app reported its own; tiffin's own agent names none.
    m.reported ? madeWith(m.models, m.thinking).join(' + ') : null,
    when,
    m.ms === null ? null : `${Math.round(m.ms / 1000)} s`,
    usd === null ? null : `$${usd < 0.1 ? usd.toFixed(3) : usd.toFixed(2)} ${m.reported ? `as ${who} reported` : 'measured'}`,
  ].filter(Boolean).join(' · ');
}

/**
 * Whether More shows its owner's rows, and how the page was made: only when the page itself says it is the person's
 * (`own`, told to its maker alone), never because the meta was not found (review 12-13).
 */
export function ownerView(page: { ok: boolean; own?: unknown }, meta: { ok: boolean; status: number; body?: MadeBy } | null): { made: MadeBy | null; hidden?: true } | null {
  if (!page.ok || !page.own) return null;
  // Hidden from Mine (D3): More offers it back.
  const hidden = typeof page.own === 'object' && (page.own as { hidden?: unknown }).hidden === true;
  return { made: meta?.ok && meta.body ? meta.body : null, ...(hidden ? { hidden: true as const } : {}) };
}
