import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/*
 * scripts/iphone-check.sh is the one command an agent runs to see a change on the simulated iPhones. Agents follow
 * a command that tells them plainly what is wrong far better than a paragraph of prose, so this holds its contract:
 * exit codes, the last line, the screens it lists, a missing install named with its fix. pwa-stage is a stub here.
 */
const script = new URL('../../scripts/iphone-check.sh', import.meta.url).pathname;
const hook = readFileSync(new URL('../../.claude/hooks/session-start.sh', import.meta.url), 'utf8');

let work = '';
let stage = '';
let bin = '';
let argsLog = '';
let nodeLog = '';

function run(args: string[], env: Record<string, string> = {}): { out: string; status: number } {
  rmSync(argsLog, { force: true });
  rmSync(nodeLog, { force: true });
  const r = spawnSync('bash', [script, ...args], {
    encoding: 'utf8',
    cwd: work,
    env: { PATH: `${bin}:${process.env.PATH}`, HOME: work, TIFFIN_PWA_STAGE_DIR: stage, TIFFIN_SHOTS_DIR: join(work, 'shots'), ARGS_LOG: argsLog, NODE_LOG: nodeLog, ...env },
  });
  return { out: (r.stdout ?? '') + (r.stderr ?? ''), status: r.status ?? 1 };
}

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'iphone-check-'));
  stage = join(work, 'pwa-stage');
  bin = join(work, 'bin');
  argsLog = join(work, 'args.log');
  nodeLog = join(work, 'node.log');
  mkdirSync(join(stage, 'dist-electron'), { recursive: true });
  mkdirSync(bin);
  writeFileSync(join(stage, 'dist-electron', 'index.js'), '');
  // npm stub standing in for `npm run pwa:check`: records its arguments, writes one PNG into --out, exits STUB_EXIT.
  writeFileSync(join(bin, 'npm'), `#!/bin/bash
echo "$*" >> "$ARGS_LOG"
out=""; prev=""
for a in "$@"; do [ "$prev" = "--out" ] && out="$a"; prev="$a"; done
if [ "\${STUB_PNG:-1}" = 1 ] && [ -n "$out" ]; then mkdir -p "$out/run/screens"; printf x > "$out/run/screens/iphone-17-pro-safari.png"; fi
echo "\${STUB_LINE:-PASS iPhone 17 Pro · Safari · /}"
exit "\${STUB_EXIT:-0}"
`);
  chmodSync(join(bin, 'npm'), 0o755);
  // node stub standing in for tools/iphone/keyboard.mjs: records its arguments, prints its verdict, exits KB_EXIT.
  writeFileSync(join(bin, 'node'), `#!/bin/bash
echo "$*" >> "$NODE_LOG"
echo "\${KB_LINE:-PASS iphone-16-pro · safari · 390x844 -> 390x500}"
echo "KEYBOARD-CHECK: \${KB_VERDICT:-PASS}"
exit "\${KB_EXIT:-0}"
`);
  chmodSync(join(bin, 'node'), 0o755);
});

afterAll(() => rmSync(work, { recursive: true, force: true }));

