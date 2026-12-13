import { isAmbience, isSfx, type Ambience, type Sfx } from './catalog.js';

/*
 * What a page may ask of the app's sound (CONTEXT.md, Sound), through the bridge (src/play/bridge.client.js):
 *   {tiffin:'sound', kind, volume}   one sound of the catalog, once, at a volume from 0 to 1
 *   {tiffin:'ambience', mood}        the air that sounds while this page is on stage: one of the catalog's, or 'off'
 * A page is other people's code, so it asks and the app decides: a name outside the catalog is nothing, a volume is
 * clamped, and a page that asks too often is not heard (the limiter). The app's own mute and quiet level stand over it.
 */
export type FromPage = { sound: Sfx; volume: number } | { ambience: Ambience | 'off' };

export function fromPage(m: unknown): FromPage | null {
  if (!m || typeof m !== 'object') return null;
  const { tiffin, kind, volume, mood } = m as { tiffin?: unknown; kind?: unknown; volume?: unknown; mood?: unknown };
  if (tiffin === 'sound' && isSfx(kind)) {
    const v = typeof volume === 'number' && Number.isFinite(volume) ? volume : 1;
    return { sound: kind, volume: Math.min(1, Math.max(0, v)) };
  }
  if (tiffin === 'ambience' && (mood === 'off' || isAmbience(mood))) return { ambience: mood };
  return null;
}

/** At most `n` sounds in any `ms`: what a page holding a finger on a button cannot get past. */
export function limiter(now: () => number, n = 8, ms = 1000): () => boolean {
  const at: number[] = [];
  return () => {
    const t = now();
    while (at.length && t - at[0]! >= ms) at.shift();
    if (at.length >= n) return false;
    at.push(t);
    return true;
  };
}
