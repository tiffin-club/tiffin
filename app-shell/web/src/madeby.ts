/** How a page was made, one line for its owner (More): who made it, when, how long and what it cost, measured or reported. */
export interface MadeBy { source: string; models: string[]; costUsd: number | null; listUsd: number | null; ms: number | null; reported: boolean; at: number }

const NAMES: Record<string, string> = { app: 'tiffin', chatgpt: 'ChatGPT', claude: 'Claude', hermes: 'Hermes', person: 'you' };
const nameOf = (source: string): string => NAMES[source.toLowerCase()] ?? source.charAt(0).toUpperCase() + source.slice(1);

export function madeByLine(m: MadeBy): string {
  const who = nameOf(m.source);
  const when = new Date(m.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const usd = m.costUsd ?? m.listUsd;
  return [
    `Made by ${who}`,
    // A model is named only as a connected app reported its own; tiffin's own agent names none.
    m.reported && m.models.length ? m.models.join(' + ') : null,
    when,
    m.ms === null ? null : `${Math.round(m.ms / 1000)} s`,
    usd === null ? null : `$${usd < 0.1 ? usd.toFixed(3) : usd.toFixed(2)} ${m.reported ? `as ${who} reported` : 'measured'}`,
  ].filter(Boolean).join(' · ');
}
