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
