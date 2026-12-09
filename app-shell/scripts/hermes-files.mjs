// Builds src/hermes/files.ts from plugins/hermes: the Hermes plugin and its installer, served at /hermes/… by the
// worker (src/hermes/gateway.ts). Run after changing the plugin: npm run hermes. tests/hermes.test.ts checks it is current.
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../plugins/hermes/', import.meta.url);
export const NAMES = ['install.sh', 'tiffin/plugin.yaml', 'tiffin/__init__.py', 'tiffin/adapter.py', 'tiffin/link.py'];
export const built = () => '// Built by scripts/hermes-files.mjs from plugins/hermes. Do not edit here.\nexport const HERMES_FILES: Readonly<Record<string, string>> = {\n'
  + NAMES.map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify(readFileSync(new URL(n, root), 'utf8'))},\n`).join('') + '};\n';

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  writeFileSync(new URL('../src/hermes/files.ts', import.meta.url), built());
  console.log('src/hermes/files.ts');
}
