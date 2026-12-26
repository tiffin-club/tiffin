import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Passing } from '../web/src/Passing.js';
import { sharedShell } from '../src/page/share.js';
import { STAND_MAX_MS, WAITING_MS, isShot, standsBy, groundUnder } from '../web/src/ready.js';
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
  it('by its link, from the shell itself: its colour and the light over it, never its name (owner 12-24)', async () => {
    const html = (await shell('Lit Room', '#e9e4da'))!;
    expect(html).toMatch(/html\[data-arrive='page'\] #opening \{ display: grid; background: #e9e4da; \}/);
    expect(html).toContain(`<div id="opening" data-bare>${renderToStaticMarkup(createElement(Passing, { on: '#e9e4da' }))}`); expect(html).toContain('class="passing" data-shade');
    expect(html.slice(html.indexOf('<body'))).not.toContain('Lit Room');
  });
  it('its name is words, never markup', async () => {
    const html = (await shell('</div><script>alert(1)</script>', '#101010'))!;
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain('&lt;script&gt;alert(1)');
  });
  it('in Focus the light goes over it until the work stands, then goes with it', () => {
    const css = src('src/styles.css');
    expect(src('src/Pages.tsx')).toMatch(/className="still-on" data-bare=\{\w+\.cover \? undefined : ''\}[^\n]*<Passing on=\{groundUnder\(\w+\)\} \/>/);
    expect(src('src/Pages.tsx')).toMatch(/className="still-on"[^\n]*data-gone=\{swap\?\.id === current\.id \|\| up \? '' : undefined\}/);
    expect(css).toMatch(/\n\.still-on\[data-gone\] \{ opacity: 0; visibility: hidden; transition: opacity \.3s/);
    expect(css).toMatch(/\.still-on \{ position: absolute;[^}]*card-late 300ms var\(--ease\) 4s backwards; \}/);
    expect(css).toMatch(/\.still-on\[data-gone\] > \.passing::after \{ animation-play-state: paused; \}/); expect(src('index.html')).not.toMatch(/data-(?:bare|front)\]\.gone/);
  });
  it('it is a shade on a light colour, a light on a dark one or over a maker\'s picture', () => {
    const at = (on?: string) => renderToStaticMarkup(createElement(Passing, { on }));
    expect(at('#f7f4ee')).toBe('<span class="passing" data-shade="" aria-hidden="true"></span>'); expect(at('#101010')).toBe('<span class="passing" aria-hidden="true"></span>'); expect(at()).toBe(at('#101010'));
    expect(groundUnder({ color: '#fff' })).toBe('#fff'); expect(groundUnder({ color: '#fff', cover: '/play/pg_1/assets/tiffin-front.jpg' })).toBe('#fff'); expect(groundUnder({ color: '#fff', cover: '/play/pg_1/assets/a.jpg' })).toBeUndefined();
  });
  it('the name on the opening is gone before what comes', () => { expect(src('index.html')).toMatch(/#opening\.gone > img \{ opacity: 0; transition: opacity \.06s; \}/); });
  it('it moves by transform alone, and with less motion nothing goes by', () => {
    const css = src('src/styles.css');
    expect(css).toMatch(/@keyframes pass \{ from \{ transform: translateX\(-50%\); \} to \{ transform: translateX\(50%\); \} \}/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.passing::after \{ background: rgb\(var\(--light\) \/ var\(--lit\)\); animation: writing /);
  });
});

/* Owner 12-26: no figure of tiffin anywhere in the app, neither on the way to a work nor at a first opening. tiffin stays a name and a voice (src/model/persona.ts). */
describe('the app shows no figure', () => {
  it('neither while a work comes nor before the first one', () => {
    const files = (d: string): string[] => readdirSync(new URL('../web/' + d, import.meta.url), { recursive: true }) as string[];
    expect([...files('src'), ...files('public')].filter((f) => /walk|door-|\.mp4$/.test(f))).toEqual([]);
    for (const f of ['public/look.js', 'index.html', 'src/App.tsx', 'src/styles.css']) expect([f, src(f).match(/data-door|dataset\.door|walker|<video/g)]).toEqual([f, null]);
  });
});

/* Owner 12-24, on a Mac, "구리구리야": a phone's shot of a wide page stood in the middle of the screen, its sides faded, then lifted off a page that looked nothing like it. */
describe('on a wide screen a phone\'s shot never stands for a wide page', () => {
  const by = async (cover: string): Promise<string> => { const id = 'pg_1f655k1g006y3h4v6e', row = { id, title: 'A', cover, color: '#102030', made_by: 'p', link_gen: 1, lounge_at: 1, updated_at: 1 };
    return (await sharedShell(src('index.html'), { prepare: () => ({ bind: () => ({ first: async () => row }) }) } as unknown as D1Database, id, 'https://staging.tiffin.club', '', async () => true))!; };
  it('in the app: the page\'s colour and the light on it at once, and nothing of a phone\'s shape', () => {
    const css = src('src/styles.css');
    expect(css).toMatch(/@media \(min-width: 720px\) \{\n  \.pages \.wait\[data-shot\] \{ background-image: none !important; \}/);
    expect(css).toMatch(/\n  \.still-on \{ animation-delay: 300ms; \}\n/);
    expect(css).not.toMatch(/aspect-ratio: 390 \/ 844; translate: -50%/);
  });
  it('in the Lounge the first work, the stage drawn small, has its picture out of focus until its page stands', () => {
    expect(src('src/styles.css')).toMatch(/\(min-width: 720px\) and \(prefers-reduced-motion: no-preference\) \{\n  \.slot\[data-lead\] > \.card, \.pages \.wait \{ background-size: 0 0; overflow: hidden; \}\n  :is\(\.slot\[data-lead\]:not\(\[data-bare\]\) > \.card,/);
  });
  it('by its link: the same, and it fades, for a lid lifts only where the picture is the page\'s own shape', async () => {
    const shot = await by('tiffin-front.jpg'), art = await by('cover.jpg');
    expect(shot).toMatch(/@media \(min-width: 720px\) \{ html\[data-arrive='page'\] #opening \{ background-image: none; \} \}/);
    expect(shot).not.toContain('blur(48px)'); expect(shot).not.toContain('nearer 12s');
    expect(art).toContain('blur(48px)');
    for (const h of [shot, art]) { expect(h).toContain(`<div id="opening" data-front>${renderToStaticMarkup(createElement(Passing, {}))}`); expect(h).not.toContain('#opening::after'); }
    expect(src('index.html')).toMatch(/@media \(max-width: 719\.98px\) and \(prefers-reduced-motion: no-preference\) \{ html\[data-arrive='page'\] #opening\.lid\.gone:not\(\[data-bare\]\)/);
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
  it('over a picture the light comes only once the wait is long, and is gone with it', () => {
    const css = src('src/styles.css');
    expect(css).toMatch(/\.still-on \{[^}]*animation: card-late 300ms var\(--ease\) 4s backwards;/);
    expect(css).toMatch(/\.still-on\[data-gone\] \{ opacity: 0; visibility: hidden;/);
  });
  it('tiffin\'s own shot of the page stands still, a picture its maker chose comes nearer', () => {
    expect(isShot('/play/pg_1/assets/tiffin-front.jpg')).toBe(true); expect(isShot('/play/pg_1/assets/tiffin-front.jpg?k=1')).toBe(true);
    expect(isShot('/play/pg_1/assets/cover.jpg')).toBe(false); expect(isShot(undefined)).toBe(false);
    expect(src('src/styles.css')).toMatch(/\.pages \.wait:not\(\[data-bare\], \[data-shot\]\) \{ animation: nearer/);
  });
});
