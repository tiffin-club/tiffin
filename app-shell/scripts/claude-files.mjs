// Builds src/claude/files.ts from plugins/tiffin and plugins/claude: the public repository tiffin-club/tiffin-plugin, file
// by file (a Claude Code marketplace), and its installer. hermes.tiffin.club serves it (src/claude/serve.ts) and the
// repository's own workflow copies it from there, so what installs is never ahead of the server it talks to.
// Run after changing the plugin: npm run claude. tests/plugins-page.test.ts checks it is current.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';

const plugins = new URL('../../plugins/', import.meta.url);
const read = (p) => readFileSync(new URL(p, plugins), 'utf8');
const json = (o) => JSON.stringify(o, null, 2) + '\n';
const skills = (d) => readdirSync(new URL(d, plugins)).sort().flatMap((n) => (statSync(new URL(d + n, plugins)).isDirectory() ? skills(d + n + '/') : [d + n]));
/** The craft recipes' list and notices travel with the skill that names them, from the one place they are kept (app-shell/craft). */
const CRAFT = 'skills/tiffin-craft-catalog/references/', craft = (n) => readFileSync(new URL('../craft/' + n, import.meta.url), 'utf8');
/**
 * tiffin's check, for the maker's own session (plugins/tiffin/check): the code that plays, measures and judges a page here,
 * as one file, so what the maker is told before the page goes up is what tiffin says after.
 */
const header = `${read('tiffin/check/header.txt')}${readFileSync(new URL('../node_modules/acorn/LICENSE', import.meta.url), 'utf8')}`.trim().split('\n').map((l) => `// ${l}`.trimEnd()).join('\n');
const CHECK = 'skills/see-it-play/scripts/check.mjs', check = buildSync({
  entryPoints: [new URL('tiffin/check/check.mjs', plugins).pathname], absWorkingDir: new URL('../..', import.meta.url).pathname,
  bundle: true, format: 'esm', platform: 'node', target: 'node18', banner: { js: header }, minifyWhitespace: true, external: ['playwright'], write: false, logLevel: 'error',
}).outputFiles[0].text;
const { version, ...plugin } = JSON.parse(read('tiffin/.claude-plugin/plugin.json'));

/** One plugin for each host: the same files, each told where it connects. */
const HOSTS = [
  { name: 'tiffin', origin: 'https://staging.tiffin.club', description: plugin.description },
  { name: 'tiffin-hermes', origin: 'https://hermes.tiffin.club', description: `${plugin.description} This one connects to hermes.tiffin.club.` },
];
const installer = (name, from) => read('claude/install.sh').replaceAll('__TIFFIN_PLUGIN__', name).replaceAll('__TIFFIN_INSTALL__', from);
const PUBLIC = 'https://raw.githubusercontent.com/tiffin-club/tiffin-plugin/main/install.sh';
const TREE = {
  '.claude-plugin/marketplace.json': json({
    $schema: 'https://json.schemastore.org/claude-code-marketplace.json', name: 'tiffin', owner: { name: 'tiffin.club' }, description: 'tiffin for Claude Code.',
    plugins: HOSTS.map((h) => ({ name: h.name, source: `./plugins/${h.name}`, description: h.description })),
  }),
  'README.md': read('claude/public/README.md'),
  'install.sh': installer('tiffin', PUBLIC),
  ...Object.fromEntries(HOSTS.flatMap((h) => {
    const at = `plugins/${h.name}/`;
    return [
      // No version in the manifest: Claude Code then takes the commit as the version, so no change can go out unnoticed.
      [`${at}.claude-plugin/plugin.json`, json({ ...plugin, name: h.name, description: h.description })],
      // The version goes in a header instead: an install left behind is told (serve.ts pluginNotice).
      [`${at}.mcp.json`, json({ mcpServers: { tiffin: { type: 'http', url: h.origin + '/mcp', headers: { 'X-Tiffin-Plugin': version } } } })],
      ...skills('tiffin/skills/').map((f) => [at + f.slice('tiffin/'.length), read(f)]),
      ...['NOTICE.md', 'catalog.json'].map((n) => [at + CRAFT + n, craft(n)]),
      [at + CHECK, check],
    ];
  })),
};
export const built = () => '// Built by scripts/claude-files.mjs from plugins/tiffin and plugins/claude. Do not edit here.\n'
  + `export const PLUGIN_VERSION = ${JSON.stringify(version)};\n`
  + `/** What hermes.tiffin.club/claude/install.sh answers: the same installer, for the plugin that connects there. */\nexport const HERMES_INSTALL = ${JSON.stringify(installer('tiffin-hermes', 'https://hermes.tiffin.club/claude/install.sh'))};\n`
  + `/** Where the public repository's own installer is read from. */\nexport const PUBLIC_INSTALL = ${JSON.stringify(PUBLIC)};\n`
  + `/** The plugin's check of a page (plugins/tiffin/check), as each host's copy carries it. */\nconst CHECK = ${JSON.stringify(check)};\n`
  + '/** The public repository, by path. */\nexport const PLUGIN_TREE: Readonly<Record<string, string>> = {\n'
  + Object.entries(TREE).map(([n, t]) => `  ${JSON.stringify(n)}: ${t === check ? 'CHECK' : JSON.stringify(t)},\n`).join('') + '};\n';

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  writeFileSync(new URL('../src/claude/files.ts', import.meta.url), built());
  console.log('src/claude/files.ts');
}
