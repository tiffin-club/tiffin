import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/*
 * The cloud session hook keeps the iPhone PWA Simulator (ReliOptic/pwa-stage) at a ref and rebuilds it only when
 * the commit moved; it never fails the session. This runs the hook's own sync_pwa_stage against a local repo and a
 * stub npm, so a change to the hook that rebuilds every session, or lets a failed clone stop one, fails here.
 */
const hook = readFileSync(new URL('../../.claude/hooks/session-start.sh', import.meta.url), 'utf8');
const fn = /^sync_pwa_stage\(\) \{[\s\S]*?^\}$/m.exec(hook)?.[0] ?? '';

let work = '';
let origin = '';
let bin = '';
const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd, encoding: 'utf8' });

function sync(env: Record<string, string>): { out: string; status: number } {
  const script = `log() { echo "[tiffin-cloud] $*" >&2; }\n${fn}\nsync_pwa_stage`;
  const r = spawnSync('bash', ['-c', script], {
    encoding: 'utf8',
    env: { PATH: `${bin}:${process.env.PATH}`, HOME: work, ...env },
  });
  return { out: r.stderr, status: r.status ?? 1 };
}

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'pwa-sync-'));
  origin = join(work, 'origin');
  bin = join(work, 'bin');
  mkdirSync(origin);
  mkdirSync(bin);
  git(origin, 'init', '-q', '-b', 'main');
  writeFileSync(join(origin, 'a.txt'), '1');
  git(origin, 'add', '.');
  git(origin, 'commit', '-q', '-m', 'one');
  // npm stub: `npm run build` leaves the artefact the hook checks for and counts itself; `npm ci` does nothing.
  writeFileSync(join(bin, 'npm'), '#!/bin/sh\nif [ "$1" = run ]; then mkdir -p dist-electron && echo x > dist-electron/index.js && echo b >> "$BUILD_LOG"; fi\n');
  chmodSync(join(bin, 'npm'), 0o755);
});

afterAll(() => rmSync(work, { recursive: true, force: true }));

describe('pwa-stage sync in the cloud session hook', () => {
  const dir = (): string => join(work, 'checkout');
  const env = (): Record<string, string> => ({
    TIFFIN_PWA_STAGE_DIR: dir(), TIFFIN_PWA_STAGE_REPO: origin, TIFFIN_PWA_STAGE_REF: 'main', BUILD_LOG: join(work, 'builds'),
  });
  const builds = (): number => (existsSync(join(work, 'builds')) ? readFileSync(join(work, 'builds'), 'utf8').trim().split('\n').length : 0);

  it('found the function in the hook', () => {
    expect(fn).toContain('sync_pwa_stage()');
  });

  it('clones and builds once, then leaves an unchanged commit alone', () => {
    expect(sync(env()).status).toBe(0);
    expect(builds()).toBe(1);
    expect(sync(env()).status).toBe(0);
    expect(builds()).toBe(1);
  });

  it('rebuilds when the ref moved', () => {
    writeFileSync(join(origin, 'a.txt'), '2');
    git(origin, 'commit', '-qam', 'two');
    const { out } = sync(env());
    expect(builds()).toBe(2);
    expect(out).toMatch(/pwa-stage [0-9a-f]{7} ready/);
  });

  it('warns and exits 0 when the clone fails, so the session is never blocked', () => {
    const { out, status } = sync({ ...env(), TIFFIN_PWA_STAGE_DIR: join(work, 'never'), TIFFIN_PWA_STAGE_REPO: join(work, 'missing') });
    expect(status).toBe(0);
    expect(out).toContain('WARN: pwa-stage clone failed');
  });
});
