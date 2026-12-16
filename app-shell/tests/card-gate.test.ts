import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

const { MakingCard } = (await import(/* @vite-ignore */ new URL('../web/src/Curtain.tsx', import.meta.url).href)) as { MakingCard: (p: Record<string, unknown>) => null };
const noop = (): void => undefined;

/*
 * Staging 12-16 (390 by 844): the gate line stood in the made card's right column beside the time and the cost, and at
 * "G2–G5 not checked" it pressed the title to one word a line ("This / Week's / Moon"). It goes under the title,
 * one line that ends in an ellipsis where it is long, as the card's other lines do.
 */
describe('the gate line on a made card', () => {
  const made = { id: 'pg_1', title: "This Week's Moon", color: '#123', link: 'https://staging.tiffin.club/?p=pg_1', took: 128_000, cost: 0.47 };
  const steps = [{ step: 'gate', v: { g1: 'pass', g2: 'unchecked', g3: 'unchecked', g4: 'unchecked', g5: 'unchecked' } }];
  const html = renderToStaticMarkup(createElement(MakingCard, { making: { id: 1, from: 0, steps, made }, onOpen: noop, onStop: noop, onAgain: noop }));
  it('stands under the title, with the card\'s other lines', () => {
    const text = html.split('<span class="made-text">')[1]!.split('<span class="took">')[0]!;
    expect(text).toContain('<span class="gate tab">G2–G5 not checked</span>');
  });
  it('is not in the column of the time and the cost', () => {
    expect(html).not.toMatch(/<span class="took">[^]*class="gate/);
  });
});
