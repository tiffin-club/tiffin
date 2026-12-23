import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SPLASH_MS, splash } from '../web/src/splash.js';

/* #487: the mark (#opening) waited for the page on stage to load, and a heavy workspace's page held the whole app for
 * five minutes. It leaves on the page's first frame or after SPLASH_MS, whichever comes first, and only once. */
describe('splash', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('lifts within 2.5 s of the shell being drawn, though the page never loads', () => {
    const lift = vi.fn();
    splash(lift);
    vi.advanceTimersByTime(SPLASH_MS - 1);
    expect(lift).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(lift).toHaveBeenCalledTimes(1);
    expect(SPLASH_MS).toBeLessThanOrEqual(2500);
  });

  it('lifts at once on the page\'s first frame, and the time running out does not lift it again', () => {
    const lift = vi.fn();
    const s = splash(lift);
    s.now(); s.now();
    vi.advanceTimersByTime(SPLASH_MS * 2);
    expect(lift).toHaveBeenCalledTimes(1);
  });

  it('a cancelled splash (the app unmounted) never lifts', () => {
    const lift = vi.fn();
    splash(lift).cancel();
    vi.advanceTimersByTime(SPLASH_MS * 2);
    expect(lift).not.toHaveBeenCalled();
  });
});

/* Owner 12-18 (VC Lounge A1): the link shared to a VC opens on its page, already moving; no wordmark stands before it. */
describe('a link that names a page', () => {
  it('opens with no mark before the page', async () => {
    const { readFileSync } = await import('node:fs');
    const look = readFileSync(new URL('../web/public/look.js', import.meta.url), 'utf8');
    const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
    expect(html.indexOf('/look.js')).toBeLessThan(html.indexOf('<div id="opening">'));
    expect(html).toMatch(/html\[data-arrive='page'\] #opening \{ display: none; \}/);
    const set = (search: string): string | undefined => {
      const doc = { documentElement: { dataset: {} as Record<string, string> }, querySelector: () => ({ setAttribute: () => undefined }) };
      new Function('document', 'location', 'localStorage', look)(doc, { search }, { getItem: () => null });
      return doc.documentElement.dataset.arrive;
    };
    expect(set('?p=pg_1f655k1g006y3h4v6e')).toBe('page');
    expect(set('?p=pg_1f655k1g006y3h4v6e&mine=1')).toBe('page');
    // Its front lifts off only once the work has drawn, not on its load (owner 12-24).
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/const first = useCallback\(\(\) => \{ if \(!fronted\(\)\) lift\.current\?\.now\(\); \}, \[\]\);/);
    expect(app).toMatch(/up !== sharedPage \|\| !fronted\(\)\) return; document\.getElementById\('opening'\)\?\.classList\.add\('lid'\)/);
    for (const s of ['', '?p=weather', '?p=t-yarn-a-com', '?auth=ok']) expect([s, set(s)]).toEqual([s, undefined]);
  });
});

