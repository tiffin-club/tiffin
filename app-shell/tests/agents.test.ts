import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { agentsOf, tapOf } from '../web/src/agents.js';

/*
 * The curtain is the connection screen (owner 2026-12-19, PRODUCT.md "No agent of our own"): every agent a person can
 * connect, each with whether it is connected, in one fixed order, and one tap to connect the ones that are not.
 */
const KNOWN = ['claude', 'chatgpt', 'gemini', 'grok'];

describe('the connection screen', () => {
  it('lists every agent, in one fixed order, none connected when nothing is', () => {
    const rows = agentsOf([], false);
    expect(rows.map((r) => r.id)).toEqual(KNOWN);
    expect(rows.every((r) => r.state === 'off')).toBe(true);
  });
  it('marks an agent connected when one of its apps is live, and one to mend when it is there but not live', () => {
    const rows = agentsOf([{ name: 'Claude', live: true }, { name: 'ChatGPT connector', live: false }], false);
    expect(rows.find((r) => r.id === 'claude')?.state).toBe('on');
    expect(rows.find((r) => r.id === 'chatgpt')?.state).toBe('fix');
    expect(rows.find((r) => r.id === 'gemini')?.state).toBe('off');
  });
  it('keeps the order whatever is connected: the state is the row’s mark, never its place', () => {
    expect(agentsOf([{ name: 'Grok', live: true }], false).map((r) => r.id)).toEqual(KNOWN);
  });
  it('shows a Hermes only once it is seated: it connects from its own machine, not by a tap here', () => {
    expect(agentsOf([], false).some((r) => r.id === 'hermes')).toBe(false);
    expect(agentsOf([], true).at(-1)).toEqual({ id: 'hermes', name: 'Hermes', state: 'on' });
  });
  it('offers no row for what served tiffin’s own agent (a Google account read, a ChatGPT plan to run on)', () => {
    const ids = agentsOf([{ name: 'Google', live: true }], true).map((r) => r.id);
    expect(ids).not.toContain('google');
    expect(ids).not.toContain('plan');
  });
  it('connects in one tap: a row not connected opens its add page with the address, a connected one opens a chat', () => {
    expect(tapOf({ id: 'claude', state: 'off' }, 'https://staging.tiffin.club/mcp')).toEqual({
      open: 'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=tiffin&connectorUrl=' + encodeURIComponent('https://staging.tiffin.club/mcp'), copy: null,
    });
    // Gemini's own add window, filled in: its home page, where it used to open, says nothing of a connector.
    expect(tapOf({ id: 'gemini', state: 'off' }, 'https://staging.tiffin.club/mcp')).toEqual({
      open: 'https://gemini.google.com/customize/connectors?mcp_url=' + encodeURIComponent('https://staging.tiffin.club/mcp'), copy: null,
    });
    expect(tapOf({ id: 'gemini', state: 'on' }, 'https://x/mcp')).toEqual({ open: 'https://gemini.google.com/app', copy: null });
    expect(tapOf({ id: 'grok', state: 'fix' }, 'https://x/mcp')).toEqual({ open: 'https://grok.com/connectors', copy: 'https://x/mcp' });
    expect(tapOf({ id: 'chatgpt', state: 'on' }, 'https://x/mcp')).toEqual({ open: 'https://chatgpt.com/', copy: null });
    expect(tapOf({ id: 'hermes', state: 'on' }, 'https://x/mcp')).toBeNull();
  });
  // The sentence was copied for the person to paste, and asked for a page made from a store: make_tiffin is on hold
  // (src/connector/mcp.ts), so Claude had no tool for it. It stands in Claude's own composer now, theirs to finish.
  it('opens a connected Claude with the first words written, for what tiffin takes today: a page the agent makes', () => {
    const open = new URL(tapOf({ id: 'claude', state: 'on' }, 'https://x/mcp')!.open);
    expect(open.origin + open.pathname).toBe('https://claude.ai/new');
    expect(open.searchParams.get('q')).toBe('Make a page and put it on tiffin: ');
    // The dial is the one that opens an app; AI apps shows it, and opens none of its own (12-24).
    const src = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
    expect(src('Connect.tsx')).toMatch(/a\.chat/);
    expect(src('Linkup.tsx')).toMatch(/<Connect \/>/);
    for (const f of ['Connect.tsx', 'Linkup.tsx']) expect(src(f)).not.toMatch(/from this store|\bASK\b/);
  });
});
