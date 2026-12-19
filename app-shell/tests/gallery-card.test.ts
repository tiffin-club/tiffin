import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardLook } from '../web/src/badge.js';

/* A Mine card shows its page's picture where the page has one (iPhone, 12-13: two cards were a blank tint with a title). */
describe('a Mine card', () => {
  it('shows the page\'s picture whole, with no dark fall laid over it', () => {
    const s = cardLook({ color: '#1b2a4a', cover: '/play/pg_a/assets/web-1.jpg' }) as Record<string, string>;
    expect(s.backgroundImage).toBe('url("/play/pg_a/assets/web-1.jpg")');
  });
  /* The picture is the page's shot and carries its own words: a title laid over it crossed them (staging 12-19, 1440 by 900). */
  it('names its page under the card, never over the picture', () => {
    const g = readFileSync(new URL('../web/src/Gallery.tsx', import.meta.url), 'utf8');
    expect(g).toMatch(/className="card tap"[\s\S]{0,300}?\} \/>\s*<span className="card-name">\{p\.title\}<\/span>/);
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.card-name \{[^}]*-webkit-line-clamp: 2/);
  });
  it('is its page\'s tint where the page has no picture', () => {
    const s = cardLook({ color: '#1b2a4a' }) as Record<string, string>;
    expect(s.backgroundImage).toBeUndefined();
    expect(s['--tint']).toBe('#1b2a4a');
  });
});
