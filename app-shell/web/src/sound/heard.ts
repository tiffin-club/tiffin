/*
 * What is heard in the app (owner 12-28): the one work on the screen, never two, from the person's first touch anywhere in the app, and
 * one switch for all of them, kept on this device. A work's frame starts silent (src/play/sound.ts, tiffin-app); the place that shows it
 * says so here (InPlace.tsx, Pages.tsx), and a work that goes from its card to the whole screen is the same frame, so nothing is said
 * and it goes on. A browser lets a page sound only after a touch and WebKit hears one through postMessage alone, so each is passed on
 * as it is heard, to every work loaded: the next one sounds as it comes.
 * How loud it is, is one thing for all of them too, and kept with the switch: none is the switch off, and on again is as loud as it was.
 */
import { useSyncExternalStore } from 'react';
import { pageSound } from './session.js';

type Frame = HTMLIFrameElement;
/** A work that was heard has this long for its sound to go before its frame does: longer than src/play/sound.ts FADE and the breath in `unheard`. */
export const FADES_MS = 200;
export const APP_FRAME = 'tiffin-app', KEPT = 'tiffin.sound', LEVEL = 'tiffin.volume';
/** The least that is not silence. */
const LEAST = .04;
const read = (): boolean => { try { return localStorage.getItem(KEPT) === 'off'; } catch { return false; } };
const readLevel = (): number => { try { const v = Number(localStorage.getItem(LEVEL) ?? 1); return v >= LEAST && v <= 1 ? v : 1; } catch { return 1; } };
/** What an ear hears as half as loud is a quarter of it. */
export const gainOf = (level: number): number => level * level;
let on: Frame | null = null, muted = read(), level = readLevel(), touched = false, going = 0, keeping = 0;
const sounds = new WeakSet<object>(), /** Told to sound, and held back by the browser. */ waits = new WeakSet<object>(), /** As loud as the phone's own buttons say, and no other way. */ fixed = new WeakSet<object>(), heard = new Set<() => void>();
const say = (): void => { for (const f of heard) f(); };
/** Before any touch it is told 'touch': its sound comes with the first one in the work itself. */
const tell = (f: Frame | null, is: boolean, ms?: number): void => f?.contentWindow?.postMessage({ tiffin: 'sound', on: is && (touched || 'touch'), ...(ms ? { ms } : {}) }, '*');
const tellLevel = (f: Frame | null): void => f?.contentWindow?.postMessage({ tiffin: 'volume', at: gainOf(level) }, '*');
/** Another takes over: the one that goes has this long, and the two are as loud together as either (src/play/sound.ts FADE.out). */
const OVER_MS = 120;

/** This work has the screen. Told again as it loads: a page loaded anew starts silent. */
export function hear(f: Frame, anew = false): void {
  clearTimeout(going);
  if (anew && f.contentWindow) { waits.delete(f.contentWindow); fixed.delete(f.contentWindow); }
  if (on === f && !anew) return;
  if (on !== f) tell(on, false, OVER_MS);
  on = f; tellLevel(f); tell(f, !muted); say();
}
/** It has it no more. Handed from its card to Focus and back it is let go and taken in one breath, and hears nothing of it. */
export function unheard(f: Frame): void {
  if (on !== f) return;
  clearTimeout(going);
  going = window.setTimeout(() => { tell(on, false); on = null; pageSound(false); say(); }, 30);
}
/** The person's touch, for every work that is loaded. */
const pass = (): void => document.querySelectorAll<Frame>(`iframe[name^='${APP_FRAME}']`).forEach((f) => f.contentWindow?.postMessage({ tiffin: 'touch' }, '*'));
export function mute(is: boolean): void {
  muted = is; touched = true; if (!is) { pass(); tellLevel(on); } tell(on, !is); if (is) pageSound(false);
  try { localStorage.setItem(KEPT, is ? 'off' : 'on'); } catch { /* for this visit only */ }
  say();
}
/** As loud as this, 0 to 1. None at all is the switch off, and on again is `back`; from there up it is on. */
export function loud(at: number, back = level): void {
  if (at < LEAST) { level = back; if (!muted) mute(true); return; }
  level = Math.min(1, at); tellLevel(on); if (muted) mute(false); else say();
  clearTimeout(keeping); keeping = window.setTimeout(() => { try { localStorage.setItem(LEVEL, String(Math.round(level * 100) / 100)); } catch { /* for this visit only */ } }, 200);
}
export const useLevel = (): number => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => level, () => 1);
/** Whether how loud the work on the screen is can be set here at all. */
export const useSettable = (): boolean => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => !(on?.contentWindow && fixed.has(on.contentWindow)), () => true);
/** What the switch shows: nothing while the work on the screen has nothing to be heard. */
const now = (): 'on' | 'off' | null => (on?.contentWindow && sounds.has(on.contentWindow) ? (muted || !touched || waits.has(on.contentWindow) ? 'off' : 'on') : null);
export const useHeard = (): 'on' | 'off' | null => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, now, () => null);

if (typeof document !== 'undefined') {
  const touch = (e: Event): void => {
    // The switch says it itself, as it is let go (Sound.tsx).
    if ((e.target as Element | null)?.closest?.('.sound')) return;
    const first = !touched; touched = true;
    if (first) say();
    if (muted) return;
    pass();
    if (first) tell(on, true);
  };
  for (const k of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, touch, { capture: true, passive: true });
  addEventListener('message', (e) => {
    const m = e.data as { tiffin?: unknown } | null, w = e.source;
    if (!w || !m) return;
    // It has something to be heard, or it is: only the one on the screen is asked for.
    if (m.tiffin === 'sounds') { sounds.add(w); say(); } else if (m.tiffin === 'audio' && w === on?.contentWindow) { if (!muted) pageSound(true); }
    else if (m.tiffin === 'waits') { if ((m as { on?: unknown }).on === true) waits.add(w); else waits.delete(w); say(); }
    else if (m.tiffin === 'fixed') { if ((m as { on?: unknown }).on === true) fixed.add(w); else fixed.delete(w); say(); }
    // A touch in the work itself is one too.
    else if (m.tiffin === 'touched' && w === on?.contentWindow) { touched = true; say(); }
  });
}
