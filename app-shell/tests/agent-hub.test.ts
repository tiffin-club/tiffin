import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PAIRED } from '../src/connector/pair.js';

const web = (f: string): Promise<unknown> => import(/* @vite-ignore */ new URL('../web/src/' + f, import.meta.url).href);
const { Linkup, settings } = (await web('Linkup.tsx')) as { Linkup: () => null; settings: (url: string) => [string, string][] };
const { clock, PAIRS } = (await web('PasteAgent.tsx')) as { clock: (s: number) => string; PAIRS: string[] };
const { copySoon } = (await web('copy-soon.ts')) as { copySoon: (t: Promise<string>, clip: unknown) => Promise<boolean> };

/* Profile > AI apps (owner 2026-12-24): one tap and one paste for a chat, one setting for an editor. */
afterEach(() => vi.unstubAllGlobals());

describe('the agent hub', () => {
  it('opens on Chat, with the line\'s one button and what it lets an agent do', () => {
    vi.stubGlobal('location', { origin: 'https://staging.tiffin.club' });
    const html = renderToStaticMarkup(createElement(Linkup));
    expect(html).toMatch(/role="tab" aria-selected="true">Chat</);
    expect(html).toContain('Any other agent<small>Add · Edit · Comment</small>');
    expect(html).not.toContain('pair-line');
    // The apps that sign their person in with a tap come first.
    expect(html.indexOf('mcp-row')).toBeLessThan(html.indexOf('class="tap pair"'));
  });
  it('says what the server gives, no more and no less', () => expect(PAIRS).toEqual([...PAIRED]));
  it('gives Cursor the address, and Claude Desktop a program that carries it; no key in either', () => {
    const [[, cursor], [, desktop]] = settings('https://app.tiffin.club/mcp') as [[string, string], [string, string]];
    expect(JSON.parse(cursor)).toEqual({ mcpServers: { tiffin: { url: 'https://app.tiffin.club/mcp' } } });
    expect(JSON.parse(desktop)).toEqual({ mcpServers: { tiffin: { command: 'npx', args: ['-y', 'mcp-remote', 'https://app.tiffin.club/mcp'] } } });
  });
  it('counts down in minutes and seconds', () => expect([300, 61, 9, 0].map(clock)).toEqual(['5:00', '1:01', '0:09', '0:00']));
});

describe('a copy of what is still on its way', () => {
  it('is handed to the clipboard inside the tap, before the text has come', async () => {
    let come = (_: string): void => undefined;
    const text = new Promise<string>((r) => { come = r; }), write = vi.fn(async (items: { parts: Record<string, Promise<Blob>> }[]) => { await items[0]!.parts['text/plain']; });
    vi.stubGlobal('ClipboardItem', class { constructor(public parts: Record<string, Promise<Blob>>) {} });
    const done = copySoon(text, { write, writeText: vi.fn() });
    expect(write).toHaveBeenCalledTimes(1);
    come('line');
    expect(await done).toBe(true);
  });
  it('waits for the text where there is no such way, and says when nothing was copied', async () => {
    const writeText = vi.fn(async () => undefined);
    expect(await copySoon(Promise.resolve('line'), { writeText })).toBe(true);
    expect(writeText).toHaveBeenCalledWith('line');
    expect(await copySoon(Promise.resolve('x'), { writeText: async () => { throw new Error('no'); } })).toBe(false);
    expect(await copySoon(Promise.resolve('x'), undefined)).toBe(false);
  });
});
