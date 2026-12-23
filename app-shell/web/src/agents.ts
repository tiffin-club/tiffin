/*
 * The connection screen's rows (owner 2026-12-19, PRODUCT.md "No agent of our own"): the curtain shows every agent a person
 * can connect to tiffin's MCP address, each with whether it is connected, and one tap connects one that is not. The order is
 * fixed, so a row's state is its mark and never its place. Hermes connects from its own machine (a QR), so it shows only
 * once seated. Nothing that served tiffin's own agent (reading a Google account, running on a ChatGPT plan) is a row.
 *
 * Where each app adds a custom connector, as Campsite checked them against each one's documentation: only Claude takes the
 * address from a link (its add-connector form opens filled in, on the phone too); ChatGPT adds custom servers on the web
 * only; Gemini in its web app's settings; Grok at grok.com/connectors. For those the address is copied on the way.
 */
/**
 * The first words, written in a connected Claude's composer for the person to finish and send: claude.ai/new takes them as
 * `q`. The other apps open their new chat as before (ChatGPT sends what its address carries, unfinished).
 */
const FIRST = 'Make a page and put it on tiffin: ';
export type AgentLink = { id: string; name: string; seen: RegExp; add: (url: string) => string; chat: string; copy?: boolean };
export const AGENT_LINKS: AgentLink[] = [
  { id: 'claude', name: 'Claude', seen: /claude/i, chat: 'https://claude.ai/new?q=' + encodeURIComponent(FIRST),
    add: (u) => 'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=tiffin&connectorUrl=' + encodeURIComponent(u) },
  { id: 'chatgpt', name: 'ChatGPT', seen: /chatgpt|openai/i, chat: 'https://chatgpt.com/', add: () => 'https://chatgpt.com/plugins?no_universal_links=1', copy: true },
  { id: 'gemini', name: 'Gemini', seen: /gemini|google/i, chat: 'https://gemini.google.com/app', add: () => 'https://gemini.google.com/app', copy: true },
  { id: 'grok', name: 'Grok', seen: /grok|xai/i, chat: 'https://grok.com/', add: () => 'https://grok.com/connectors', copy: true },
];

export type AgentRow = { id: string; name: string; state: 'on' | 'off' | 'fix' };

/** The rows, from the apps the person connected (`/api/connectors`) and whether a Hermes is seated now. */
export function agentsOf(apps: { name: string; live: boolean }[], hermes: boolean): AgentRow[] {
  // An app named only "Google" is a Workspace read, not Gemini: it served tiffin's own agent.
  const real = apps.filter((x) => !/^google$/i.test(x.name.trim()));
  const rows = AGENT_LINKS.map((a): AgentRow => {
    const its = real.filter((x) => a.seen.test(x.name));
    return { id: a.id, name: a.name, state: its.some((x) => x.live) ? 'on' : its.length ? 'fix' : 'off' };
  });
  return hermes ? [...rows, { id: 'hermes', name: 'Hermes', state: 'on' }] : rows;
}

/** What one tap on a row does: the page to open, and the address to copy on the way (null: nothing to open). */
export function tapOf(row: { id: string; state: AgentRow['state'] }, url: string): { open: string; copy: string | null } | null {
  const a = AGENT_LINKS.find((x) => x.id === row.id);
  if (!a) return null;
  if (row.state === 'on') return { open: a.chat, copy: null };
  return { open: a.add(url), copy: a.copy ? url : null };
}
