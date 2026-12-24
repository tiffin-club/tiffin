import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Brolly } from '../web/src/Brolly.js';
import { sharedShell } from '../src/page/share.js';
import { STAND_MAX_MS, WAITING_MS, isShot, standsBy } from '../web/src/ready.js';
import { PICTURE_MS, SPLASH_MS, pictured, splash } from '../web/src/splash.js';

/*
 * CONTENT_BOUNDARY.md, what the platform owes the page: it never shows an empty frame while a page loads. On 12-23 a first visit
 * lifted the mark the moment the feed answered, so the first work stood as one flat colour until its picture came; a visit after
 * that stood on the colour for 4 s; and a work with no picture was one flat colour (or black, by its link) until it drew.
 */
const src = (f: string): string => readFileSync(new URL('../web/' + f, import.meta.url), 'utf8');

describe('the mark gives way to the first work\'s picture, not to an empty card', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('holds until the picture is in', async () => {
    const lift = vi.fn(), s = splash(lift); let come = (): void => undefined;
    s.after(pictured('/cover.jpg', () => new Promise<void>((r) => { come = r; })));
    await vi.advanceTimersByTimeAsync(PICTURE_MS - 1);
    expect(lift).not.toHaveBeenCalled();
    come(); await vi.advanceTimersByTimeAsync(0);
    expect(lift).toHaveBeenCalledTimes(1);
  });
  it('never longer than PICTURE_MS for a picture that does not come, even past the mark\'s own time', async () => {
    const lift = vi.fn(), s = splash(lift);
    await vi.advanceTimersByTimeAsync(SPLASH_MS - 100);
    s.after(pictured('/cover.jpg', () => new Promise<void>(() => undefined)));
    await vi.advanceTimersByTimeAsync(200);
    expect(lift).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(PICTURE_MS);
    expect(lift).toHaveBeenCalledTimes(1);
    expect(PICTURE_MS).toBeLessThanOrEqual(1500);
  });
  it('lifts at once for a work with no picture, or one that fails to load', async () => {
    for (const p of [pictured(undefined), pictured('/x.jpg', () => Promise.reject(new Error('404')))]) {
      const lift = vi.fn(); splash(lift).after(p); await vi.advanceTimersByTimeAsync(0);
      expect(lift).toHaveBeenCalledTimes(1);
    }
  });
  it('is what the app waits for', () => { expect(src('src/App.tsx')).toMatch(/lift\.current\?\.after\(pictured\(featured\?\.cover && shotFor\(featured\.cover\)\)\)/); });
});

