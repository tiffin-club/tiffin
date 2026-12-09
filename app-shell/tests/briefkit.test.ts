import { describe, expect, it } from 'vitest';
import { briefPage } from '../src/make/brief.js';
import { briefKitOf, readKit, withKit, withoutKit } from '../src/make/briefkit.js';

/* The kit of a tracking tiffin (owner 12-09): written once by the first page's maker, kept on the tiffin, bound to the
 * brief page's colors, type and header by tiffin itself on every later serve, so an update never repaints the page. */
const SEOUL = { ground: '#141416', surface: '#F4EFE6', ink: '#F4EFE6', accent: '#D91E2A', accentSoft: '#3A1A1E', fontDisplay: 'Oswald', badgeLabel: 'FCS', crestUrl: null };

describe('readKit: the kit a first page brings, checked whole', () => {
  it('takes a kit whose colors are #RRGGBB and whose ink reads on its ground', () => {
    expect(readKit(SEOUL)).toEqual({ kit: SEOUL });
  });
  it('refuses what would paint badly: a color that is not a hex, ink that does not read, a face with markup', () => {
    const says = (k: unknown) => (readKit(k) as { faults: { at: string }[] }).faults.map((f) => f.at);
    expect(says({ ...SEOUL, accent: 'red' })).toEqual(['kit.accent']);
    expect(says({ ...SEOUL, ink: '#1A1A1C' })).toEqual(['kit.ink']);
    expect(says({ ...SEOUL, fontDisplay: 'x;}</style>' })).toEqual(['kit.fontDisplay']);
    expect(says({ ...SEOUL, badgeLabel: '' })).toEqual(['kit.badgeLabel']);
    expect(says('nothing')).toEqual(['kit']);
  });
  it('keeps a crest only when it is one of the pictures the page was made with; else the badge stands alone', () => {
    expect(readKit({ ...SEOUL, crestUrl: 'assets/web-1.png' }, ['web-1.png'])).toEqual({ kit: { ...SEOUL, crestUrl: 'assets/web-1.png' } });
    expect(readKit({ ...SEOUL, crestUrl: 'https://evil.example/c.png' }, ['web-1.png'])).toEqual({ kit: SEOUL });
    expect(readKit({ ...SEOUL, crestUrl: 'assets/other.png' }, ['web-1.png'])).toEqual({ kit: SEOUL });
  });
});

describe('the kit on the tiffin and in the data', () => {
  it('is read back from what the tiffin stores, beside a kit of the older shape', () => {
    expect(briefKitOf(JSON.stringify({ palette: ['#111111', '#eeeeee'], type: { display: 'A', text: 'B' }, motif: 'm', ...SEOUL }))).toEqual(SEOUL);
    expect(briefKitOf(JSON.stringify({ palette: ['#111111', '#eeeeee'], type: { display: 'A', text: 'B' }, motif: 'm' }))).toBeNull();
    expect(briefKitOf(null)).toBeNull();
  });
  it('is never kept in a page’s data, and is put in again by the app when the page is served', () => {
    expect(withoutKit({ lede: 'x', kit: SEOUL })).toEqual({ lede: 'x' });
    expect(withoutKit({ lede: 'x', kit: { anything: 1 } })).toEqual({ lede: 'x', kit: { anything: 1 } });
    expect(withKit({ lede: 'x', kit: { ...SEOUL, accent: '#000000' } }, SEOUL)).toEqual({ lede: 'x', kit: SEOUL });
    expect(withKit({ lede: 'x' }, null)).toEqual({ lede: 'x' });
  });
});

describe('briefPage binds the kit', () => {
  const html = briefPage('FC Seoul', 'en');
  it('paints its variables from data.kit, only from values it re-checks, and falls back to the paper it has', () => {
    expect(html).toContain('data.kit');
    expect(html).toMatch(/\^#\[0-9a-f\]\{6\}\$/i);
    expect(html).toContain('--paper: #F3F0E9');
  });
  it('has a badge in the cover’s header and an accent line over the mast', () => {
    expect(html).toContain('data-badge');
    expect(html).toContain('var(--top-line, var(--ink))');
  });
});