describe('scripts/iphone-check.sh', () => {
  it('tells an agent the usage when given nothing', () => {
    const r = run([]);
    expect(r.status).toBe(2);
    expect(r.out).toContain('usage: scripts/iphone-check.sh <url>');
    expect(r.out).toContain('IPHONE-CHECK: FAIL');
  });

  it('says pwa-stage is not installed, with the way to install it, and exits 3', () => {
    const r = run(['https://staging.tiffin.club'], { TIFFIN_PWA_STAGE_DIR: join(work, 'nowhere') });
    expect(r.status).toBe(3);
    expect(r.out).toContain('docs/cloud-setup.sh');
    expect(r.out).toContain('npm run build');
  });

  it('checks every screen class in light and dark by default, lists the screens and passes', () => {
    const r = run(['https://staging.tiffin.club']);
    expect(r.status).toBe(0);
    const calls = readFileSync(argsLog, 'utf8').trim().split('\n');
    expect(calls).toHaveLength(2);
    expect(calls[0]).toContain('--device all');
    expect(calls[0]).toContain('--appearance light');
    expect(calls[1]).toContain('--appearance dark');
    expect(r.out).toMatch(/Screens \(2\)/);
    expect(r.out).toContain('iphone-17-pro-safari.png');
    expect(r.out.trim().split('\n').pop()).toMatch(/^IPHONE-CHECK: PASS \(2 screens/);
  });

  it('runs only the appearance the caller named, and keeps the device they chose', () => {
    const r = run(['https://staging.tiffin.club', '--device', 'iphone-se-3', '--appearance', 'dark']);
    expect(r.status).toBe(0);
    const calls = readFileSync(argsLog, 'utf8').trim().split('\n');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('--device iphone-se-3');
    expect(calls[0]).not.toContain('--device all');
    expect(calls[0]).toContain('--appearance dark');
  });

  it('fails with exit 1 and a FAIL last line when a page check fails', () => {
    const r = run(['https://staging.tiffin.club'], { STUB_EXIT: '1', STUB_LINE: 'FAIL iPhone SE · Safari · header cut' });
    expect(r.status).toBe(1);
    expect(r.out).toContain('FAIL iPhone SE · Safari · header cut');
    expect(r.out.trim().split('\n').pop()).toMatch(/^IPHONE-CHECK: FAIL/);
  });

  it('is not a pass when the runner itself broke or produced no screenshot', () => {
    const broke = run(['https://staging.tiffin.club'], { STUB_EXIT: '2', STUB_LINE: 'runner error' });
    expect(broke.status).toBe(2);
    const empty = run(['https://staging.tiffin.club'], { STUB_PNG: '0' });
    expect(empty.status).toBe(3);
    expect(empty.out).toContain('no screenshots were produced');
  });

  it('clears the screens of an earlier run, so a stale PNG is never listed', () => {
    run(['https://staging.tiffin.club']);
    expect(existsSync(join(work, 'shots', 'iphone-check'))).toBe(true);
    const r = run(['https://staging.tiffin.club', '--appearance', 'light']);
    expect(r.out).toMatch(/Screens \(1\)/);
  });
});

describe('scripts/iphone-check.sh with the keyboard up', () => {
  it('runs the keyboard check on the same url after the screen classes, and passes with them', () => {
    const r = run(['https://staging.tiffin.club']);
    expect(r.status).toBe(0);
    const call = readFileSync(nodeLog, 'utf8').trim();
    expect(call).toMatch(/tools\/iphone\/keyboard\.mjs https:\/\/staging\.tiffin\.club --out .*\/keyboard$/);
    expect(r.out).toContain('== keyboard ==');
    expect(r.out).toContain('KEYBOARD-CHECK: PASS');
    expect(r.out.trim().split('\n').pop()).toMatch(/^IPHONE-CHECK: PASS/);
  });

  it('is a FAIL, with the lines that say what is wrong, when the curtain misses the keys', () => {
    const r = run(['https://staging.tiffin.club'], { KB_EXIT: '1', KB_VERDICT: 'FAIL', KB_LINE: 'FAIL iphone-16-pro · safari · 390x844 -> 390x500' });
    expect(r.status).toBe(1);
    expect(r.out).toContain('FAIL iphone-16-pro · safari');
    expect(r.out.trim().split('\n').pop()).toMatch(/^IPHONE-CHECK: FAIL/);
  });

  it('is not run for the self-test, and can be left out by name', () => {
    const kept = (): string => (existsSync(nodeLog) ? readFileSync(nodeLog, 'utf8') : '');
    run(['--selftest']);
    expect(kept()).not.toContain('keyboard.mjs');
    run(['https://staging.tiffin.club'], { TIFFIN_KEYBOARD_CHECK: '0' });
    expect(kept()).not.toContain('keyboard.mjs');
  });
});

describe('scripts/iphone-check.sh --smoke', () => {
  // The one smoke an agent runs for a change it can already reason about: one phone, dark, no keyboard sweep, unless it said otherwise.
  it('opens one iPhone class in one appearance, and leaves the keyboard check out', () => {
    const r = run(['https://staging.tiffin.club', '--smoke']);
    expect(r.status).toBe(0);
    const calls = readFileSync(argsLog, 'utf8').trim().split('\n');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('--device iphone-17-pro');
    expect(calls[0]).toContain('--appearance dark');
    expect(calls[0]).not.toContain('--smoke');
    expect(calls[0]).not.toContain('--device all');
    expect(existsSync(nodeLog) ? readFileSync(nodeLog, 'utf8') : '').not.toContain('keyboard.mjs');
    expect(r.out.trim().split('\n').pop()).toMatch(/^IPHONE-CHECK: PASS \(1 screens/);
  });

  it('keeps the device and appearance the caller named, and runs the keyboard check when asked for it (a curtain change)', () => {
    const r = run(['https://staging.tiffin.club', '--smoke', '--device', 'iphone-se-3', '--appearance', 'light'], { TIFFIN_KEYBOARD_CHECK: '1' });
    expect(r.status).toBe(0);
    const calls = readFileSync(argsLog, 'utf8').trim().split('\n');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('--device iphone-se-3');
    expect(calls[0]).toContain('--appearance light');
    expect(readFileSync(nodeLog, 'utf8')).toContain('keyboard.mjs');
  });

  it('still fails with a FAIL last line', () => {
    const r = run(['https://staging.tiffin.club', '--smoke'], { STUB_EXIT: '1', STUB_LINE: 'FAIL iPhone 17 Pro · Safari · header cut' });
    expect(r.status).toBe(1);
    expect(r.out.trim().split('\n').pop()).toMatch(/^IPHONE-CHECK: FAIL/);
  });
});

describe('the cloud session hook', () => {
  it('prints the iPhone check to stdout, which is what reaches the agent', () => {
    const line = hook.split('\n').find((l) => l.startsWith('echo') && l.includes('scripts/iphone-check.sh'));
    expect(line).toBeDefined();
    expect(line).not.toContain('>&2');
    expect(line).toContain('--selftest');
  });
});
