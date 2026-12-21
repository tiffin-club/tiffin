// Builds src/claude/files.ts from plugins/tiffin and plugins/claude: the Claude Code plugin as a marketplace of one,
// served at /claude/… on hermes.tiffin.club (src/claude/files.ts claudeFiles). Run after changing the plugin:
// npm run claude. tests/plugins-page.test.ts checks it is current.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const plugins = new URL('../../plugins/', import.meta.url);
const read = (p) => readFileSync(new URL(p, plugins), 'utf8');
const skills = (d) => readdirSync(new URL(d, plugins)).sort().flatMap((n) => (statSync(new URL(d + n, plugins)).isDirectory() ? skills(d + n + '/') : [d + n]));
const plugin = JSON.parse(read('tiffin/.claude-plugin/plugin.json'));
const mcp = JSON.parse(read('tiffin/.mcp.json'));
mcp.mcpServers.tiffin.url = '__TIFFIN_ORIGIN__/mcp';
// Every MCP request names the version installed, in a header (the url stays the one OAuth signed in to), so the server can tell an older install how to update (src/claude/serve.ts pluginNotice).
mcp.mcpServers.tiffin.headers = { 'X-Tiffin-Plugin': plugin.version };
const FILES = {
  'install.sh': read('claude/install.sh'),
  '.claude-plugin/marketplace.json': JSON.stringify({ name: 'tiffin-hermes', owner: { name: 'tiffin.club' }, plugins: [{ name: plugin.name, source: './tiffin', description: plugin.description }] }, null, 2) + '\n',
  'tiffin/.claude-plugin/plugin.json': read('tiffin/.claude-plugin/plugin.json'),
  'tiffin/.mcp.json': JSON.stringify(mcp, null, 2) + '\n',
  // Every skill and its scripts, as plugins/tiffin holds them (12-21: see-it-play was left out and answered 404).
  ...Object.fromEntries(skills('tiffin/skills/').map((f) => [f, read(f)])),
};
export const built = () => '// Built by scripts/claude-files.mjs from plugins/tiffin and plugins/claude. Do not edit here.\nexport const CLAUDE_FILES: Readonly<Record<string, string>> = {\n'
  + Object.entries(FILES).map(([n, t]) => `  ${JSON.stringify(n)}: ${JSON.stringify(t)},\n`).join('') + '};\n';

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  writeFileSync(new URL('../src/claude/files.ts', import.meta.url), built());
  console.log('src/claude/files.ts');
}
