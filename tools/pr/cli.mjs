// node tools/pr/cli.mjs <number> — labels the PR from its title, then fails if it is not a grilled, canonical task.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { check, labelsFor } from './rules.mjs';

const repo = process.env.GITHUB_REPOSITORY || 'tiffin-club/tiffin';
const n = process.argv[2];
if (!/^\d+$/.test(n ?? '')) throw new Error('usage: node tools/pr/cli.mjs <pr-number>');

const gh = (args, input) =>
  execFileSync('gh', ['api', ...args], { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const get = (path) => JSON.parse(gh([path]));

const pr = get(`repos/${repo}/pulls/${n}`);
const files = [];
for (let page = 1; ; page++) {
  const batch = get(`repos/${repo}/pulls/${n}/files?per_page=100&page=${page}`);
  files.push(...batch.map((f) => f.filename));
  if (batch.length < 100) break;
}

const want = labelsFor(pr.title);
const have = pr.labels.map((l) => l.name);
for (const name of have.filter((l) => /^(type|area):/.test(l) && !want.includes(l)))
  gh(['-X', 'DELETE', `repos/${repo}/issues/${n}/labels/${encodeURIComponent(name)}`]);
for (const name of want.filter((l) => !have.includes(l))) {
  try {
    gh(['-X', 'POST', `repos/${repo}/labels`, '-f', `name=${name}`, '-f', `color=${name.startsWith('type:') ? '5319e7' : 'c2e0c6'}`]);
  } catch {} // already there
  gh(['-X', 'POST', `repos/${repo}/issues/${n}/labels`, '--input', '-'], JSON.stringify({ labels: [name] }));
}
console.log(`#${n} ${pr.title} → ${want.join(', ') || 'no labels'}`);

const glossary = readFileSync(new URL('../../CONTEXT.md', import.meta.url), 'utf8');
const errors = check({ title: pr.title, body: pr.body, files, glossary, author: pr.user.login });
for (const e of errors) console.log(`::error::${e}`);
process.exit(errors.length ? 1 : 0);
