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
    for (const k of ['hermes', 'hermes-wake', 'hermes-lost']) expect(app.match(new RegExp(`'?${k}'?: \\{ [^\\n]*`))?.[0], k).toContain('<HermesMark size={36} />');
    expect(pf).toContain('<HermesMark size={36} />');
    expect(pf).toContain('icon={<HermesMark size={22} />}');
  });
  it('heads the agent’s bubbles as a round picture, not a tile under the buttons', () => {
    const app = src('App.tsx'), css = src('styles.css');
    for (const k of ['hermes', 'hermes-wake', 'hermes-lost']) expect(app.match(new RegExp(`'?${k}'?: \\{ [^\\n]*`))?.[0], k).toMatch(/lead: <HermesMark/);
    expect(src('Curtain.tsx')).toMatch(/\{lead\}/);
    expect(css).toMatch(/\.from-agent \.hermes-mark \{[^}]*border-radius: 9999px; overflow: hidden/);
  });
  it('has Copy and Later 8px under the line they act on', () => {
    expect(src('styles.css')).toMatch(/\.from-agent \+ \.choices \{ margin-top: -4px; \}/);
  });
});
