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

  it('names ManimGX for a scene in mathematics, physics or 3D, rendered here at the phone\'s ratio and carried as the page\'s own file', () => {
    // Owner 12-21 (github.com/academa-labs/manimgx): a 7 s portrait scene rendered in 6 s on a CPU, 95 KB, played in a page.
    expect(skill).toContain('uv tool install --python 3.14\n   manimgx');
    expect(skill).toMatch(/-r 1080x1920/);
    expect(skill).toContain('https://manimgx.academa.ai/llms.txt');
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
  it.skipIf(!hasPlaywright)('shows a page whose clock is sought at the very second asked, and held there', () => {
    // 12-21: asked for 2, 5 and 9 s of a tk.scrub page, it shot 4.19, 7.98 and 12.99: sought, then played on while it waited.
    const dir = mkdtempSync(join(tmpdir(), 'sip-'));
    writeFileSync(join(dir, 'kit.js'), readFileSync(new URL('../web/public/assets/tiffin-kit.js', import.meta.url)));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0;background:#123;color:#fff;font:60px sans-serif"><b id=x></b><script src="kit.js"></script><script>tk.scrub(20,function(t){x.textContent=t.toFixed(2)})</script></body>');
    const said = JSON.parse(execFileSync(process.execPath, [script, dir, '--at', '2,5,9', '--out', join(dir, 'out')], { encoding: 'utf8', timeout: 60_000 }).trim().split('\n').pop()!);
    expect(said.frames.map((f: { words: string }) => f.words)).toEqual(['2.00', '5.00', '9.00']);
  }, 90_000);
  it.skipIf(!hasPlaywright)('shoots the page under the finger, where direct-3d\'s hand swings the camera, and leaves tiffin its own arrows', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sip-'));
    writeFileSync(join(dir, 'shots.js'), readFileSync(new URL('skills/direct-3d/scripts/shots.js', root)));
    // The bar is as far from the left as the camera is swung; the words say whether an arrow was kept from tiffin.
    writeFileSync(join(dir, 'index.html'), `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0;background:#123;color:#fff;font:30px sans-serif"><canvas id=c style="display:block;width:100%;height:80vh"></canvas><b id=x></b><script type=module>
      import { hand, play } from './shots.js';
      const swing = hand(c), kept = (o) => !dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true, ...o }));
      const said = [kept({}), kept({ ctrlKey: true })]; document.documentElement.setAttribute('data-tf-stage', ''); said.push(kept({})); document.documentElement.removeAttribute('data-tf-stage');
      dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' })); x.textContent = said.join(' ');
      const g = c.getContext('2d'); play(4, () => { const [yaw] = swing(); g.clearRect(0, 0, 300, 150); g.fillStyle = '#fc0'; g.fillRect(140 + yaw * 100, 0, 20, 150); });
    </script></body>`);
    const said = JSON.parse(execFileSync(process.execPath, [script, dir, '--at', '3', '--touch', '--out', join(dir, 'out')], { encoding: 'utf8', timeout: 60_000 }).trim().split('\n').pop()!);
    expect(said.thrown).toEqual([]);
    expect(said.frames[0].words).toBe('true false false');
    expect(said.frames.map((f: { at: number | string }) => f.at)).toEqual([3, 'finger down', 'after a drag']);
    const shot = (n: string) => readFileSync(join(dir, 'out', n));
    expect(shot('page-touching.png').equals(shot('page-3s.png'))).toBe(false);
  }, 90_000);
});
