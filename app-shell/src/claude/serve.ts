import { HERMES_INSTALL, PLUGIN_TREE, PLUGIN_VERSION } from './files.js';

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

/**
 * What an installed plugin older than the current one is told at connect (initialize's instructions, read once by the
 * agent), with the one line that updates it: its .mcp.json sends its version on every request (header X-Tiffin-Plugin,
 * built by scripts/claude-files.mjs). The person runs the line; the agent only passes it on. An install from before the
 * public repository was copied from hermes and never updates by itself, so there it is the installer's line, which moves
 * it over. '' for a client that names no version, the current one, a newer one or a garbled one.
 */
export function pluginNotice(env: { PLACE?: string }, origin: string, request: Request, out: string = PLUGIN_VERSION): string {
  const had = request.headers.get('x-tiffin-plugin'), was = parts(had), hermes = env.PLACE === 'hermes';
  if (!was || !behind(was, parts(out)!)) return '';
  const copied = behind(was, PUBLIC_SINCE);
  if (copied && !hermes) return '';
  const line = copied ? `curl -fsSL ${origin}/claude/install.sh | sh` : `claude plugin marketplace update tiffin && claude plugin update ${hermes ? 'tiffin-hermes' : 'tiffin'}@tiffin`;
  return `The tiffin plugin installed here is ${had}; ${out} is out${copied ? ', and from it on the plugin can update by itself' : ''}. Tell the person once, when you next answer them, and give them this line to run in their own terminal, which updates it: ${line}. Then go on with what they asked. `;
}
