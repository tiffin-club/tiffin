import { useEffect, useRef, useSyncExternalStore } from 'react';
import { isSfx, type Sfx } from '../../../src/sound/catalog.js';
import { useAir } from './air.js';
import { sound } from './engine.js';

/*
 * Where the app's own chrome makes a sound (CONTEXT.md, Sound): a tap, a page turned, the curtain and the sheets
 * opening and closing, something arriving. An element chooses its sound with data-sound="flip" (or "none" for the one
 * that sounds some other way); any other .tap gets a tick, or a pick where it chooses (a switch, a radio, a tab).
 * A page inside its frame has none of this: its touches never reach the app's document (src/play/bridge.ts).
 */

/** The sound of a tap on an element, from what it says of itself; null for none. */
export function tapSound(el: { getAttribute(n: string): string | null }): Sfx | null {
  const want = el.getAttribute('data-sound');
  if (want === 'none') return null;
  if (want) return isSfx(want) ? want : null;
  const role = el.getAttribute('role');
  return role === 'radio' || role === 'switch' || role === 'tab' ? 'pick' : 'tick';
}

/** The curtain's sound on a change of state: it opens with a slide and closes with a sweep; a peek (it leans in by itself) is silent. */
export const curtainSound = (was: string, now: string): Sfx | null => (was !== 'open' && now === 'open' ? 'slide' : was === 'open' && now !== 'open' ? 'sweep' : null);

/** Wakes the sound on the first touch and gives every tap its sound; returns how to stop. */
export function armChrome(win: Window): () => void {
  const off = sound.arm(win);
  const tap = (e: Event): void => {
    const el = (e.target as Element | null)?.closest?.('[data-sound], .tap');
    const name = el ? tapSound(el) : null;
    if (name) sound.play(name);
  };
  win.addEventListener('click', tap);
  return () => { off(); win.removeEventListener('click', tap); };
}

/** The curtain's sounds, a knock when something arrives while it is closed, and the air under the app. */
export function useChromeSound(curtain: string, unread: boolean): void {
  const was = useRef(curtain), had = useRef(unread);
  useEffect(() => {
    const name = curtainSound(was.current, curtain);
    was.current = curtain;
    if (name) sound.play(name);
  }, [curtain]);
  useEffect(() => {
    if (unread && !had.current) sound.play('knock');
    had.current = unread;
  }, [unread]);
  useEffect(() => armChrome(window), []);
  useAir();
}

/** A sheet's sounds: a slide as it opens and a sweep as it goes. */
export function useSheetSound(): void {
  useEffect(() => { sound.play('slide'); return () => { sound.play('sweep'); }; }, []);
}

/** Whether the sound is muted, for the one switch that sets it (Profile). */
export const useMuted = (): boolean => useSyncExternalStore(sound.subscribe, () => sound.muted, () => false);
