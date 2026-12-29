import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { forgetGiven, givenOf, keepGiven } from '../web/src/given.js';

/* The pictures given with words that are not sent yet (web/src/given.ts). In a browser that keeps them: tests/draft.e2e.mjs. */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
describe('what is given with the words', () => {
  it('is nothing, and stops nothing, in a browser that keeps nothing', async () => {
    await keepGiven('pg_aaaaaaaaaaaa', [new File(['x'], 'shore.png', { type: 'image/png' })]); await forgetGiven();
    expect(await givenOf('pg_aaaaaaaaaaaa')).toEqual([]);
  });
  it('goes with the words through the sign-in, and the words do not go without it', () => {
    expect(app).toMatch(/holdAsk\(sessionStorage, \{[^}]*files: files\.length/);
    expect(app).toMatch(/files\.length < \(h\.files \?\? 0\) \? null : await api\.ask\(h\.page, h\.words, h\.key, null, null, null, files\)/);
  });
  it('goes as they sign out and with their data', () => {
    expect(app).toMatch(/onLogout=\{[^\n]*forgetGiven\(\)/); expect(app).toMatch(/onDelete=\{[^\n]*forgetGiven\(\)/);
  });
});
