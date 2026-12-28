import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LATEST, newest, priceOf } from '../src/model/family.js';
import { costOf } from '../src/run/runs.js';

/*
 * The model portfolio: looking things up and browsing runs on the latest Haiku, which is cheap and good
 * enough at it; making a page runs on the latest Opus. When a family is updated, one line changes here and every call
 * follows. A model id written anywhere else is a call that will not follow.
 */
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(d + '/' + f).isDirectory() ? walk(d + '/' + f) : [d + '/' + f]));
const SRC = new URL('../src', import.meta.url).pathname;

describe('the model portfolio', () => {
  it('names the latest Haiku for lookups and the latest Opus for making', () => {
    expect(LATEST.haiku).toBe('claude-haiku-5-5');
    expect(LATEST.opus).toBe('claude-opus-5-5');
    // The middle family builds the page to the Opus's work order.
    expect(LATEST.sonnet).toBe('claude-sonnet-5-5');
  });

  it('is the only place a Claude model id is written', () => {
    const at = walk(SRC).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('/model/family.ts') && /claude-(opus|sonnet|haiku|fable)-\d/.test(readFileSync(f, 'utf8')));
    expect(at).toEqual([]);
  });

  it('prices a call by the family of the model that answered it', () => {
    expect(priceOf('claude-opus-5-5').in).toBe(4);
    expect(priceOf('claude-haiku-5-5').in).toBe(0.1);
    expect(priceOf('claude-sonnet-5-5')).toMatchObject({ in: 2, out: 10, cacheRead: 0.1, cacheWrite: 2.5 });
    expect(priceOf('claude-opus-5-5')).toMatchObject({ in: 4, out: 20, cacheRead: 0.2, cacheWrite: 5 });
    expect(priceOf('claude-haiku-5-5')).toMatchObject({ in: 0.1, out: 0.5, cacheRead: 0.01, cacheWrite: 0.125 });
    expect(priceOf('claude-haiku-6-0').in).toBe(0.1);
    expect(costOf('house', { text: 'x', model: 'claude-haiku-5-5', tokens: { in: 1_000_000, out: 1_000_000 } })).toBe(100_000 + 500_000);
    expect(costOf('house', { text: 'x', model: 'claude-opus-5-5', tokens: { in: 1_000_000, out: 0 } })).toBe(4_000_000);
    expect(costOf('house', { text: 'x', tokens: { in: 1_000_000, out: 0 } })).toBe(4_000_000);
  });

  it('picks the newest of a plan\'s models in a family: the highest version wins, whatever order they come in', () => {
    expect(newest(['gpt-5-mini', 'gpt-5.2-mini', 'gpt-5.1', 'gpt-5.1-mini'], /mini/)).toBe('gpt-5.2-mini');
    expect(newest(['luna-5', 'luna-6', 'gpt-5'], /luna/)).toBe('luna-6');
    expect(newest(['gpt-5'], /mini/)).toBeUndefined();
  });
});
