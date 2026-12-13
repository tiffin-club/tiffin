import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ambientOf } from '../web/src/ambient.js';
import { PEEK, peekOf } from '../web/src/swipe.js';
import { clockOf, lengthOf, seekOf } from '../web/src/out.js';
import { oembed, youtube } from '../src/out/youtube.js';

// What press.ts marks (it is a browser module, read here as text).
const PRESSABLE = /PRESSABLE = '([^']+)'/.exec(readFileSync(new URL('../web/src/press.ts', import.meta.url), 'utf8'))![1]!;
const CSS = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = (sel: string): string => { const i = CSS.indexOf('\n' + sel + ' {'); expect(i, sel).toBeGreaterThan(-1); return CSS.slice(i, CSS.indexOf('}', i)); };

describe('surfaces', () => {
  it('a dark card or sheet is edged by a hairline of light inside it; light keeps its own line', () => {
    expect(CSS).toMatch(/--hair: rgba\(255, 255, 255, \.10\);/);
    expect(CSS).toMatch(/:root\[data-look='light'\] \{[^}]*--hair: var\(--line\);/);
    for (const s of ['.sheet', '.comments', '.making', '.out-link', '.card']) expect(rule(s)).toContain('inset 0 0 0 1px var(--hair)');
  });
  it('a press gives to .97 on the app easing, marked on the touch itself, and not for one who asked for less motion', () => {
    expect(CSS).toContain('--ease: cubic-bezier(.22, 1, .36, 1)');
    expect(CSS).toContain(`:is(${PRESSABLE}):is(:active, [data-press]):not(:disabled) { transform: scale(.97);`);
    expect(CSS).toContain(`@media (prefers-reduced-motion: reduce) { :is(${PRESSABLE}):is(:active, [data-press]):not(:disabled) { transform: none; } }`);
  });
  it('every number keeps one width per digit', () => {
    expect(rule('html')).toContain('font-variant-numeric: tabular-nums');
  });
});

describe('the stage', () => {
  it('lights the stage from the page colour and its pull toward the accent, and from the theme where a page gives none', () => {
    const a = ambientOf('#36414F')!;
    expect(a.match(/radial-gradient/g)).toHaveLength(2);
    expect(a).toContain('#36414F');
    expect(a).toContain('var(--accent)');
    expect(ambientOf('rgb(10, 20, 30)')).toContain('rgb(10, 20, 30)');
    for (const bad of [undefined, null, '', 'red; background:url(x)', 'url(x)']) expect(ambientOf(bad)).toBeNull();
    expect(CSS).toContain(':root { --stage-ambient: radial-gradient(');
    expect(rule('.face')).toContain('background: var(--stage-ambient), var(--deep)');
  });
  it('a page dragged sideways is a card, and the next one shows at the edge; at rest or with less motion they lie flat', () => {
    expect(peekOf(1, 0, false, false)).toBe('translateX(calc(100% + 0px))');
    expect(peekOf(1, -40, true, true)).toBe('translateX(calc(100% + -40px))');
    const w = 390, s = PEEK.scale;
    // the next card's left edge, held with no travel yet: inside the screen
    const nextLeft = w / 2 + (s * w + PEEK.gap) - (s * w) / 2;
    expect(nextLeft).toBeLessThan(w);
    expect(w - nextLeft).toBeGreaterThan(8);
    expect(peekOf(1, -40, true, false)).toBe(`translateX(calc(1 * (${s * 100}% + ${PEEK.gap}px) + -40px)) scale(${s})`);
  });
});

describe('the player', () => {
  it('reads how long the episode is from the player, and shows times as a clock', () => {
    const yt = 'https://www.youtube-nocookie.com';
    expect(lengthOf(yt, JSON.stringify({ event: 'infoDelivery', info: { duration: 245.3 } }))).toBe(245.3);
    expect(lengthOf(yt, JSON.stringify({ event: 'infoDelivery', info: { currentTime: 3 } }))).toBeNull();
    expect(lengthOf('https://open.spotify.com', { type: 'playback_update', payload: { position: 0, duration: 61000 } })).toBe(61);
    expect(lengthOf('https://evil.example', JSON.stringify({ info: { duration: 9 } }))).toBeNull();
    expect([clockOf(7), clockOf(245), clockOf(3729), clockOf(-1), clockOf(NaN)]).toEqual(['0:07', '4:05', '1:02:09', '0:00', '0:00']);
  });
  it('a point on the scrubber is a time in the episode, held to its ends', () => {
    expect(seekOf(150, 50, 200, 100)).toBe(50);
    expect(seekOf(0, 50, 200, 100)).toBe(0);
    expect(seekOf(999, 50, 200, 100)).toBe(100);
    expect(seekOf(100, 50, 0, 100)).toBe(0);
  });
  it('the scrubber clock is tabular, and tucked the player sits under the safe top, not under the notch', () => {
    expect(rule('.pc-times')).toContain('tabular-nums');
    expect(rule('.pc-tab')).toContain('top: var(--safe-top)');
    expect(CSS).toMatch(/prefers-reduced-motion: reduce\) \{ \.pcurtain \{ animation: none; \}[^\n]*\.pc-tab \{ animation: none; \}/);
  });
  it('names the video and its channel as YouTube does, from the same answer that says it may play here', async () => {
    const ok = (async () => Response.json({ title: ' Low tide ', author_name: 'Harbour' })) as unknown as typeof fetch;
    expect(await oembed('dQw4w9WgXcQ', ok)).toEqual({ embeddable: true, title: 'Low tide', author: 'Harbour' });
    expect(await oembed('dQw4w9WgXcQ', (async () => new Response('', { status: 401 })) as typeof fetch)).toEqual({ embeddable: false });
    const r = await youtube(new Request('https://app.tiffin.club/api/youtube/dQw4w9WgXcQ'), ok);
    expect(await r!.json()).toEqual({ embeddable: true, title: 'Low tide', author: 'Harbour' });
  });
});
