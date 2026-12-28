import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

const { ToMineRow } = (await import(/* @vite-ignore */ new URL('../web/src/More.tsx', import.meta.url).href)) as { ToMineRow: (p: { onToMine: () => void }) => null };

/*
 * Owner 2026-12-22: a page one uploaded can be taken away from the Lounge itself. Delete there left the page on the stage and
 * in the Lounge's line, and said "Moved to Trash" even when refused. The taps themselves: tests/lounge-remove.e2e.mjs.
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const more = readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8');

describe('one\'s own page, taken away from the Lounge', () => {
  it('has a row that moves it back to Mine, armed on the first tap', () => {
    expect(renderToStaticMarkup(createElement(ToMineRow, { onToMine: () => undefined }))).toMatch(/Move to Mine<\/button>/);
    expect(more).toMatch(/export function ToMineRow[\s\S]*?reportTap\(armed\) === 'arm'/);
  });
  it('offers it where the page is in the Lounge, and Delete wherever the page was opened: whose it is, the server says', () => {
    expect(app).toMatch(/onToMine=\{\(tab === 'lounge' \|\| shows\) && inLounge && page\.id\.startsWith\('pg_'\) \?/);
    expect(app).toMatch(/onDelete=\{page\.id\.startsWith\('pg_'\) \?/);
  });
  it('says it is done only once the server has done it, and a refusal puts the page back', () => {
    expect(app).toMatch(/if \(!ok\) \{ setLounge\(was\.lounge\);[^\n]*That did not go through[^\n]*return; \}[\s\S]*?Moved to Trash/);
  });
});
