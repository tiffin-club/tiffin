import { describe, expect, it } from 'vitest';
import { madeByLine } from '../web/src/madeby.js';
import { madeWith, modelName } from '../web/src/modelname.js';

/*
 * How a page's Details name a model (owner 2026-12-22). On staging one model read as "claude-opus-5-6" on one page and
 * "Claude Opus 5.6" on the next, each as its agent had typed it.
 */
describe('a model is named as its provider names it', () => {
  it.each([
    // As reported on staging, 12-22.
    ['claude-opus-5-6', 'Claude Opus 5.6'], ['Claude Opus 5.6', 'Claude Opus 5.6'], ['claude-opus-5-5', 'Claude Opus 5.5'],
    // The same model, as other clients and hosts write it.
    ['claude-opus-5-6[1m]', 'Claude Opus 5.6'], ['Claude Opus 5.6 (1M context)', 'Claude Opus 5.6'], ['claude-opus-5-6-20261015', 'Claude Opus 5.6'],
    ['anthropic/claude-opus-5.6', 'Claude Opus 5.6'], ['us.anthropic.claude-opus-5-6-20261015-v1:0', 'Claude Opus 5.6'], ['claude-opus-5-6@20261015', 'Claude Opus 5.6'],
    ['claude-3-5-sonnet-latest', 'Claude 3.5 Sonnet'], ['claude-fable-5', 'Claude Fable 5'],
    ['gpt-5', 'GPT-5'], ['gpt-5.2-codex', 'GPT-5.2-Codex'], ['gpt-5-mini-2026-08-07', 'GPT-5 mini'], ['gpt-4o', 'GPT-4o'], ['openai/gpt-5.2-pro', 'GPT-5.2 Pro'],
    ['gemini-2.5-flash', 'Gemini 2.5 Flash'], ['models/gemini-3-pro-preview', 'Gemini 3 Pro Preview'], ['x-ai/grok-4-fast:free', 'Grok 4 Fast'],
  ])('%s is %s', (said, name) => expect(modelName(said)).toBe(name));
  it('shows a name it does not know as its agent said it', () => {
    expect(modelName('glm-5.2')).toBe('glm-5.2');
    expect(modelName('My Own Model 2')).toBe('My Own Model 2');
  });
  it('takes the app\'s own name, or none, for no model', () => {
    for (const said of ['Claude', 'ChatGPT', 'gpt', 'unknown', '', '[1m]']) expect(modelName(said)).toBeNull();
    expect(madeWith(['Claude'])).toEqual([]);
  });
  it('names one model once, however it was written, and the one that made the page first', () => {
    expect(madeWith(['claude-opus-5-6', 'Claude Opus 5.6', 'gpt-5'])).toEqual(['Claude Opus 5.6', 'GPT-5']);
  });
});

it('its owner\'s menu names it so too', () => {
  expect(madeByLine({ source: 'Claude', models: ['claude-opus-5-6'], costUsd: null, listUsd: null, ms: null, reported: true, at: 0 })).toMatch(/^Made by Claude · Claude Opus 5\.6 · /);
});

/* Owner 2026-12-24: the model and the thinking level, said together on the work. */
describe('a model with its thinking level', () => {
  it('reads as one line a model, with the levels said for it', () => {
    expect(madeWith(['claude-opus-5-6', 'gpt-5'], ['xhigh', 'medium'])).toEqual(['Claude Opus 5.6 · Thinking Extra high', 'GPT-5 · Thinking Medium']);
    expect(madeWith(['claude-opus-5-6', 'Claude Opus 5.6'], ['high', 'low'])).toEqual(['Claude Opus 5.6 · Thinking High, Low']);
    expect(madeWith(['unknown'], ['unknown'])).toEqual([]);
    expect(madeWith(['gpt-5'], ['unknown'])).toEqual(['GPT-5']);
    expect(madeWith(['gpt-5'], [null])).toEqual(['GPT-5']);
  });
});
