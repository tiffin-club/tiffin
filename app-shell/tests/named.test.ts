import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { refused, type ReleaseRun } from '../scripts/named.mjs';

/* Production ships the commit it is told to (scripts/named.mjs, release.yml), never whatever staging happens to run by then. */
const SHA = 'a'.repeat(40);
const run = (conclusion: string | null, more: Partial<ReleaseRun> = {}): ReleaseRun => ({ head_sha: SHA, head_branch: 'main', display_title: 'Release staging', status: conclusion ? 'completed' : 'in_progress', conclusion, ...more });
const ask = (commit: string, runs: ReleaseRun[], onMain = true): Promise<string | null> => refused(commit, { onMain: () => onMain, runs: async () => runs });

describe('the commit production ships', () => {
  it('goes when it is on main and one of its staging releases passed whole', async () => {
    expect(await ask(SHA, [run('success')])).toBeNull();
    expect(await ask(SHA, [run('cancelled'), run('success')])).toBeNull();
  });
  it('is named in full, or nothing ships', async () => {
    expect(await ask('', [run('success')])).toMatch(/no commit was named/);
    for (const c of ['abc1234', 'main', SHA.toUpperCase(), `${SHA}; true`]) expect(await ask(c, [run('success')]), c).toMatch(/not a full commit number/);
  });
  it('is on main', async () => { expect(await ask(SHA, [run('success')], false)).toMatch(/is not on main/); });
  it('passed on staging: not cut off, failed, still running, or never there', async () => {
    for (const c of ['cancelled', 'failure', null]) expect(await ask(SHA, [run(c)]), String(c)).toMatch(/did not pass on staging/);
    expect(await ask(SHA, [])).toMatch(/never released to staging/);
    // a production run, another branch's, or another commit's is no pass on staging
    for (const more of [{ display_title: 'Release production' }, { head_branch: 'x' }, { head_sha: 'b'.repeat(40) }]) expect(await ask(SHA, [run('success', more)])).toMatch(/never released/);
  });
});

describe('the release asks for it', () => {
  const yml = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
  const step = yml.slice(yml.indexOf('- name: Production ships the commit it was given'), yml.indexOf('- uses: actions/setup-node@v4'));
  it('before it installs, builds or migrates anything, and moves to that commit only once it is allowed', () => {
    expect(step).toMatch(/if: env\.TARGET == 'production'/);
    expect(step).toMatch(/SHA=\$\(node scripts\/named\.mjs\)[\s\S]*git checkout --detach "\$SHA"/);
    expect(step).not.toMatch(/staging\.tiffin\.club/);
  });
  it('and takes what was typed as a value, never as a line of the shell', () => {
    expect(step).toMatch(/COMMIT: \$\{\{ inputs\.commit \}\}/);
    expect(yml.match(/inputs\.commit/g)).toHaveLength(1);
    expect(yml).toMatch(/^ {2}actions: read/m);
  });
});
