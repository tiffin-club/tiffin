import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MakingCard } from '../web/src/Curtain.js';

const W = [{ id: 'pg_unseenaaaaaaa', title: 'Daily crossword', tiffin: 'Word games', color: '#223344' }];
const draw = (making: Parameters<typeof MakingCard>[0]['making']) => renderToStaticMarkup(createElement(MakingCard, { making, onOpen: () => undefined, onStop: () => undefined, onAgain: () => undefined }));

describe('the card of a page being made', () => {
  it('has the pages to look at under it, each a way to open that page', () => {
    const html = draw({ id: 1, from: Date.now(), steps: [], meanwhile: W });
    expect(html).toContain('Daily crossword');
    expect(html).toContain('Word games');
    expect(html).toContain('href="/play/pg_unseenaaaaaaa"');
  });
  it('has none once the page is made, or if it failed', () => {
    const made = { id: 'pg_x', title: 'Ramen', color: '#000', link: 'https://t.club/p', took: 1000 };
    expect(draw({ id: 1, from: 1, steps: [], meanwhile: W, made })).not.toContain('Daily crossword');
    expect(draw({ id: 1, from: 1, steps: [], meanwhile: W, failed: 'It did not come.' })).not.toContain('Daily crossword');
  });
  it('says nothing in words about what they are: the card is the offer', () => {
    expect(draw({ id: 1, from: Date.now(), steps: [], meanwhile: W }).replace(/<[^>]*>/g, ' ')).not.toMatch(/meanwhile|while you wait|look around|둘러/i);
  });
});

describe('a failed card offers its way back', () => {
  it('shows Try again once the server holds the run, and not before', () => {
    expect(draw({ id: 1, from: 1, run: 'run_x', steps: [], failed: 'It did not come.' })).toContain('>Try again<');
    expect(draw({ id: 1, from: 1, steps: [], failed: 'It did not come.' })).not.toContain('Try again');
    expect(draw({ id: 1, from: 1, run: 'run_x', steps: [] })).not.toContain('Try again');
  });
});
