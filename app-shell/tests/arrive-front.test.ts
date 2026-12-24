import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { sharedShell } from '../src/page/share.js';

/*
 * Owner 12-18 (VC Lounge A1): a link to a page opens on that page, moving, with no mark and no wait before it. The app takes
 * seconds to come up; until the page has drawn, the screen holds the page's own front (its cover), sent with the shell itself.
 */
const SHELL = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const ORIGIN = 'https://staging.tiffin.club';
const row = (cover: string | null, color: string | null = '#050403') => ({ id: 'pg_1f655k1g006y3h4v6e', made_by: 'p', lounge_at: 1, title: 'Event Horizon', subtitle: null, cover, color, updated_at: 1 });
const db = (r: ReturnType<typeof row>) => ({ prepare: () => ({ bind: () => ({ first: async () => r }) }) }) as unknown as D1Database;
const seen = async () => true;

describe('a link to a page holds its front until the page has drawn', () => {
  it('the shell paints the cover where the opening mark was, and fetches it first', async () => {
    const html = (await sharedShell(SHELL, db(row('front.jpg')), 'pg_1f655k1g006y3h4v6e', ORIGIN, '', seen))!;
    const front = `${ORIGIN}/play/pg_1f655k1g006y3h4v6e/assets/front.jpg`;
    expect(html).toContain(`<link rel="preload" as="image" href="${front}">`);
    expect(html).toMatch(new RegExp(`html\\[data-arrive='page'\\] #opening \\{[^}]*display: grid;[^}]*url\\("${front.replace(/[./]/g, '\\$&')}"\\)`));
    expect(html).toMatch(/html\[data-arrive='page'\] #opening img \{ display: none; \}/);
  });

  it('on a wide screen the front stands at its own shape in the middle, on the page\'s colour, not blown up to the width', async () => {
    const html = (await sharedShell(SHELL, db(row('front.jpg')), 'pg_1f655k1g006y3h4v6e', ORIGIN, '', seen))!;
    expect(html).toMatch(/html\[data-arrive='page'\] #opening \{ display: grid; background: #050403 url\("[^"]+"\) center \/ cover no-repeat; \}/);
    expect(html).toMatch(/@media \(min-width: 720px\) \{ html\[data-arrive='page'\] #opening \{ background-size: contain; \} \}/);
    // Until the page has drawn it lies out of focus over the whole screen (owner 12-23); with less motion it stands whole.
    expect(html).toMatch(/\(prefers-reduced-motion: no-preference\) \{ html\[data-arrive='page'\] #opening \{ background-size: 0 0; overflow: hidden; \} html\[data-arrive='page'\] #opening::before \{[^}]*url\("[^"]+"\) center \/ cover no-repeat; filter: blur\(48px\); \} html\[data-arrive='page'\] #opening::after \{[^}]*\} \}/);
  });

  it('a colour that is not a plain hex is not written into the style', async () => {
    const html = (await sharedShell(SHELL, db(row('front.jpg', 'red; } body { x: y')), 'pg_1f655k1g006y3h4v6e', ORIGIN, '', seen))!;
    expect(html).toMatch(/#opening \{ display: grid; background: #000 url\(/);
  });

  it('a page with no cover arrives as before, with nothing over it', async () => {
    const html = (await sharedShell(SHELL, db(row(null)), 'pg_1f655k1g006y3h4v6e', ORIGIN, '', seen))!;
    expect(html).not.toContain('rel="preload" as="image"');
    expect(html).not.toMatch(/#opening \{[^}]*url\(/);
  });

  it('a cover name that is not a plain file name is not written into the style', async () => {
    const html = (await sharedShell(SHELL, db(row('a.jpg") } body { x: url("y')), 'pg_1f655k1g006y3h4v6e', ORIGIN, '', seen))!;
    expect(html).not.toContain('rel="preload" as="image"');
  });

  it('the app waits for the page, not for the mark\'s 2.5 s, while the front holds', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/splash\([\s\S]{0,400}\}, fronted\(\) \? FRONT_MS : SPLASH_MS\)/);
  });
});
