import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('Hermes Agent’s picture', () => {
  it('is the file the app serves, and the mark points at it', () => {
    expect(existsSync(new URL('../web/public/hermes.png', import.meta.url))).toBe(true);
    expect(src('HermesMark.tsx')).toContain('src="/hermes.png"');
  });
  it('is on the connect steps and in the profile', () => {
    const app = src('App.tsx'), pf = src('Profile.tsx');
    for (const k of ['hermes', 'hermes-wake', 'hermes-lost']) expect(app.match(new RegExp(`'?${k}'?: \\{ [^\\n]*`))?.[0], k).toContain('<HermesMark />');
    expect(pf).toContain('<HermesMark size={72} />');
    expect(pf).toContain('icon={<HermesMark size={22} />}');
  });
});
