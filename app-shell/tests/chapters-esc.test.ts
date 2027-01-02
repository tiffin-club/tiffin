import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Escape on the chapters sheet closes the sheet alone; Focus under it stays (audit 12-21: it closed both).
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const sheet = readFileSync(new URL('../web/src/ChapterSheet.tsx', import.meta.url), 'utf8');
const grid = readFileSync(new URL('../web/src/CoverGrid.tsx', import.meta.url), 'utf8');

describe('chapters sheet and Escape', () => {
  it('counts the chapters sheet as a sheet over Focus', () => {
    expect(app).toMatch(/sheet\.current = [^;]*sheetOf;/);
  });
  it('lets Focus leave on Escape only when no sheet is over it', () => {
    expect(app).toMatch(/e\.key === 'Escape' && !sheet\.current/);
  });
  it('closes the sheet itself on Escape', () => {
    expect(sheet).toMatch(/awake here onBack=\{onClose\}/);
    expect(grid).toMatch(/e\.key === 'Escape'\) \{ e\.stopImmediatePropagation\(\); \(inner\.current \?\? back\.current\)\(\);/);
  });
});
