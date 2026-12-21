import { CLAUDE_FILES } from './files.js';

/**
 * The Claude Code plugin and its installer (plugins/tiffin, plugins/claude, built into files.ts), served as text naming
 * this host, on hermes.tiffin.club alone: the Plugins page is the agent version's (owner 2026-12-21). null elsewhere.
 */
export function claudeFiles(env: { PLACE?: string }, origin: string, path: string): Response | null {
  if (env.PLACE !== 'hermes') return null;
  const name = path.startsWith('/claude/') ? path.slice('/claude/'.length) : '';
  const text = Object.hasOwn(CLAUDE_FILES, name) ? CLAUDE_FILES[name] : undefined;
  if (text === undefined) return null;
  const type = name.endsWith('.sh') ? 'text/x-shellscript' : name.endsWith('.md') ? 'text/markdown' : name.endsWith('.mjs') ? 'text/javascript' : 'application/json';
  return new Response(text.replace(/__TIFFIN_ORIGIN__/g, origin), { headers: { 'content-type': type + '; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' } });
}

/** The plugin's version this host serves now: plugins/tiffin/.claude-plugin/plugin.json, through files.ts. */
const SERVED = (JSON.parse(CLAUDE_FILES['tiffin/.claude-plugin/plugin.json']!) as { version: string }).version;
const parts = (v: string | null): number[] | null => (v && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(v) ? v.split('.').map(Number) : null);
const behind = (a: number[], b: number[]): boolean => { const i = a.findIndex((n, k) => n !== b[k]); return i >= 0 && a[i]! < b[i]!; };

/**
 * What an installed plugin older than the one served is told at connect (initialize's instructions, read once by the
 * agent), with the one line that updates it: its .mcp.json sends its version on every request (header X-Tiffin-Plugin,
 * built by scripts/claude-files.mjs). The person runs the line; the agent only passes it on. Hermes alone serves the plugin, so
 * it is '' elsewhere, and for a client that names no version, the current one, a newer one or a garbled one.
 */
export function pluginNotice(env: { PLACE?: string }, origin: string, request: Request): string {
  if (env.PLACE !== 'hermes') return '';
  const had = request.headers.get('x-tiffin-plugin'), was = parts(had), now = parts(SERVED);
  if (!was || !now || !behind(was, now)) return '';
  return `The tiffin plugin installed here is ${had}; ${SERVED} is out. Tell the person once, when you next answer them, and give them this line to run in their own terminal, which updates it: curl -fsSL ${origin}/claude/install.sh | sh. Then go on with what they asked. `;
}
