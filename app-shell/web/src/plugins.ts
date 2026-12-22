/*
 * tiffin's own plugins (owner 2026-12-21: a Plugins page, on hermes.tiffin.club alone): what tiffin puts inside an agent
 * a person runs, each installed by one line run where that agent lives. Only what installs for real is listed: the Claude
 * Code plugin (plugins/tiffin, served at /claude/… by src/claude/serve.ts) and the Hermes gateway (plugins/hermes,
 * served at /hermes/…). `kind` is what it adds, in the agent's own words.
 */
export type Plugin = { id: 'claude-code' | 'hermes'; name: string; kind: string; install: (origin: string) => string };
export const PLUGINS: readonly Plugin[] = [
  { id: 'claude-code', name: 'Claude Code', kind: 'MCP · make-page', install: (o) => `curl -fsSL ${o}/claude/install.sh | sh` },
  { id: 'hermes', name: 'Hermes Agent', kind: 'Gateway', install: (o) => `curl -fsSL ${o}/hermes/install.sh | sh` },
];
