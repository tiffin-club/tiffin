import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTitle, labelsFor, check, glossaryScopes, scopes, mergeable } from './rules.mjs';

const glossary = readFileSync(new URL('../../CONTEXT.md', import.meta.url), 'utf8');
const grilled = '## Grill\n- Q: one page or many? A: one page, two faces.\n';

test('a task is one type and one scope', () => {
  assert.deepEqual(parseTitle('feat(store): a store tiffin is one two-faced page'), {
    type: 'feat',
    scope: 'store',
    why: 'a store tiffin is one two-faced page',
  });
  assert.equal(parseTitle('feat(store,talk): two tasks in one'), null);
  assert.equal(parseTitle('feat: no scope'), null);
  assert.equal(parseTitle('Feat(store): capital type'), null);
  assert.equal(parseTitle('wip(store): unknown type'), null);
});

test('a PR is classified by its title', () => {
  assert.deepEqual(labelsFor('fix(store): offer only page counts the store can fill'), ['type:fix', 'area:store']);
  assert.deepEqual(labelsFor('not a task title'), []);
});

test('scopes are the glossary terms and the code surfaces', () => {
  const terms = glossaryScopes(glossary);
  for (const t of ['track', 'store', 'tiffin', 'page', 'front-face', 'store-tiffin', 'market', 'field'])
    assert.ok(terms.includes(t), t);
  const all = scopes(glossary);
  for (const s of ['app', 'holding', 'staging', 'release', 'pr', 'talk']) assert.ok(all.includes(s), s);
});

test('a scope outside the canon is refused until the canon names it', () => {
  const errors = check({ title: 'feat(magazine): bring back the magazine', body: grilled, files: ['x.test.ts'], glossary });
  assert.match(errors.join('\n'), /magazine/);
});

test('a PR without its grill is refused', () => {
  const pr = { title: 'ci(pr): label PRs', files: ['tools/pr/rules.mjs'], glossary };
  assert.match(check({ ...pr, body: '' }).join('\n'), /Grill/);
  assert.match(check({ ...pr, body: '## Grill\n<!-- questions and answers -->\n## Canon\n- x' }).join('\n'), /Grill/);
  assert.deepEqual(check({ ...pr, body: grilled }), []);
});

test('feat and fix carry a test', () => {
  const pr = { title: 'fix(store): only the holder publishes', body: grilled, glossary };
  assert.match(check({ ...pr, files: ['app-shell/src/store.ts'] }).join('\n'), /test/);
  assert.deepEqual(check({ ...pr, files: ['app-shell/src/store.ts', 'app-shell/tests/store.test.ts'] }), []);
  assert.deepEqual(check({ ...pr, title: 'docs(store): say it', files: ['CONTEXT.md'] }), []);
});

test('a title that is not a task is refused', () => {
  assert.match(check({ title: 'misc fixes', body: grilled, files: [], glossary }).join('\n'), /type\(scope\): why/);
});

test('a bot bumping dependencies is not asked to grill', () => {
  const pr = { title: 'chore(deps): bump ws and wrangler in /app-shell', body: 'Bumps ws.', files: ['app-shell/package.json'], glossary };
  assert.deepEqual(check({ ...pr, author: 'dependabot[bot]' }), []);
  assert.match(check({ ...pr, author: 'ReliOptic' }).join('\n'), /Grill/);
});

test('the grill may be headed as the decisions it chose', () => {
  const pr = { title: 'ci(pr): label PRs', files: [], glossary };
  for (const h of ['## Grill', '## Grilled', '## Grilled decisions', '## Decisions', '## Decisions (self-grilled)'])
    assert.deepEqual(check({ ...pr, body: `${h}\n- Q: one page? A: yes.\n` }), [], h);
  assert.match(check({ ...pr, body: '## Why\n- because\n' }).join('\n'), /Grill/);
});

test('making and playing are code surfaces', () => {
  for (const s of ['make', 'play']) assert.ok(scopes(glossary).includes(s), s);
});

test('a PR merges only when task and app both passed on its head, and nothing on it failed or still runs', () => {
  const run = (name, status, conclusion) => ({ name, status, conclusion });
  assert.deepEqual(mergeable([run('task', 'completed', 'success'), run('app', 'completed', 'success')]), []);
  assert.deepEqual(mergeable([run('task', 'completed', 'success')]), ['app has not run on this commit']);
  assert.deepEqual(mergeable([run('task', 'completed', 'success'), run('app', 'completed', 'failure')]), ['app: failure']);
  assert.deepEqual(mergeable([run('task', 'in_progress', null), run('app', 'completed', 'success')]), ['task: still running']);
  assert.deepEqual(mergeable([run('task', 'completed', 'success'), run('app', 'completed', 'success'), run('cside', 'completed', 'failure')]), ['cside: failure']);
  assert.deepEqual(mergeable([run('task', 'completed', 'success'), run('app', 'completed', 'success'), run('cside', 'completed', 'skipped')]), []);
});

test('a run superseded by a later run of the same check does not block the merge', () => {
  const run = (id, name, status, conclusion) => ({ id, name, status, conclusion });
  assert.deepEqual(mergeable([run(1, 'task', 'completed', 'cancelled'), run(2, 'task', 'completed', 'success'), run(3, 'app', 'completed', 'success')]), []);
  assert.deepEqual(mergeable([run(1, 'task', 'completed', 'success'), run(2, 'task', 'completed', 'cancelled'), run(3, 'app', 'completed', 'success')]), ['task: cancelled']);
});
