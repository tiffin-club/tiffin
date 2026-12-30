import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = (start: string): string => css.split('\n').find((l) => l.startsWith(start)) ?? '';

/* A short screen scrolls the drawer's pictures under its foot: the fans stand at z-index 3, and + New stays over them. A maker's
   work said in two parts has the second on its own line wherever the page lays it. */
describe('nothing runs into what is pressed or read', () => {
  it('keeps the drawer foot over its pictures', () => {
    expect(rule('.drawer-foot {')).toMatch(/z-index: 4/);
  });
  it('lays a title\'s second part on its own line all over a maker\'s page', () => {
    expect(rule('.maker .card-rest {')).toMatch(/display: block/);
  });
});
