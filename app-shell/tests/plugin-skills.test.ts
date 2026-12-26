import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS } from '../src/connector/capabilities.js';
import { DIRECTIVES_TEXT } from '../src/connector/directives.js';
import { FRAME } from '../src/connector/frame.js';
import { LIBRARIES, SESSION } from '../src/connector/tools.js';
import { HOSTED_FONTS } from '../src/play/fonts.js';
import { SCRIPT_HOSTS } from '../src/play/serve.js';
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
 * An installed plugin is a copy that ages; the server is read live (owner 2026-12-22: always up to date, and never what
 * holds a better model back). So the skills say the way through and point to the server for what holds today: no tool, library,
 * font, limit or line of the frame is written in them, and no way to make a page.
 */
describe('what can change is on the server, never in an installed skill', () => {
  it('each skill sends the agent to the frame as it stands today, and make-page says the server is right where they differ', () => {
    expect(KINDS).toContain('frame');
    for (const [d, text] of skills) expect(text.replace(/\s+/g, ' '), d).toMatch(/`find_capabilities` with kind `frame`/);
    expect(skills.find(([d]) => d === 'make-page')![1].replace(/\s+/g, ' ')).toMatch(/newer than this file: where the two differ, the server is right/);
    expect(FRAME.how_people_read.lines.length).toBeGreaterThan(0);
  });
  it('copies none of it: no line of the frame, no library, tool, font, host or upload limit', () => {
    const own = ['Playwright'];
    const names = [...LIBRARIES, ...SESSION].map((t) => t.name).filter((n) => !own.includes(n)).concat(HOSTED_FONTS.map((f) => f.family), [...SCRIPT_HOSTS]);
    const lines = [...Object.values(FRAME.holds), ...FRAME.how_people_read.lines, ...Object.values(FRAME.in_the_page)];
    for (const [d, text] of skills) {
      for (const n of names) expect(text, `${d} names ${n}`).not.toContain(n);
      for (const l of lines) expect(text, d).not.toContain(l.slice(0, 60));
      expect(text, d).not.toMatch(/\d+ (?:MB|KB|files)\b/);
    }
  });
  it('asks for the best the agent can do today, and prescribes no way to draw a page', () => {
    const make = skills.find(([d]) => d === 'make-page')![1];
    expect(make).toMatch(/the best work you can do today/);
    for (const [d, text] of skills) expect(text, d).not.toMatch(/gradient|object-fit|100dvh|backdrop|parallax|font-family/);
  });
});

/*
 * see-it-play (owner 12-21): an agent sees its own page play in its own session, before it publishes, at no cost to
 * tiffin. The script plays a page on a phone screen as tiffin's sandbox would and writes a contact sheet.
 */
describe('the see-it-play skill', () => {
  const skill = readFileSync(new URL('skills/see-it-play/SKILL.md', root), 'utf8');
  it('runs its script in the session and names only tools the server lists', () => {
    expect(skill).toMatch(/scripts\/frames\.mjs/);
    for (const t of skill.matchAll(/`([a-z]+_[a-z_]+)[ `]/g)) expect(mcp, t[1]).toMatch(new RegExp(`name: '${t[1]}'`));
    expect(mcp).toMatch(/const INSTRUCTIONS = [^\n]*DIRECTIVES_TEXT/);
    expect(DIRECTIVES_TEXT).toMatch(/IF your session runs a browser \(Playwright\) -> play the page there yourself at 390x844/);
  });

  it('plays a page with the library hosts tiffin serves it with (12-22: one had been added on the server alone)', () => {
    const libs = [...readFileSync(new URL('skills/see-it-play/scripts/frames.mjs', root), 'utf8').match(/const LIBS = \[([^\]]*)\]/)![1]!.matchAll(/'([^']+)'/g)].map((m) => m[1]!);
    for (const h of SCRIPT_HOSTS) expect(libs).toContain(h);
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
  it.skipIf(!hasPlaywright)('gives the words on the screen alone, and how much of the screen changed since the second before', () => {
    // After cinetic-studio's "play the words alone" and its tempo review: the agent reads its words without the picture,
    // and sets the stillest second beside the liveliest. Both say where to look, never whether the page is good.
    const dir = mkdtempSync(join(tmpdir(), 'sip-'));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0;background:#123;color:#fff;font:28px sans-serif"><h1>Tide tables for Busan</h1><p style="display:none">hidden words</p><p style="position:absolute;top:2000px">below the fold</p><div id=b style="position:absolute;top:300px;width:120px;height:120px;background:#fc0"></div><script>var s=performance.now();(function f(){var t=Math.min(1,(performance.now()-s)/1000);document.getElementById("b").style.left=(t*240)+"px";if(t<1)requestAnimationFrame(f)})()</script></body>');
    const said = JSON.parse(execFileSync(process.execPath, [script, dir, '--at', '0.5,1.6,3', '--out', join(dir, 'out')], { encoding: 'utf8', timeout: 60_000 }).trim().split('\n').pop()!);
    const frames = said.frames as { at: number; words: string; moved: number | null }[];
    for (const f of frames) expect(f.words).toBe('Tide tables for Busan');
    expect(frames[0]!.moved).toBeNull();
    expect(frames[1]!.moved).toBeGreaterThan(0.02);
    expect(frames[2]!.moved).toBe(0);
    expect(said.stillest).toBe(3);
    expect(said.liveliest).toBe(1.6);
    expect(readFileSync(join(dir, 'out', 'words.txt'), 'utf8')).toBe('0.5 s: Tide tables for Busan\n1.6 s: Tide tables for Busan\n3 s: Tide tables for Busan\n');
  }, 90_000);
});
