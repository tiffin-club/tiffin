import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

const { AppRow } = (await import(/* @vite-ignore */ new URL('../web/src/Connections.tsx', import.meta.url).href)) as { AppRow: (p: Record<string, unknown>) => null };
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const noop = (): void => undefined;
const row = (on: boolean, asking: boolean): string => renderToStaticMarkup(createElement(AppRow, { app: { name: 'Claude', on }, asking, onFlip: noop, onAsk: noop, onDrop: noop }));

/*
 * An AI app a person connected through tiffin's MCP address has a row of its own in AI apps (P0-4, 2026-12-21): before,
 * #810 gave the server a switch and a disconnect, and nothing on screen reached them. The switch pauses it; the second
 * button ends its tokens, asked twice, as iOS asks before a row is deleted: the button grows into the word, red.
 */
describe('a connected AI app\'s row', () => {
  it('has a switch that says whether the app may act, and a button to disconnect it', () => {
    const html = row(true, false);
    expect(html).toMatch(/role="switch" aria-checked="true" aria-label="Claude"/);
    expect(html).toMatch(/aria-label="Disconnect Claude"/);
    expect(html).not.toMatch(/>Disconnect</);
    expect(row(false, false)).toMatch(/data-on="false"/);
  });
  it('says under its name what it was allowed, a word each; nothing where the server has not said', () => {
    const may = (m?: string[]): string => renderToStaticMarkup(createElement(AppRow, { app: { name: 'Claude', on: true, may: m }, asking: false, onFlip: noop, onAsk: noop, onDrop: noop }));
    expect(may(['journal', 'pages:create'])).toContain('<small>Add · Journal</small>');
    expect(may(['pages:create', 'pages:edit', 'pages:trash', 'datasets', 'journal', 'comments'])).toContain('<small>Full access</small>');
    expect(may([])).toContain('<small>View only</small>');
    expect(may()).not.toContain('<small>');
  });
  it('asks once more before it disconnects: the button becomes the red word', () => {
    const html = row(true, true);
    expect(html).toMatch(/data-asking="true"/);
    expect(html).toMatch(/class="tap drop"[^>]*>Disconnect</);
  });
  it('keeps its buttons 44 px or more, and its motion off when motion is reduced', () => {
    const rule = css.match(/\.drop \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/min-width: 44px/);
    expect(rule).toMatch(/height: 44px/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{[^}]*\.drop/);
  });
});
