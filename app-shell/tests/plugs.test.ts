import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { curtainTurns, plugOf, tapOf } from '../web/src/plugs.js';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the curtain is the connection screen (owner 12-19)', () => {
  it('reads each agent as connected, gone quiet, or never connected', () => {
    expect(plugOf(/claude/i, [{ name: 'Claude', live: true }])).toBe('on');
    expect(plugOf(/claude/i, [{ name: 'Claude', live: false }])).toBe('fix');
    expect(plugOf(/claude/i, [{ name: 'ChatGPT', live: true }])).toBe('off');
    expect(plugOf(/claude/i, [])).toBe('off');
  });

  it('connects in one tap: the agent opens where it connects, with the address copied where it cannot take it from a link', () => {
    const claude = { add: (u: string) => 'https://a.test/add?u=' + u, chat: 'https://a.test/new' };
    const other = { ...claude, copy: true };
    expect(tapOf(claude, 'off', 'https://x/mcp')).toEqual({ open: 'https://a.test/add?u=https://x/mcp' });
    expect(tapOf(other, 'fix', 'https://x/mcp')).toEqual({ open: 'https://a.test/add?u=https://x/mcp', copy: 'https://x/mcp' });
    expect(tapOf(other, 'on', 'https://x/mcp')).toEqual({ open: 'https://a.test/new' });
  });

  it('shows the account steps while one is being made, and else only the connection screen, whatever the talk held', () => {
    expect(curtainTurns([{ step: 'hello' }, { step: 'born', answer: '1990' }, { step: 'agree' }])).toEqual([{ step: 'hello' }, { step: 'born', answer: '1990' }, { step: 'agree' }]);
    expect(curtainTurns([{ step: 'home' }, { step: 'talk' }])).toEqual([{ step: 'connect' }]);
    expect(curtainTurns([{ step: 'talk' }, { step: 'hello' }])).toEqual([{ step: 'hello' }]);
    expect(curtainTurns([])).toEqual([{ step: 'connect' }]);
  });

  it('the header opens it, and no talk is left: no composer, no greeting, no agent leaning in', () => {
    const app = read('../web/src/App.tsx'), curtain = read('../web/src/Curtain.tsx'), header = read('../web/src/Header.tsx');
    expect(header).toMatch(/aria-label="Connect an agent"/);
    expect(header).not.toMatch(/Talk to your tiffin agent/);
    expect(curtain).not.toMatch(/<Composer/);
    expect(app).toMatch(/connect: \{ lines: \[\], body: <Plugs \/> \}/);
    expect(app).not.toMatch(/begin\('home'\)/);
    expect(app).not.toMatch(/LEAN_IN/);
    expect(app).not.toMatch(/api\.hermesLines/);
    expect(app).toMatch(/turns=\{curtainTurns\(turns\)\}/);
    expect(app).not.toMatch(/api\.talk\(\[\], \[\], undefined, open, 'tiffin'\)/);
  });

  it('signed out, the same screen shows, with the way to sign in', () => {
    const app = read('../web/src/App.tsx');
    expect(app).toMatch(/hello: \{ lines: \[\], body: <Plugs \/>, choices: \[\.\.\.signIn\] \}/);
  });
});

describe('beside the stage (tablet and computer)', () => {
  it('the docked lip, with the connect mark, is the one way in: the header\'s connect button steps aside there', () => {
    const css = read('../web/src/styles.css');
    expect(css).toMatch(/html\[data-posture='medium'\] \.header \[aria-label='Connect an agent'\], html\[data-posture='expanded'\] \.header \[aria-label='Connect an agent'\] \{ display: none; \}/);
    expect(css).not.toMatch(/data-lit/);
  });
});
