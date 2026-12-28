/*
 * The page on stage sounds (2026-12-21): it made or resumed an AudioContext and said {tiffin:'audio'} (src/play/sound.ts).
 * iOS mutes Web Audio with the ring/silent switch; navigator.audioSession.type = 'playback' (Safari 16.4+) plays it as
 * media, as a video app does, because the person tapped it to start. WebKit keeps the type on the whole page, and only a
 * document the Microphone permission policy allows may set it: the app may (SHELL_PERMISSIONS), a played page may not.
 * Back to 'auto' when that page leaves the stage, so the app's own taps and air go on obeying the switch.
 */
let sounds = false, hears = 0;
function set(nav: Navigator): void {
  const s = (nav as Navigator & { audioSession?: { type: string } }).audioSession;
  if (s) try { s.type = hears ? 'play-and-record' : sounds ? 'playback' : 'auto'; } catch { /* a WebKit that refuses it */ }
}
export function pageSound(on: boolean, nav: Navigator = navigator): void { sounds = on; set(nav); }
/** The page on stage hears the microphone (phone.ts): 'playback' has none, so while it does the page both sounds and hears. One hold may begin before the last has quite ended: each says its own end. */
export function pageHears(on: boolean, nav: Navigator = navigator): void { hears += on ? 1 : -1; set(nav); }
