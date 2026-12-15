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
