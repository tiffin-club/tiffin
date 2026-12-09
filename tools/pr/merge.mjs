// node tools/pr/merge.mjs <number> — squash-merges the PR only when its head passed every check (rules.mjs `mergeable`).
import { execFileSync } from 'node:child_process';
import { mergeable } from './rules.mjs';

const repo = process.env.GITHUB_REPOSITORY || 'tiffin-club/tiffin';
const n = process.argv[2];
if (!/^\d+$/.test(n ?? '')) throw new Error('usage: node tools/pr/merge.mjs <pr-number>');

const gh = (...args) => JSON.parse(execFileSync('gh', ['api', ...args], { encoding: 'utf8' }));
const { head } = gh(`repos/${repo}/pulls/${n}`);
const runs = gh(`repos/${repo}/commits/${head.sha}/check-runs?per_page=100`).check_runs;
const errors = mergeable(runs);
if (errors.length) {
  for (const e of errors) console.log(`#${n} not merged: ${e}`);
  process.exit(1);
}
const merged = gh('-X', 'PUT', `repos/${repo}/pulls/${n}/merge`, '-f', 'merge_method=squash', '-f', `sha=${head.sha}`);
console.log(`#${n} merged as ${merged.sha}`);
