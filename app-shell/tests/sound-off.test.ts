import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/*
 * The app is silent: the owner heard the foley as cheap clacks on every tap, so no sound is made at all. No AudioContext
 * is woken, so neither the chrome, nor a page through the bridge, nor a tone's air can sound. The engine and the catalog
 * stay, unused, for a set of sounds worth hearing. Signing in plays a few notes on real instruments from the first touch, on a
 * context of its own that closes with it (opening/notes.ts): nothing here is woken by it.
 */
const WEB = new URL('../web/src/', import.meta.url).pathname;
const files = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? (f === 'sound' ? [] : files(p)) : /\.tsx?$/.test(f) ? [p] : []; });

describe('the app makes no sound', () => {
  it('nothing outside the sound module wakes, arms or plays it, and Profile has no sound switch', () => {
    const hits = files(WEB).flatMap((p) => {
      const s = readFileSync(p, 'utf8');
      return /sound\.(unlock|arm|play)\(|useChromeSound|useSheetSound|armChrome|useMuted/.test(s) ? [p.slice(WEB.length)] : [];
    });
    expect(hits).toEqual([]);
    expect(readFileSync(join(WEB, 'Profile.tsx'), 'utf8')).not.toMatch(/aria-label="Sound"/);
  });
});
