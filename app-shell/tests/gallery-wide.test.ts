import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Mine's gallery lays its cards in the stage's own shape, so a page folds back into its card (Gallery.tsx). On a phone that
 * is two columns of tall cards. On a desktop the stage is wide and short, and at 150 px a column the cards came eight across,
 * about 100 px tall, and a title of four lines did not fit. From a tablet's width up a column is at least 240 px.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('Mine’s gallery on a wide screen', () => {
  it('keeps two columns on a phone', () => {
    expect(css).toMatch(/^\.gallery \{[^}]*grid-template-columns: repeat\(auto-fill, minmax\(150px, 1fr\)\)/m);
  });
  it('gives each card at least 240 px from 720 px up, so a 1440 by 900 stage holds five or six, each tall enough for its title', () => {
    expect(css).toMatch(/@media \(min-width: 720px\) \{ \.gallery \{ grid-template-columns: repeat\(auto-fill, minmax\(240px, 1fr\)\); gap: 16px; \} \}/);
    const cols = Math.floor((1440 - 32 + 16) / (240 + 16)), w = (1440 - 32 - 16 * (cols - 1)) / cols, h = w / (1440 / (900 - 56));
    expect(cols).toBeGreaterThanOrEqual(5);
    expect(h).toBeGreaterThanOrEqual(28 + 4 * 20);
  });
});
