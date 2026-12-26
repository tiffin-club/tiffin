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
  const says = (app: object): string => renderToStaticMarkup(createElement(AppRow, { app: { name: 'Claude', on: true, ...app }, asking: false, onFlip: noop, onAsk: noop, onDrop: noop }));
  /* Owner 12-26: "연결은 되기는 한걸까 … 불분명 어떤 모델로". What it may do was all a row said; how a word gets to it, when it last came and what it runs on were nowhere. */
  it('says under its name how what they say gets to it, and when it last called', () => {
    const all = ['pages:create', 'pages:edit'];
    expect(says({ may: all })).toContain('<small>You open it</small>'); expect(says({ may: all })).not.toContain('data-live');
    expect(says({ may: all, hears: 'can' })).toContain('<small>You open it</small>');
    expect(says({ may: all, hears: 'on', at: Date.now() - 2 * 3_600_000 })).toMatch(/data-live=""[^]*<small>Hears you live<\/small>/);
    expect(says({ may: all, at: Date.now() - 2 * 3_600_000 })).toContain('<small>You open it · 2h ago</small>'); expect(says({ may: all, at: Date.now() })).toContain('You open it · just now');
    // It may send no page: there is nothing to say to it.
    expect(says({ may: ['journal'] })).toContain('<small>Journal</small>'); expect(says({ may: [] })).toContain('<small>View only</small>');
    expect(says({})).not.toContain('<small>');
  });
  it('says the model it last said it was, by its name, and nothing where it said none', () => {
    expect(says({ may: ['pages:edit'], runs: { model: 'claude-opus-5-6', thinking: 'medium', at: 1 } })).toContain('<small>Opus 5.6 · Medium</small>');
    expect(says({ may: ['pages:edit'], runs: { model: 'gpt-5.5', at: 1 } })).toContain('<small>GPT-5.5</small>'); expect(says({ may: ['pages:edit'] }).match(/<small>/g)).toHaveLength(1);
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
