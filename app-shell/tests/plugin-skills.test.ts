import { readdirSync, readFileSync } from 'node:fs';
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
