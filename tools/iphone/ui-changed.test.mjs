// Which merges are looked at on the simulated iPhones: only those that can change what a phone paints. The release
// diffs the commit it ships against the commit staging runs, and the iphone and keyboard jobs run when this says true.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isUi, uiChanged } from './ui-changed.mjs';

test('what the phone paints is a UI change', () => {
  for (const f of [
    'app-shell/web/src/Curtain.tsx',
    'app-shell/web/src/styles.css',
    'app-shell/web/index.html',
    'app-shell/web/public/assets/tiffin-kit.css',
    'app-shell/src/shell.ts',
    'app-shell/src/play/microkit.ts',
    'app-shell/src/weather/weather.ts',
    'app-shell/src/model/visual.ts',
    'app-shell/src/app.ts',
    'app-shell/src/core.ts',
    'app-shell/src/worker.ts',
    'app-shell/vite.config.ts',
    'app-shell/package-lock.json',
    'app-shell/wrangler.toml',
  ]) assert.equal(isUi(f), true, f);
});

test('the check itself is a UI change, so a change to it is run once', () => {
  for (const f of ['tools/iphone/keyboard.mjs', 'scripts/iphone-check.sh', '.github/workflows/release.yml', 'app-shell/scripts/build-kit.mjs']) assert.equal(isUi(f), true, f);
});

test('backend, logic, tests and docs are not', () => {
  for (const f of [
    'app-shell/src/store/routes.ts',
    'app-shell/src/model/talk.ts',
    'app-shell/src/make/maker.ts',
    'app-shell/src/hermes/gateway.ts',
    'app-shell/src/page/make.ts',
    'app-shell/src/run/runs.ts',
    'app-shell/migrations/0001_init.sql',
    'app-shell/tests/curtain-open.eval.ts',
    'app-shell/tests/keyboard.test.ts',
    'docs/ERD.md',
    'CLAUDE.md',
    'plugins/tiffin/skills/make-page/SKILL.md',
  ]) assert.equal(isUi(f), false, f);
});

test('a merge is UI when any one of its files is, and not when none is', () => {
  assert.equal(uiChanged(['app-shell/src/store/routes.ts', 'docs/ERD.md']), false);
  assert.equal(uiChanged(['app-shell/src/store/routes.ts', 'app-shell/web/src/App.tsx']), true);
  assert.equal(uiChanged([]), false);
});

test('a folder name that merely begins with a UI one is not it', () => {
  assert.equal(isUi('app-shell/web-extra/x.ts'), false);
  assert.equal(isUi('app-shell/src/playground/x.ts'), false);
});

test('the release reads this, fails open, and gates both phone jobs on it', () => {
  const yml = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
  assert.match(yml, /outputs:\s*\n\s+ui: \$\{\{ steps\.ui\.outputs\.ui \}\}/);
  assert.match(yml, /tools\/iphone\/ui-changed\.mjs/);
  for (const job of ['iphone', 'keyboard']) {
    const at = yml.indexOf(`\n  ${job}:`);
    const body = yml.slice(at, yml.indexOf('\n    steps:', at));
    assert.match(body, /needs\.release\.outputs\.ui == 'true'/, job);
  }
});
