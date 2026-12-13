import { useEffect, useSyncExternalStore } from 'react';
import { AIR_OF_TONE, PRESENT, type Ambience } from '../../../src/sound/catalog.js';
import { fromPage, limiter } from '../../../src/sound/bridge.js';
import { toneOf } from '../tone.js';
import { sound } from './engine.js';

/*
 * The air (CONTEXT.md, Sound): each tone keeps one, quietly, under the app (src/sound/catalog.ts, AIR_OF_TONE), but only
 * where that air has a recorded file: the synth's noise is a stand-in, and a stand-in that sounds all the time is a hiss
 * (owner 12-13). The light look has none. The page on stage may ask for one, or for none, for as long as it is on stage.
 * The engine crossfades between them, and keeps none while muted.
 */
export type Mood = Ambience | 'off' | null;

/** The air to keep: the page's own where it asked, else the tone's if it has a file (the dark look only; a tone is a dark choice). */
export function airOf(mood: Mood, tone: string | undefined, look: string | undefined, has: (a: Ambience) => boolean = (a) => a in PRESENT): Ambience | null {
  if (mood === 'off') return null;
  if (mood) return mood;
  const own = AIR_OF_TONE[toneOf(tone)];
  return look === 'light' || !has(own) ? null : own;
}

let mood: Mood = null;
const told = new Set<() => void>();
/** What the page on stage asked for; null when it asked for nothing or has left. */
export function setMood(m: Mood): void { if (m !== mood) { mood = m; told.forEach((f) => f()); } }

const ask = limiter(() => performance.now());
/** A message from the page on stage (Pages.tsx checks whose it is): a sound is played, an air is taken as the page's own. */
export function heardFromPage(m: unknown): void {
  const h = fromPage(m);
  if (!h) return;
  if ('ambience' in h) { setMood(h.ambience); return; }
  if (ask()) sound.play(h.sound, { volume: h.volume });
}

const root = (): DOMStringMap => document.documentElement.dataset;
/** Keeps the engine's air what airOf says it should be, as the page's mood, the tone and the look change. */
export function useAir(): void {
  const asked = useSyncExternalStore((f) => { told.add(f); return () => { told.delete(f); }; }, () => mood, () => null);
  useEffect(() => {
    const keep = (): void => sound.ambience(airOf(asked, root().tone, root().look));
    keep();
    const seen = new MutationObserver(keep);
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tone', 'data-look'] });
    return () => seen.disconnect();
  }, [asked]);
  useEffect(() => () => sound.ambience(null), []);
}
