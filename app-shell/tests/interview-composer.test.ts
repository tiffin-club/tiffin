import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-09: on the interview's connect sheet (Done, tiffin's MCP address) the chat input was gone. The curtain draws
 * its composer only for a step that has `ask` (Curtain.tsx), and the interview's model / app / plan steps had none, so
 * the person could not say a word until the talk moved on. Signed in, every step that waits on the person takes words.
 */
Object.assign(globalThis, { localStorage: { getItem: () => null }, matchMedia: () => ({ matches: false }) });
const { Curtain } = (await import(/* @vite-ignore */ new URL('../web/src/Curtain.tsx', import.meta.url).href)) as { Curtain: unknown };
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

/** The source of one step of the talk in App.tsx, up to the next step. */
const stepSource = (key: string): string => {
  const start = app.indexOf(`\n      ${key}: {`);
  expect(start, `step ${key} exists`).toBeGreaterThan(-1);
  const rest = app.slice(start + 1);
  const next = rest.slice(1).search(/\n {6}['a-z][-'a-z]*: \{/);
  return next < 0 ? rest : rest.slice(0, next + 1);
};

const none = () => undefined;
const render = (ask?: string): string => renderToStaticMarkup(createElement(Curtain as never, {
  state: 'open', turns: [{ step: 'app' }],
  steps: { app: { lines: ['Add me to it.'], choices: [{ label: 'Done', kind: 'solid', go: 'ready' }], ...(ask ? { ask } : {}) } },
  onState: none, onAnswer: none, onBack: none, onBottom: none, onApps: none, onRefuse: none, onOpen: none, onStop: none,
} as never));

describe('the interview takes words at every step that waits on the person', () => {
  it('the curtain draws the input beside Done when the step asks, and not when it does not', () => {
    expect(render('Say more')).toContain('compose-wrap');
    expect(render()).not.toContain('compose-wrap');
  });
  it('model, app (the MCP sheet) and plan each ask', () => {
    for (const key of ['model', 'app', 'plan']) expect(stepSource(key), key).toMatch(/\bask: '/);
  });
});
