/*
 * The connection screen's rows (owner 2026-12-19, PRODUCT.md "No agent of our own"): the curtain shows every agent a person
 * can connect to tiffin's MCP address, each with whether it is connected, and one tap connects one that is not. The order is
 * fixed, so a row's state is its mark and never its place. Hermes connects from its own machine (a QR), so it shows only
 * once seated. Nothing that served tiffin's own agent (reading a Google account, running on a ChatGPT plan) is a row.
 *
 * Where each app adds a custom connector: Claude and Gemini take the address from a link, and their add-connector form
 * opens filled in (Claude's on the phone too; Gemini's is the address its own form keeps, seen in its web app 12-25 and in
 * no document of Google's, and without `mcp_url` it is still the page where one is added). ChatGPT adds custom servers on
 * the web only; Grok at grok.com/connectors. For those two the address is copied on the way.
 */
import { MARKS } from '../../src/connector/marks.js';

/** The mark an agent wears wherever it is named, by the name it connected with; null for one tiffin has none for. */
const WEARS: [RegExp, string][] = [
  [/claude/i, MARKS.claude], [/chatgpt|openai/i, MARKS.openai], [/gemini|antigravity/i, MARKS.gemini], [/grok|xai/i, MARKS.grok],
  [/\bmuse\b/i, MARKS.muse], [/\bpickle\b/i, MARKS.pickle],
];
/** The cloth's hue with an AI on it, from the top down to the hem: its own colour, kept deep above so that words stand on it. A mark tiffin has no hue for leaves the cloth as it was. */
const DYES: [RegExp, [top: string, hem: string]][] = [
  [/claude/i, ['#8f4230', '#e08a66']], [/codex/i, ['#39407f', '#9aa6ea']], [/chatgpt|openai/i, ['#1f5a50', '#74bfa9']],
  [/gemini|antigravity/i, ['#3f4590', '#b79be0']], [/grok|xai/i, ['#3f4650', '#a7b0bd']],
];
export const dyeOf = (name: string | null | undefined): [string, string] | null => (name ? DYES.find(([its]) => its.test(name))?.[1] ?? null : null);
export const markFor = (name: string): string | null => WEARS.find(([its]) => its.test(name))?.[1] ?? null;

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
  { id: 'gemini', name: 'Gemini', seen: /gemini|google/i, chat: 'https://gemini.google.com/app',
    add: (u) => 'https://gemini.google.com/customize/connectors?mcp_url=' + encodeURIComponent(u) },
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

/** Where the line with a code is pasted (PasteAgent.tsx): a new talk in each. The code itself is never in an address. `wears` is the mark; `types`: the one that works in a terminal. */
export interface Goes { id: string; name: string; wears: string; to: string; types?: boolean }
export const GOES: Goes[] = [
  { id: 'chatgpt', name: 'ChatGPT', wears: 'chatgpt', to: 'https://chatgpt.com/' },
  { id: 'claude', name: 'Claude', wears: 'claude', to: 'https://claude.ai/new' },
  { id: 'gemini', name: 'Gemini', wears: 'gemini', to: 'https://gemini.google.com/app' },
  { id: 'grok', name: 'Grok', wears: 'grok', to: 'https://grok.com/' },
  { id: 'codex', name: 'Codex', wears: 'chatgpt', to: 'https://chatgpt.com/codex', types: true },
  { id: 'code', name: 'Claude Code', wears: 'claude', to: 'https://claude.ai/code', types: true },
];
