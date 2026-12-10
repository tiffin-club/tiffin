import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('Hermes Agent’s picture', () => {
  it('is the file the app serves, and the mark points at it', () => {
    expect(existsSync(new URL('../web/public/hermes.png', import.meta.url))).toBe(true);
    expect(src('HermesMark.tsx')).toContain('src="/hermes.png"');
  });
  it('is served by the worker (a file the worker does not list is a broken picture)', () => {
    expect(readFileSync(new URL('../src/worker.ts', import.meta.url), 'utf8')).toMatch(/const MARKS = new Set\([^)]*'\/hermes\.png'/);
  });
  it('is on the connect steps and in the profile', () => {
    const app = src('App.tsx'), pf = src('Profile.tsx');
    for (const k of ['hermes', 'hermes-wake', 'hermes-lost']) expect(app.match(new RegExp(`'?${k}'?: \\{ [^\\n]*`))?.[0], k).toContain('command:');
    expect(src('Curtain.tsx')).toContain('<HermesMark size={32} />');
    expect(pf).toContain('<HermesMark size={36} />');
    expect(pf).toContain('icon={<HermesMark size={22} />}');
  });
  it('sits in the card of the line to run, round, with the copy tap in the card and no tile under the buttons', () => {
    const cur = src('Curtain.tsx'), css = src('styles.css');
    expect(cur).toMatch(/<HermesMark size=\{32\} \/>\s*<code>\{text\}<\/code>\s*<button className="cmd-copy/);
    expect(css).toMatch(/\.cmd \.hermes-mark \{[^}]*border-radius: 9999px; overflow: hidden/);
    expect(css).toMatch(/:root:not\(\[data-look='light'\]\) \.cmd \.hermes-mark \{ filter: invert\(1\); \}/);
  });
  it('has the taps an agent offers 8px under the line they act on', () => {
    expect(src('styles.css')).toMatch(/\.from-agent \+ \.choices \{ margin-top: -4px; \}/);
  });
});
