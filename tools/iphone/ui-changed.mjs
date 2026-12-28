// Does a merge change what a phone paints? The release runs its phone checks (`iphone`, `iphone-webkit`, `keyboard`,
// `signed-out`) only when it does; a merge that is backend, logic, tests or docs is deployed and not looked at on the phones again.
//   git diff --name-only <commit staging runs> HEAD | node tools/iphone/ui-changed.mjs     prints true or false
// Anything not named here is not UI. When a file turns out to paint, add it here with the test that names it.
import { fileURLToPath } from 'node:url';

/** A path is UI when it is one of these, or inside one of these folders. */
const FILES = new Set([
  'app-shell/src/shell.ts', // the shell's CSP and permissions: what the app may frame
  'app-shell/src/app.ts', // serves the shell and the assets, and their headers
  'app-shell/src/core.ts',
  'app-shell/src/worker.ts',
  'app-shell/src/weather/weather.ts', // the house weather page, a signup's first screen
  'app-shell/src/model/visual.ts', // the frame a model's page plays in
  'app-shell/scripts/build-bridge.mjs', // these two write what the phone loads
  'app-shell/scripts/build-kit.mjs',
  'app-shell/vite.config.ts',
  'app-shell/tsconfig.web.json',
  'app-shell/package.json',
  'app-shell/package-lock.json',
  'app-shell/wrangler.toml',
  'scripts/iphone-check.sh',
  '.github/workflows/release.yml', // the checks themselves
]);
const FOLDERS = [
  'app-shell/web/', // the app: React, CSS, the curtain, index.html, fonts, icons, the kit
  'app-shell/src/play/', // the play surface: kit, bridge, fonts, serve headers
  'tools/iphone/',
];

export const isUi = (path) => FILES.has(path) || FOLDERS.some((f) => path.startsWith(f));

export const uiChanged = (paths) => paths.some(isUi);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => (input += d));
  process.stdin.on('end', () => console.log(uiChanged(input.split('\n').map((l) => l.trim()).filter(Boolean))));
}
