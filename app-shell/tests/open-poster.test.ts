import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { posterOf, readPoster } from '../web/src/poster.js';

// M2 (review 12-21, D6): a cold start opens on the Lounge's last first card, not on the logo for up to 2.5 s.
describe('the app opens on the last first card', () => {
  const card = { cover: '/play/pg_3i67132j4h264t6f30/assets/cover.webp', color: '#1a2b3c' };
  it('keeps only a page asset path and a colour', () => {
    expect(readPoster(posterOf(card))).toEqual({ img: card.cover, color: card.color });
    expect(posterOf({ color: '#000000' })).toBeNull();
    expect(posterOf({ cover: 'https://elsewhere.example/x.png', color: '#000000' })).toBeNull();
    expect(posterOf({ cover: '/play/pg_3i67132j4h264t6f30/assets/../../api/me', color: '#000000' })).toBeNull();
    expect(readPoster('{"img":"/play/pg_3i67132j4h264t6f30/assets/a.png","color":"red"}')).toBeNull();
    expect(readPoster('not json')).toBeNull();
  });
  it('lays it under the mark before the first paint, checked the same way, and not for a link to a page', () => {
    const look = readFileSync(new URL('../web/public/look.js', import.meta.url), 'utf8');
    expect(look).toMatch(/localStorage\.getItem\('tiffin\.poster'\)/);
    expect(look).toMatch(/dataset\.arrive !== 'page'/);
    expect(look).toMatch(/\^\\\/play\\\/pg_\[a-z0-9\]\{12,32\}\\\/assets\\\//);
    const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
    expect(html).toMatch(/html\[data-poster\] #opening \{ background: var\(--poster\) center top \/ cover no-repeat, var\(--poster-tint\); \}/);
    expect(html).toMatch(/html\[data-poster\] #opening img \{ display: none; \}/);
  });
  it('is kept from the featured card each time it changes', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/const k = posterOf\(featured\); if \(k\) localStorage\.setItem\(POSTER, k\); else localStorage\.removeItem\(POSTER\);/);
  });
});
