/*
 * Tiffin TV's remote: one action per button, whichever way it came — a Samsung SolarCell remote's Tizen keyCode (10009
 * Return, 10252 Play/Pause, 427/428 the channel rocker, 403-406 the four colours a keyboard or an older set still sends),
 * a keyboard's key name (a PC plugged into the TV, or a browser preview), or the keyCodes a DOM keyboard sends.
 *
 * The white SolarCell remote (2022+) has no Rewind/Fast-forward and no separate colour buttons: its face is the D-pad ring
 * and OK, ↩, 🏠, ⏯, the volume/channel rocker, mute, 123/settings, the mic key (which Samsung's own Bixby/Alexa holds, not
 * an app) and the stream keys. So the TV never asks for a key this remote does not have — the colours and the media keys
 * below stay mapped for a keyboard or an older remote and are not drawn in the hints (Stage.tsx).
 * Kept DOM-free, so the map is held by tests/tv-keys.test.ts.
 */
export type TvAction =
  | 'left' | 'right' | 'up' | 'down' | 'ok' | 'back'
  | 'playpause' | 'play' | 'pause' | 'rew' | 'ff'
  | 'chup' | 'chdown'
  | 'red' | 'green' | 'yellow' | 'blue'
  | 'voice';

/** Tizen's keyCodes (tizen.tvinputdevice): the remote's Return, channel rocker, media and colour keys have no DOM standard. */
export const TIZEN_KEYS: Readonly<Record<number, TvAction>> = {
  37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok',
  10009: 'back', 10252: 'playpause', 415: 'play', 19: 'pause', 412: 'rew', 417: 'ff',
  427: 'chup', 428: 'chdown',
  403: 'red', 404: 'green', 405: 'yellow', 406: 'blue',
};

/** What a standard keyboard (or a newer Tizen's key names) calls the same buttons; `v` is the keyboard's voice key. */
export const TV_NAMES: Readonly<Record<string, TvAction>> = {
  ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', Enter: 'ok',
  Escape: 'back', Backspace: 'back', BrowserBack: 'back', GoBack: 'back', XF86Back: 'back',
  MediaPlayPause: 'playpause', MediaPlay: 'play', MediaPause: 'pause', MediaRewind: 'rew', MediaFastForward: 'ff',
  ChannelUp: 'chup', ChannelDown: 'chdown',
  ColorF0Red: 'red', ColorF1Green: 'green', ColorF2Yellow: 'yellow', ColorF3Blue: 'blue',
  v: 'voice', V: 'voice',
};

/** The button a key event stands for, or null for a key the TV does not use. A name the keyboard knows wins over its keyCode. */
export function actionOf(key: string | undefined, keyCode: number | undefined): TvAction | null {
  return (key ? TV_NAMES[key] : undefined) ?? (keyCode ? TIZEN_KEYS[keyCode] : undefined) ?? null;
}

/**
 * The media and colour keys a Tizen TV hands an app only once it registers them with tizen.tvinputdevice.registerKey.
 * The arrows, OK, Return and the channel rocker come to every app unasked. Every name here is a valid Tizen TV key name
 * (webapis.tv.input.TVInputDevice) and is registered on its known key: a TV that does not know one leaves the rest standing.
 */
export const TIZEN_REGISTER = [
  'MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaRewind', 'MediaFastForward',
  'ChannelUp', 'ChannelDown',
  'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue',
] as const;

export interface TizenHost {
  tvinputdevice?: { registerKey?: (key: string) => void };
  application?: { getCurrentApplication?: () => { exit?: () => void } | null };
}

/** The Tizen object the TV's WebEngine puts on the window; absent in a browser. */
export const tizenOf = (w: unknown): TizenHost | undefined => (w as { tizen?: TizenHost } | null | undefined)?.tizen;

/** Registers the remote's media, channel and colour keys where the page runs in a Tizen TV app; returns the keys it registered. */
export function registerTvKeys(tizen: TizenHost | undefined): string[] {
  const device = tizen?.tvinputdevice, register = device?.registerKey;
  if (!register) return [];
  const done: string[] = [];
  for (const key of TIZEN_REGISTER) {
    try { register.call(device, key); done.push(key); } catch { /* a TV that does not know this key */ }
  }
  return done;
}

/** Leaves the Tizen app (the remote's Return, confirmed). False in a browser, where there is no app to close. */
export function exitTv(tizen: TizenHost | undefined): boolean {
  try {
    const app = tizen?.application?.getCurrentApplication?.();
    if (!app || typeof app.exit !== 'function') return false;
    app.exit();
    return true;
  } catch { return false; }
}
