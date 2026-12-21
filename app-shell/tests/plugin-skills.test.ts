import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { READS, TAKE_AWAY } from '../src/make/kept.js';
import { describe, expect, it } from 'vitest';

/*
 * The Claude plugin (plugins/tiffin) teaches only what the MCP server lists today. Since the upload pivot the tools put
 * on hold (src/connector/mcp.ts ON_HOLD) are not listed, so a skill that leads an agent to them leads nowhere.
 */
const root = new URL('../../plugins/tiffin/', import.meta.url);
const mcp = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
const held = [...mcp.match(/const ON_HOLD = new Set\(\[([^\]]*)\]\)/)![1]!.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]!);
const skills = readdirSync(new URL('skills/', root)).map((d) => [d, readFileSync(new URL(`skills/${d}/SKILL.md`, root), 'utf8')] as const);

describe('the Claude plugin', () => {
  it('names no tool that is on hold, in any skill', () => {
    expect(held).toContain('keep_track');
    for (const [d, text] of skills) for (const t of held) expect(text, `${d} names ${t}`).not.toMatch(new RegExp('`' + t + '`'));
  });
  it('says what it is now: an uploader, with no curator', () => {
    for (const f of ['.claude-plugin/plugin.json', 'README.md']) expect(readFileSync(new URL(f, root), 'utf8')).not.toMatch(/curator|keep-track|make-tiffin/);
    expect(readFileSync(new URL('../../.claude-plugin/marketplace.json', import.meta.url), 'utf8')).not.toMatch(/curator/);
  });
});

/*
 * see-it-play (owner 12-21): an agent sees its own page play in its own session, before it publishes, at no cost to
 * tiffin. The script plays a page on a phone screen as tiffin's sandbox would and writes a contact sheet.
 */
describe('the see-it-play skill', () => {
  it('judges by the same lines the server gives in the quiet return (src/make/kept.ts), line for line', () => {
    const skill = readFileSync(new URL('../../plugins/tiffin/skills/see-it-play/SKILL.md', import.meta.url), 'utf8');
    for (const line of [...READS, TAKE_AWAY]) expect(skill, line).toContain(line);
  });
  const skill = readFileSync(new URL('skills/see-it-play/SKILL.md', root), 'utf8');
  it('runs its script in the session and names only tools the server lists', () => {
    expect(skill).toMatch(/scripts\/frames\.mjs/);
    for (const t of skill.matchAll(/`([a-z]+_[a-z_]+)[ `]/g)) expect(mcp, t[1]).toMatch(new RegExp(`name: '${t[1]}'`));
    expect(mcp).toMatch(/Where your session can run a browser \(Playwright\), play the page there yourself before you publish it/);
  });

  const script = fileURLToPath(new URL('skills/see-it-play/scripts/frames.mjs', root));
  const hasPlaywright = (() => { try { createRequire(join(process.cwd(), 'x.js')).resolve('playwright'); return true; } catch { return false; } })();
  it.skipIf(!hasPlaywright)('plays a page on a phone, shoots it at the seconds asked, and says what tiffin would refuse it to reach', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sip-'));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><body style="margin:0;background:#123"><div id=t style="color:#fff;font:60px sans-serif">x</div><img src="https://example.com/x.png"><script>var s=performance.now();(function f(){document.getElementById("t").textContent=((performance.now()-s)/1000).toFixed(1);requestAnimationFrame(f)})()</script></body>');
    const said = JSON.parse(execFileSync(process.execPath, [script, dir, '--at', '0.5,2', '--out', join(dir, 'out')], { encoding: 'utf8', timeout: 60_000 }).trim().split('\n').pop()!);
    expect(said.would_be_refused_on_tiffin).toEqual(['example.com']);
    expect(said.thrown).toEqual([]);
    expect(said.frames.map((f: { at: number; same_as_before: boolean }) => [f.at, f.same_as_before])).toEqual([[0.5, false], [2, false]]);
    expect(existsSync(join(dir, 'out', 'sheet.png'))).toBe(true);
  }, 90_000);
});
