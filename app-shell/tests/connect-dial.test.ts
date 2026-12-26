import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * The connection screen is the turning dial again (owner 2026-12-20: "예전의 가로로 돌아가던 그 그림이 더 좋은듯함"):
 * the agents' marks on an endless ring that turns by itself, a tap lifts one, a second tap opens it, and tiffin's address under it.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('the curtain shows the dial of agents', () => {
  it('holds the dial, signed out and signed in, and no longer the list', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/hello: \{ lines: \[\], choices: signIn, body: <Connect \/> \}/);
    // Signed in, the line to paste to any agent stands over it (paste-agent.test.ts); signed out there is only the dial.
    expect(app).toMatch(/home: \{ lines: \[\], body: me\?\.person && !noLine \? <PasteAgent on=\{curtain === 'open' && !profile\}><Connect \/><\/PasteAgent> : <Connect \/> \}/);
    expect(app).not.toMatch(/<Agents \/>/);
  });
  it('turns on its own, and a finger spins it', () => {
    const c = read('Connect.tsx');
    expect(c).toMatch(/className="mcp-row"/);
    expect(c).toMatch(/pos\.current \+= dt \* \.028/);
    expect(c).toMatch(/prefers-reduced-motion: reduce/);
  });
  it('keeps the dot of a connected app at its mark, whatever the size of the mark', () => {
    const css = read('styles.css');
    for (const s of ['on', 'stale']) expect(css).toMatch(new RegExp(`\\.mcp-icon\\[data-${s}='true'\\]::after \\{[^}]*right: calc\\(50% - var\\(--mark\\)[^}]*top: calc\\(50% - var\\(--mark\\)`));
    expect(css).toMatch(/\.mcp-app > svg \{ width: var\(--mark\); height: var\(--mark\); \}/);
  });
});
