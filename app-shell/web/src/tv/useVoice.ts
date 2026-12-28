import { useCallback, useEffect, useRef, useState } from 'react';
import { hearingHere, listen, whole, type Hearing, type HearingPlace, type Words } from '../hearing.js';
import { voiceMissSaid, type VoiceMissReason } from './tvVoice.js';

/*
 * The TV's ear, as the app's own: hearing.ts (the SAME client the app's talk uses) asks the worker for one single-use
 * Scribe token (POST /api/hear, src/hear/hear.ts), opens the microphone and streams 16 kHz sound to ElevenLabs over the
 * wss://api.elevenlabs.io socket the shell's CSP already allows. Nothing is faked here: when the TV cannot hear — no
 * token route, no sign-in on the TV, no microphone or a refused one, the day spent — the reason is said out loud.
 *
 * On a Samsung TV the remote's own mic key is held by Samsung's Bixby/Alexa, not by an app, so listening starts from the
 * on-screen 🎤 말하기 pill (OK) or the keyboard's `v`; the microphone the page can open is the set's own (Tizen WebEngine
 * may not expose one at all — that is the `nomic` answer, and the paired phone is the ear then).
 */
export type VoiceState = 'idle' | 'starting' | 'listening' | 'error';

export interface Voice {
  state: VoiceState;
  words: Words;
  level: number;
  miss: VoiceMissReason | null;
  /** Whether the worker answers /api/hear at all: asked once on the first press (unknown until then). */
  hearable: 'unknown' | 'yes' | 'no';
  start: () => Promise<void>;
  stop: () => Promise<void>;
  cancel: () => void;
  dismiss: () => void;
}

/** Whether this device lets a page open a microphone at all (a Tizen TV browser often does not). */
export const canOpenMic = (nav: unknown = typeof navigator === 'undefined' ? undefined : navigator): boolean => {
  const devices = (nav as { mediaDevices?: { getUserMedia?: unknown } } | undefined)?.mediaDevices;
  return typeof devices?.getUserMedia === 'function';
};

const signedIn = async (place: HearingPlace): Promise<boolean> => {
  // A paired TV carries its own bearer token (the worker takes it as the person, src/hear/hear.ts); everyone else, the cookie.
  if (place.headers?.authorization) return true;
  const r = await fetch((place.base ?? '') + '/api/me', { credentials: place.base ? 'omit' : 'same-origin' }).catch(() => null);
  if (!r?.ok) return false;
  const me = (await r.json().catch(() => null)) as { person?: unknown } | null;
  return Boolean(me?.person);
};

/** `place`: where the ear calls the worker — the app's own origin by default; a packaged TV passes its origin and bearer token. */
export function useVoice(onHeard: (text: string) => void, place: HearingPlace = {}): Voice {
  const where = useRef(place);
  where.current = place;
  const [state, setState] = useState<VoiceState>('idle');
  const [words, setWords] = useState<Words>({ said: '', soon: '' });
  const [level, setLevel] = useState(0);
  const [miss, setMiss] = useState<VoiceMissReason | null>(null);
  const [hearable, setHearable] = useState<'unknown' | 'yes' | 'no'>('unknown');
  const hearing = useRef<Hearing | null>(null);
  const heard = useRef(onHeard);
  const busy = useRef(false);
  const alive = useRef(true);
  heard.current = onHeard;
  useEffect(() => () => { alive.current = false; hearing.current?.cancel(); hearing.current = null; }, []);

  const fail = useCallback((why: VoiceMissReason): void => {
    hearing.current = null; busy.current = false;
    if (!alive.current) return;
    setLevel(0); setState('error'); setMiss(why);
  }, []);

  const stop = useCallback(async (): Promise<void> => {
    const h = hearing.current;
    if (!h || busy.current) return;
    busy.current = true;
    hearing.current = null;
    const text = await h.stop();
    busy.current = false;
    if (!alive.current) return;
    setState('idle'); setLevel(0); setWords({ said: '', soon: '' });
    if (text.trim()) heard.current(text.trim());
  }, []);

  const start = useCallback(async (): Promise<void> => {
    if (hearing.current || state === 'starting' || state === 'listening') return;
    setMiss(null); setWords({ said: '', soon: '' });
    let ok = hearable === 'yes';
    if (hearable === 'unknown') {
      ok = await hearingHere(where.current);
      if (alive.current) setHearable(ok ? 'yes' : 'no');
    }
    if (!ok) { fail('noserver'); return; }
    if (!canOpenMic()) { fail('nomic'); return; }
    if (!(await signedIn(where.current))) { fail('signin'); return; }
    if (!alive.current) return;
    setState('starting');
    const h = listen({
      onWords: (w) => { if (alive.current) setWords(w); },
      onLevel: (l) => { if (alive.current) setLevel(l); },
      onRest: () => { void stop(); },
      onMiss: (why) => fail(why === 'refused' ? 'mic' : why === 'spent' ? 'spent' : 'down'),
      onEnd: () => { hearing.current = null; busy.current = false; if (alive.current) { setState('idle'); setLevel(0); } },
    }, where.current);
    hearing.current = h;
    setState('listening');
  }, [state, hearable, fail, stop]);

  const cancel = useCallback((): void => {
    hearing.current?.cancel();
    hearing.current = null; busy.current = false;
    setWords({ said: '', soon: '' }); setLevel(0); setState('idle');
  }, []);

  const dismiss = useCallback((): void => { setMiss(null); setState('idle'); }, []);

  return { state, words, level, miss, hearable, start, stop, cancel, dismiss };
}

/** What the voice panel says under the mic while it listens. */
export const heardText = (w: Words): string => whole(w);
export const missText = (why: VoiceMissReason | null): string => (why ? voiceMissSaid(why) : '');
