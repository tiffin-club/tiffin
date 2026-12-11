/*
 * The connections screen's order (spec 12-11, baseline 3): what is connected first, as ✓ chips; then one recommended
 * connection, large; the rest folded behind "All". Which one is recommended is decided here, not left to a list:
 * a connection to mend first, then the AI the person said they use, then by rank.
 */
export type Link = { id: string; name: string; state: 'on' | 'off' | 'fix' };

/** Google leads: it is what the agent reads of the person's day (calendar, mail). Then the AI apps that make tiffins. */
const RANK = ['google', 'hermes', 'plan', 'claude', 'chatgpt', 'gemini', 'grok'];
const rank = (id: string): number => { const i = RANK.indexOf(id); return i < 0 ? RANK.length : i; };

export function linkupOf(links: Link[], want?: string): { on: Link[]; next: Link | null; rest: Link[] } {
  const ranked = [...links].sort((a, b) => rank(a.id) - rank(b.id));
  const open = ranked.filter((l) => l.state !== 'on');
  const next = open.find((l) => l.state === 'fix') ?? open.find((l) => l.id === want) ?? open[0] ?? null;
  return { on: ranked.filter((l) => l.state === 'on'), next, rest: open.filter((l) => l !== next) };
}
