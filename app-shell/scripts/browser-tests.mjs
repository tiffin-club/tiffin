// The unit tests that need a browser, run where one must be there: `npm test` leaves them out on a machine without one, and says
// so only in a count. Here a test left out is a failure. The browser: playwright's own, or CHROMIUM_PATH.
//   node scripts/browser-tests.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

const app = new URL('../', import.meta.url).pathname;
const files = readdirSync(join(app, 'tests')).filter((f) => f.endsWith('.test.ts')).map((f) => `tests/${f}`)
  .filter((f) => /\bskipIf\(/.test(readFileSync(join(app, f), 'utf8')));
const dir = mkdtempSync(join(tmpdir(), 'tiffin-browser-')), out = join(dir, 'report.json');
const run = spawnSync('npx', ['vitest', 'run', '--reporter=default', '--reporter=json', `--outputFile.json=${out}`, ...files], { cwd: app, stdio: 'inherit' });

const report = JSON.parse(readFileSync(out, 'utf8'));
rmSync(dir, { recursive: true });
const left = report.testResults.flatMap((f) => f.assertionResults.filter((t) => t.status === 'skipped' || t.status === 'pending').map((t) => `${relative(app, f.name)}: ${t.fullName}`));
for (const t of left) console.log(`left out: ${t}`);
console.log(`${files.length} files, ${report.numPassedTests} passed, ${report.numFailedTests} failed, ${left.length} left out`);
process.exit(run.status || (left.length ? 1 : 0));
