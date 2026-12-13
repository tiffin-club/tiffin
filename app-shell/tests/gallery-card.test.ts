import { describe, expect, it } from 'vitest';
import { cardLook } from '../web/src/Gallery.js';

/* A Mine card shows its page's picture where the page has one (iPhone, 12-13: two cards were a blank tint with a title). */
describe('a Mine card', () => {
  it('shows the page\'s picture behind its title, and white words over it', () => {
    const s = cardLook({ color: '#1b2a4a', cover: '/play/pg_a/assets/web-1.jpg' }) as Record<string, string>;
    expect(s.backgroundImage).toContain('url("/play/pg_a/assets/web-1.jpg")');
    expect(s['--ink-on']).toBe('#fff');
  });
  it('is its page\'s tint where the page has no picture', () => {
    const s = cardLook({ color: '#1b2a4a' }) as Record<string, string>;
    expect(s.backgroundImage).toBeUndefined();
    expect(s['--tint']).toBe('#1b2a4a');
  });
});
