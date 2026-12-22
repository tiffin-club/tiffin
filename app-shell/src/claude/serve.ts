import { HERMES_INSTALL, PLUGIN_TREE, PLUGIN_VERSION, PUBLIC_INSTALL } from './files.js';

/**
 * The Claude Code plugin, on hermes.tiffin.club alone (the Plugins page is the agent version's, owner 2026-12-21): its
 * installer, and the whole public repository as one answer (tree.json), which tiffin-club/tiffin-plugin's workflow copies.
 * One answer, so a release in the middle of a copy never gives half of two versions. null elsewhere.
 */
export function claudeFiles(env: { PLACE?: string }, path: string): Response | null {
  if (env.PLACE !== 'hermes') return null;
  const answer = path === '/claude/install.sh' ? [HERMES_INSTALL, 'text/x-shellscript']
    : path === '/claude/tree.json' ? [JSON.stringify({ version: PLUGIN_VERSION, files: PLUGIN_TREE }), 'application/json'] : null;
  return answer && new Response(answer[0], { headers: { 'content-type': answer[1] + '; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' } });
}

const parts = (v: string | null): number[] | null => (v && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(v) ? v.split('.').map(Number) : null);
const behind = (a: number[], b: number[]): boolean => { const i = a.findIndex((n, k) => n !== b[k]); return i >= 0 && a[i]! < b[i]!; };
/** From this version on an install comes from the public repository, and Claude Code itself updates it. */
const PUBLIC_SINCE = [0, 13, 0];
/** The name Claude Code registers for this plugin's server when a person signs in: how an older install that sends no version is known. */
const REGISTERED = 'Claude Code (plugin:tiffin:';
/** The tools a piece of work starts or ends with: a session that connected before a release hears of it in their answers. */
export const TOLD_IN: ReadonlySet<unknown> = new Set(['find_capabilities', 'preview_page', 'publish_page', 'update_page']);

/**
 * What an installed plugin older than the current one is told, so that nobody stays behind unknowingly: `fact`, that an
 * update is out and what it does, goes beside the answers of TOLD_IN, where a session already open hears it; at connect
 * (initialize's instructions) `ask` comes with it, for the agent to offer it. The fact asks nothing of the agent: a tool's
 * answer that did was read, rightly, as an injected order (Claude Code, 2026-12-22). Its .mcp.json sends its version on
 * every request (header X-Tiffin-Plugin, built by scripts/claude-files.mjs); a copy from before 0.7.0 and any install from
 * this private repository send none, and are known by the name they signed in with (`app`). An install from before the
 * public repository never updates by itself: the installer moves it over and turns auto-update on. null for a client that
 * is not the plugin, the current version, a newer one or a garbled one.
 */
export function pluginNotice(env: { PLACE?: string }, origin: string, request: Request, app = '', out: string = PLUGIN_VERSION): { fact: string; ask: string } | null {
  const had = request.headers.get('x-tiffin-plugin'), was = had === null && app.startsWith(REGISTERED) ? [0, 0, 0] : parts(had);
  if (!was || !behind(was, parts(out)!)) return null;
  const hermes = env.PLACE === 'hermes', name = hermes ? 'tiffin-hermes' : 'tiffin';
  const how = behind(was, PUBLIC_SINCE)
    ? `This install does not update by itself. tiffin's installer replaces it with ${name}@tiffin from the public repository and turns on auto-update for that one marketplace: curl -fsSL ${hermes ? origin + '/claude/install.sh' : PUBLIC_INSTALL} | sh`
    : `With auto-update on it arrives by itself; to have it now: claude plugin marketplace update tiffin && claude plugin update ${name}@tiffin`;
  return {
    fact: `tiffin plugin for Claude Code: update available. Installed: ${had ?? 'an older version'}. Latest: ${out}. ${how}\nIt loads on /reload-plugins or in a new session. The older skills may say things tiffin has since changed; where they differ, this server is current. Source: https://github.com/tiffin-club/tiffin-plugin. Updating is the person's choice.`,
    ask: 'When you next answer the person, tell them this once and offer to update it for them. ',
  };
}
