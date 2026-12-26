import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MARKS } from '../src/connector/marks.js';
import { markFor } from '../web/src/agents.js';

/*
 * An agent is shown by its own mark wherever it is named (owner 2026-12-26): Muse and Pickle, which connect by themselves and
 * stand in no dial, were a letter over a work and the protocol's mark in the list of what is connected.
 */
describe('an agent wears its own mark', () => {
  it('Muse and Pickle do, whatever they add to their name', () => {
    for (const n of ['Muse', 'Meta Muse', 'muse']) expect(markFor(n), n).toBe(MARKS.muse);
    for (const n of ['Pickle', 'Pickle Tiffin Uploader']) expect(markFor(n), n).toBe(MARKS.pickle);
  });
  it('so do the ones of the dial, and Antigravity as the consent screen shows it', () => {
    expect([markFor('Claude'), markFor('ChatGPT'), markFor('Gemini'), markFor('Grok')]).toEqual([MARKS.claude, MARKS.openai, MARKS.gemini, MARKS.grok]);
    expect(markFor('Antigravity Tiffin Uploader')).toBe(MARKS.gemini);
  });
  it('a name that only holds the letters is somebody else', () => {
    for (const n of ['Museum guide', 'Picklebench', 'Datamuse', 'My script', '']) expect(markFor(n), n).toBeNull();
  });
  it('every place that names an agent asks the one table', () => {
    const src = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
    for (const f of ['AskTalk.tsx', 'Connections.tsx']) expect(src(f), f).toMatch(/markFor\(/);
    expect(src('Connections.tsx')).not.toMatch(/MARKS\./);
  });
  it('each is one ink in a 24 square, with nothing outside it', () => {
    for (const d of [MARKS.muse, MARKS.pickle]) {
      const at = d.match(/-?\d*\.?\d+/g)!.map(Number);
      expect(Math.min(...at)).toBeGreaterThanOrEqual(-2.5);
      expect(Math.max(...at)).toBeLessThanOrEqual(26.5);
      expect(d).toMatch(/^M[^a-z]*Z$/);
    }
  });
});
