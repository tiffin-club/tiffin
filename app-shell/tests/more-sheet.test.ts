import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const more = readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8');

describe('the More sheet is reached and left like a sheet (outside review 12-11)', () => {
  it('Focus\'s ⋯ is named for what it opens, not for one of its rows', () => {
    expect(app).toMatch(/className="focus-more tap" type="button" aria-label="More"/);
  });
  it('Escape closes the sheet, and only the sheet: the talk under it stays as it was', () => {
    expect(more).toMatch(/e\.key === 'Escape'\) \{ e\.stopPropagation\(\); onClose\(\); \}/);
    expect(more).toMatch(/addEventListener\('keydown', key, true\)/);
  });
});
