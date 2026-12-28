import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const rail = readFileSync(new URL('../web/src/Rail.tsx', import.meta.url), 'utf8');
const more = readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8');

/*
 * Focus's actions are the icon rail again (owner 2026-12-20, a screenshot of the eleven-row menu over the page: "미친듯이 길고
 * 보기 않좋음 이전의 직관적인 레일 이 좋은 이유인듯"). Like, the Lounge, Share and Turn over stand beside the page; Previous and
 * Next are gone (the sweep and the keys turn); Copy link is Share's; ⋯ keeps Favorite, Details, Hide from Mine and Delete.
 */
describe('Focus\'s rail, and the short menu behind its ⋯', () => {
  it('stands beside the page with Like, Send to the Lounge, Share, Turn over and ⋯, in that order', () => {
    const at = (s: string): number => rail.indexOf(s);
    for (const s of ['aria-label="Like"', 'aria-label={publishSays(publish)}', 'aria-label="Share"', 'aria-label="Turn over"', 'aria-label="More"']) expect(at(s)).toBeGreaterThan(-1);
    expect(at('aria-label="Like"')).toBeLessThan(at('aria-label={publishSays(publish)}'));
    expect(at('aria-label={publishSays(publish)}')).toBeLessThan(at('aria-label="Share"'));
    expect(at('aria-label="Share"')).toBeLessThan(at('aria-label="Turn over"'));
    expect(at('aria-label="Turn over"')).toBeLessThan(at('aria-label="More"'));
  });
  it('Escape closes the menu, and only the menu', () => {
    expect(more).toMatch(/e\.key === 'Escape'\) \{ e\.stopPropagation\(\); onClose\(\); \}/);
    expect(more).toMatch(/addEventListener\('keydown', key, true\)/);
  });
});
