import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { transformSync } from 'esbuild';

const SRC = new URL('../src/', import.meta.url).pathname;
const sources = (dir: string, kind = /\.ts$/): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? sources(p, kind) : kind.test(f) && !f.endsWith('.d.ts') ? [p] : []; });
/** A source file as it runs: its strings, without its comments. */
const running = (path: string): string => transformSync(readFileSync(path, 'utf8'), { loader: 'ts', minifyWhitespace: true, legalComments: 'none' }).code;
const all = sources(SRC).map((p) => [p.slice(SRC.length), running(p)] as const);

describe('one way to a model', () => {
  it('only ask calls a rail', () => {
    // A run's meter (run/runs.ts) is itself a rail: it passes on the call ask dressed, and writes what it cost.
    expect(all.filter(([, code]) => /\.chat\(/.test(code)).map(([p]) => p)).toEqual(['model/ask.ts', 'run/runs.ts']);
  });
  it('a provider\'s address is written only in a rail', () => {
    // The consent screen names, as data, the hosts known AI apps' answers go back to (S1, 12-21); it never calls them.
    // A translation is no agent's call: no tools, no talk, nothing of a person, and each string of its answer is checked before it is
    // kept (src/tongue/translate.ts). It is in the core, which holds no rail (tests/core.test.ts).
    const wires = all.filter(([p, code]) => !p.startsWith('model/rails/') && p !== 'connector/consent.ts' && /openrouter\.ai|generativelanguage\.googleapis\.com|api\.anthropic\.com|api\.openai\.com|chatgpt\.com/.test(code));
    expect(wires.map(([p]) => p)).toEqual(['tongue/translate.ts']);
  });
});

describe('what a visitor is served stands alone', () => {
  it('no string the server sends names Campsite', () => {
    const named = all.filter(([, code]) => /campsite/i.test(code)).map(([p]) => p);
    expect(named).toEqual([]);
    expect(readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8').replace(/\/\/[^\n]*/g, '')).not.toMatch(/campsite/i);
    const web = sources(new URL('../web/src/', import.meta.url).pathname, /\.(tsx?|css)$/);
    expect(web.length).toBeGreaterThan(5);
    expect(web.filter((p) => /campsite/i.test(readFileSync(p, 'utf8').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')))).toEqual([]);
  });
});