describe('a page with no picture is never an empty frame', () => {
  const row = (title: string, color: string | null) => ({ id: 'pg_1f655k1g006y3h4v6e', made_by: 'p', link_gen: 1, lounge_at: 1, title, subtitle: null, cover: null, color });
  const db = (r: object) => ({ prepare: () => ({ bind: () => ({ first: async () => r }) }) }) as unknown as D1Database;
  const shell = (title: string, color: string | null) => sharedShell(src('index.html'), db(row(title, color)), 'pg_1f655k1g006y3h4v6e', 'https://staging.tiffin.club', '', async () => true);
  it('by its link, from the shell itself: tiffin\'s umbrella on its colour, never its name (owner 12-24)', async () => {
    const html = (await shell('Lit Room', '#e9e4da'))!;
    expect(html).toMatch(/html\[data-arrive='page'\] #opening \{ display: grid; background: #e9e4da; --say: #e9e4da; --say-ink: #1c1c1e; \}/);
    expect(html).toContain(`<div id="opening">${renderToStaticMarkup(createElement(Brolly))}`);
    expect(html.slice(html.indexOf('<body'))).not.toContain('Lit Room');
  });
  it('its name is words, never markup', async () => {
    const html = (await shell('</div><script>alert(1)</script>', '#101010'))!;
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain('&lt;script&gt;alert(1)');
  });
  it('on the stage and in the Lounge, where its name already stands at the foot, the umbrella turns on it until the page stands', () => {
    expect(src('src/Pages.tsx')).toMatch(/className="wait"[^\n]*\{!current\.cover && !\(swap\?\.id === current\.id \|\| up\) && <Brolly \/>\}/);
    expect(src('src/Strip.tsx')).toMatch(/\{hero && !p\.cover && <Brolly \/>\}/);
    expect(src('src/styles.css')).toMatch(/\.slot:has\(> \.card-live\[data-drawn\]\) > \.card > \.brolly, \.mlead-page:has\(> \.card-live\[data-drawn\]\) > \.brolly \{ display: none; \}/);
  });
});

/* Owner 12-24, on a Mac, "구리구리야": a phone's shot of a wide page stood in the middle of the screen, its sides faded, then lifted off a page that looked nothing like it. */
describe('on a wide screen a phone\'s shot never stands for a wide page', () => {
  const by = async (cover: string): Promise<string> => { const id = 'pg_1f655k1g006y3h4v6e', row = { id, title: 'A', cover, color: '#102030', made_by: 'p', link_gen: 1, lounge_at: 1, updated_at: 1 };
    return (await sharedShell(src('index.html'), { prepare: () => ({ bind: () => ({ first: async () => row }) }) } as unknown as D1Database, id, 'https://staging.tiffin.club', '', async () => true))!; };
  it('in the app: the page\'s colour and the umbrella at once, in the middle, and nothing of a phone\'s shape', () => {
    const css = src('src/styles.css');
    expect(css).toMatch(/@media \(min-width: 720px\) \{\n  \.pages \.wait\[data-shot\] \{ background-image: none !important; \}/);
    expect(css).toMatch(/\.still-on \{ right: auto; bottom: auto; left: 50%; top: 46%;[^}]*animation-delay: 300ms; filter: none; \}/);
    expect(css).not.toMatch(/aspect-ratio: 390 \/ 844; translate: -50%/);
  });
  // 12-24: Mine's top work had the shot blown up to the window's width.
  it('in the Lounge and at the top of Mine the same, but only where the work itself comes up', () => {
    const css = src('src/styles.css'), lead = src('src/MineLead.tsx');
    expect(css).toMatch(/\(min-width: 720px\) and \(prefers-reduced-motion: no-preference\) \{\n  \.slot\[data-hero\]\[data-shot\] > \.card, \.mlead-page\[data-shot\] \{ background-image: none !important; \}/);
    expect(css).toMatch(/\(min-width: 720px\) and \(prefers-reduced-motion: reduce\) \{ \.mlead > \.mlead-page \{ background-size: contain;/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ :is\(\.slot, \.mlead-page\) > \.still-on, \.mlead-page > \.brolly \{ display: none; \} \}/);
    expect(lead).toMatch(/\{page\.cover \? null : <Brolly \/>\}/); expect(lead).toMatch(/className="still-on" data-shot=\{isShot\(page\.cover\)/);
  });
  it('by its link: the same, and it fades, for a lid lifts only where the picture is the page\'s own shape', async () => {
    const shot = await by('tiffin-front.jpg'), art = await by('cover.jpg');
    expect(shot).toMatch(/@media \(min-width: 720px\) \{ html\[data-arrive='page'\] #opening \{ background-image: none; \} \}/);
    expect(shot).toContain('--say: #102030; --say-ink: #fff;'); expect(shot).not.toContain('blur(48px)'); expect(shot).not.toContain('nearer 12s');
    expect(art).toContain('blur(48px)');
    for (const h of [shot, art]) { expect(h).toContain(`<div id="opening">${renderToStaticMarkup(createElement(Brolly))}`); expect(h).not.toContain('#opening::after'); }
    expect(src('index.html')).toMatch(/@media \(max-width: 719\.98px\) and \(prefers-reduced-motion: no-preference\) \{ html\[data-arrive='page'\] #opening\.lid\.gone/);
  });
});

/* 12-24, on staging: a game of 26 MB was bared at the limit while it still loaded, so its own name and bar stood there. */
describe('a page that says it is still loading keeps its picture', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it('past the limit of a silent one, and not for ever', () => {
    const silent = vi.fn(), waits = vi.fn();
    standsBy(() => false, silent); standsBy(() => true, waits);
    vi.advanceTimersByTime(STAND_MAX_MS); expect(silent).toHaveBeenCalledTimes(1); expect(waits).not.toHaveBeenCalled();
    vi.advanceTimersByTime(WAITING_MS); expect(waits).toHaveBeenCalledTimes(1);
  });
  it('over a picture the umbrella is small, at the foot, only once the wait is long, and gone with it', () => {
    const css = src('src/styles.css');
    expect(css).toMatch(/\.still-on \{[^}]*bottom: calc\(var\(--safe-bottom\) \+ 16px\);[^}]*animation: card-late 300ms var\(--ease\) 4s both;/);
    expect(css).toMatch(/\.slot:has\(> \.card-live\[data-drawn\]\) > \.still-on, \.mlead-page:has\(> \.card-live\[data-drawn\]\) > \.still-on \{ display: none; \}/);
    expect(src('src/Pages.tsx')).toMatch(/\{current\?\.cover && !\(swap\?\.id === current\.id \|\| up\) && <span className="still-on"/);
  });
  it('tiffin\'s own shot of the page stands still, a picture its maker chose comes nearer', () => {
    expect(isShot('/play/pg_1/assets/tiffin-front.jpg')).toBe(true); expect(isShot('/play/pg_1/assets/tiffin-front.jpg?k=1')).toBe(true);
    expect(isShot('/play/pg_1/assets/cover.jpg')).toBe(false); expect(isShot(undefined)).toBe(false);
    expect(src('src/styles.css')).toMatch(/\.pages \.wait:not\(\[data-bare\], \[data-shot\]\) \{ animation: nearer/);
  });
});
