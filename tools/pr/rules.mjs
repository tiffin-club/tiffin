// What a tiffin PR is (owner 12-09): one task per PR, classified by labels, grilled before it is coded,
// and in step with the canon. The title is the task: `type(scope): why`, one type and one scope.
// The scope is a term CONTEXT.md defines, or one of the code surfaces below; a new domain word enters
// CONTEXT.md first. CI (`.github/workflows/pr.yml`) runs `check` and labels the PR from `labelsFor`.

export const TYPES = ['feat', 'fix', 'perf', 'refactor', 'test', 'docs', 'ci', 'chore', 'sec'];

// Parts of the code that are not domain terms.
export const SURFACES = [
  'app', 'holding', 'staging', 'brand', 'plugin', 'release', 'pr', 'claude',
  'talk', 'player', 'connector', 'join', 'auth', 'oauth', 'model', 'hosts', 'ledger', 'deps', 'cside',
  'make', 'play',
];

const TITLE = /^([a-z]+)\(([a-z0-9-]+)\): (\S.*)$/;

export function parseTitle(title) {
  const m = TITLE.exec(title.trim());
  if (!m || !TYPES.includes(m[1])) return null;
  return { type: m[1], scope: m[2], why: m[3] };
}

export function labelsFor(title) {
  const t = parseTitle(title);
  return t ? [`type:${t.type}`, `area:${t.scope}`] : [];
}

export function glossaryScopes(glossary) {
  return [...glossary.matchAll(/^\*\*([^*]+)\*\*:/gm)].map((m) => m[1].trim().toLowerCase().replace(/\s+/g, '-'));
}

export function scopes(glossary) {
  return [...new Set([...glossaryScopes(glossary), ...SURFACES])];
}

function grill(body) {
  const m = /^##\s+(?:Grill(?:ed)?|Grilled decisions|Decisions)(?:\s*\([^)\n]*\))?\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/m.exec(body ?? '');
  return m ? m[1].replace(/<!--[\s\S]*?-->/g, '').trim() : '';
}

const TEST_FILE = /(^|\/)tests?\/|\.(test|e2e)\.[a-z]+$/;

export function check({ title, body, files, glossary, author = '' }) {
  const t = parseTitle(title);
  if (!t) return [`title must be one task, \`type(scope): why\`, type one of ${TYPES.join(' ')}`];
  const errors = [];
  if (!scopes(glossary).includes(t.scope))
    errors.push(`scope "${t.scope}" is neither a CONTEXT.md term nor a surface in tools/pr/rules.mjs`);
  if (!author.endsWith('[bot]') && !grill(body)) errors.push('the body needs a filled `## Grill` section: the questions asked and the answers chosen');
  if ((t.type === 'feat' || t.type === 'fix') && !files.some((f) => TEST_FILE.test(f)))
    errors.push(`a ${t.type} PR carries a test that holds it`);
  return errors;
}

// GitHub cannot require checks on this private repo (branch protection needs Pro), so the merge itself asks:
// `node tools/pr/merge.mjs <n>` squash-merges only when this finds nothing in the way on the PR's head.
export const REQUIRED = ['task', 'app'];

export function mergeable(all) {
  const errors = [];
  // A check run again (a rerun, a cancelled one superseded by a new push) is judged by its latest run only.
  const runs = [...new Map([...all].sort((a, b) => (a.id ?? 0) - (b.id ?? 0)).map((r) => [r.name, r])).values()];
  for (const name of REQUIRED) if (!runs.some((r) => r.name === name)) errors.push(`${name} has not run on this commit`);
  for (const r of runs) {
    if (r.status !== 'completed') errors.push(`${r.name}: still running`);
    else if (!['success', 'skipped', 'neutral'].includes(r.conclusion)) errors.push(`${r.name}: ${r.conclusion}`);
  }
  return errors;
}
