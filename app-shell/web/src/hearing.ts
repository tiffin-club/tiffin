/*
 * Hearing what the person says over a page (AskLine.tsx, and StageTalk.tsx where the place has agents). The words are made by ElevenLabs Scribe,
 * never by the browser's own speech recognition: the worker gives a token for one hearing (src/hear/hear.ts), and the
 * microphone's sound goes to Scribe's socket as 16 kHz 16-bit samples, as it comes. The microphone, the token and the socket
 * start side by side; sound taken before the socket is open waits in order and goes first. While it hears, the works on the
 * screen play on without their sound (src/play/sound.ts), so what reaches the microphone is the person.
 */
import { pageHears } from './sound/session.js';
import EAR from './ear.worklet.js?url';

export const RATE = 16_000;
/** A phrase Scribe has settled, and this long with nothing after it: the person has said what they had to say. */
export const QUIET_MS = 1200;
/** Once it is stopped, how long the last words may take before what was heard stands. */
const LAST_MS = 1500, OPENING_MS = 2500;
/** Stopped, it hears this much more: a finger is off the glass before the last syllable is out of the phone. */
export const TAIL_MS = 250;
/** Sound goes to Scribe in pieces of this many samples at least (a tenth of a second), as it asks for. */
const PIECE = RATE / 10;
/** Louder than this is somebody speaking; a phrase settles after more than SETTLED_MS of quiet, so a voice since then is not in it. */
const VOICE = .01, SETTLED_MS = 1000;

/**
 * Mono samples at `from` Hz to 16-bit samples at 16 kHz, piece after piece of one sound: what is above 8 kHz is taken out first, or
 * it would fold down into the voice, and where one piece ends the next goes on, with no sample lost between them.
 */
export function to16k(from: number): (input: Float32Array) => Int16Array {
  const k = from / RATE, half = k > 1 ? Math.ceil(16 * k) : 0, cut = .46 / Math.max(1, k);
  let kept = new Float32Array(half), at = half;
  /** A windowed sinc, `d` samples from its middle. */
  const tap = (d: number): number => (d === 0 ? 2 * cut : Math.sin(2 * Math.PI * cut * d) / (Math.PI * d)) * (.42 + .5 * Math.cos(Math.PI * d / (half + 1)) + .08 * Math.cos(2 * Math.PI * d / (half + 1)));
  return (input) => {
    const x = new Float32Array(kept.length + input.length); x.set(kept); x.set(input, kept.length);
    const out = new Int16Array(Math.max(0, Math.ceil((x.length - half - at) / k)));
    let n = 0;
    for (; at < x.length - half && n < out.length; at += k) {
      const mid = Math.floor(at), off = at - mid;
      let v = 0;
      if (!half) v = x[mid]!; else for (let j = -half + 1; j <= half; j++) v += x[mid + j]! * tap(j - off);
      v = Math.max(-1, Math.min(1, v)); out[n++] = v < 0 ? Math.round(v * 0x8000) : Math.round(v * 0x7fff);
    }
    const gone = Math.min(x.length, Math.max(0, Math.floor(at) - half)); kept = x.slice(gone); at -= gone;
    return out.subarray(0, n);
  };
}
const base64 = (samples: Int16Array): string => {
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

/** What Scribe has said so far: the words it has settled, and the ones it may still change. */
export interface Words { said: string; soon: string }
/** Scribe's answers, one at a time, into the words so far. An answer that is neither leaves them as they were. */
export function words(w: Words, m: { message_type?: string; text?: string }): Words {
  const t = (m.text ?? '').trim();
  if (m.message_type === 'partial_transcript') return { said: w.said, soon: t };
  if (m.message_type === 'committed_transcript') return { said: [w.said, t].filter(Boolean).join(' '), soon: '' };
  return w;
}
export const whole = (w: Words): string => [w.said, w.soon].filter(Boolean).join(' ');

/** Why nothing was heard: the microphone was refused, the day's seconds are spent, or Scribe could not be reached. */
export type Miss = 'refused' | 'spent' | 'down';
export const missSaid = (why: Miss): string => (why === 'refused' ? 'Microphone is off for tiffin' : why === 'spent' ? 'That is all the listening for today' : 'That did not go through');

/** Where this ear calls the worker: the app's own origin (no base), or a packaged TV's (base) with its bearer headers. */
export interface HearingPlace { base?: string; headers?: Record<string, string> }
const here = new Map<string, Promise<boolean>>();
/** Whether this place hears at all; asked once, and again where the question did not get through. */
export const hearingHere = (place: HearingPlace = {}): Promise<boolean> => {
  const base = place.base ?? '', key = base + '|' + JSON.stringify(place.headers ?? {});
  const had = here.get(key);
  if (had) return had;
  const p = fetch(base + '/api/hear', { credentials: base ? 'omit' : 'same-origin', ...(place.headers ? { headers: place.headers } : {}) }).then((r) => r.ok, () => { here.delete(key); return false; });
  here.set(key, p);
  return p;
};

export interface Hearing { /** No more is heard; the words, once the last are settled. */ stop: () => Promise<string>; /** Dropped, with what was said. */ cancel: () => void }

/** Starts hearing at once. `onRest`: they said something and have gone quiet; `onEnd`: Scribe closed it, its time over. */
export function listen({ onWords, onLevel, onRest, onMiss, onEnd }: { onWords: (w: Words) => void; onLevel: (level: number) => void; onRest: () => void; onMiss: (why: Miss) => void; onEnd: () => void }, place: HearingPlace = {}): Hearing {
  const base = place.base ?? '', hdr = place.headers ?? {};
  const ac = new AudioContext(), post = (path: string, b: object): void => { void fetch(base + path, { method: 'POST', credentials: base ? 'omit' : 'same-origin', keepalive: true, headers: { 'content-type': 'application/json', 'x-tiffin': '1', ...hdr }, body: JSON.stringify(b) }).catch(() => {}); };
  void ac.resume();
  let w: Words = { said: '', soon: '' }, over = false, opened = 0, id = '', rest = 0;
  let stream: MediaStream | null = null, node: AudioNode | null = null, ws: WebSocket | null = null, settled: ((text: string) => void) | null = null;
  /** When a voice was last heard, and when Scribe last settled a phrase; `asked`: stopped, and it is to settle what it has. */
  let voiced = -Infinity, phrase = -Infinity, asked = false, open = true;
  const hush = new Int16Array(RATE / 10), small = to16k(ac.sampleRate);
  let waiting: Int16Array[] = [];
  const unsaid = (): boolean => Boolean(w.soon) || voiced > phrase - SETTLED_MS;
  /** What has gathered goes, once it is a piece (or at all, where it is the last), and only where the socket is open. */
  const send = (all = false): void => {
    const n = waiting.reduce((m, x) => m + x.length, 0); if (ws?.readyState !== WebSocket.OPEN || !n || (!all && n < PIECE)) return;
    // A second at most in one piece: what waited for the socket is longer.
    const whole = new Int16Array(n); let at = 0; for (const x of waiting) { whole.set(x, at); at += x.length; } waiting = [];
    for (let i = 0; i < n; i += RATE) ws.send(chunk(whole.subarray(i, i + RATE)));
  };
  // The page may have the microphone and sound at once (sound/session.ts), said before it is asked for; the works are quiet for as long.
  const works = (on: boolean): void => { pageHears(on); document.querySelectorAll('iframe').forEach((f) => f.contentWindow?.postMessage({ tiffin: 'hush', on }, '*')); };
  works(true);
  const chunk = (samples: Int16Array, commit = false): string => JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: base64(samples), commit, sample_rate: RATE });
  const quiet = (): void => { if (open) { open = false; works(false); } clearTimeout(rest); node?.disconnect(); node = null; stream?.getTracks().forEach((t) => t.stop()); stream = null; if (ac.state !== 'closed') void ac.close(); };
  /** What was not used of the day goes back to it. */
  const settle = (): void => { if (id) post('/api/hear/done', { id, seconds: opened ? (performance.now() - opened) / 1000 : 0 }); id = ''; };
  const finish = (): void => { const s = settled; settled = null; s?.(whole(w)); if (ws && ws.readyState <= WebSocket.OPEN) ws.close(); settle(); };
  /** Where it failed goes to the server's log: the microphone, the token, the socket, or Scribe's own error. */
  const miss = (why: Miss, stage: string, detail: string): void => { if (over) return; over = true; post('/api/hear/log', { stage, detail }); quiet(); finish(); onMiss(why); };

  const worklet: Promise<boolean> = ac.audioWorklet ? ac.audioWorklet.addModule(EAR).then(() => true, () => false) : Promise.resolve(false);
  void (async () => {
    try {
      if (!navigator.mediaDevices) throw new Error('no media devices');
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      if (over) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      // Safari lets the sound run once the page has the microphone, where the press came before this file.
      void ac.resume();
      const take = (input: Float32Array): void => {
        let sum = 0;
        for (let i = 0; i < input.length; i += 4) sum += input[i]! * input[i]!;
        const loud = Math.sqrt(sum / (input.length / 4));
        if (loud > VOICE) voiced = performance.now();
        onLevel(Math.min(1, loud * 8)); waiting.push(small(input)); send();
      };
      const mic = ac.createMediaStreamSource(s);
      if (await worklet) { const n = new AudioWorkletNode(ac, 'ear', { channelCount: 1, channelCountMode: 'explicit' }); n.port.onmessage = (e: MessageEvent<Float32Array>) => { if (node === n) take(e.data); }; node = n; }
      // A browser that will not take it there (a packaged TV's old one) has it on the screen's own thread.
      else { const n = ac.createScriptProcessor(4096, 1, 1); n.onaudioprocess = (e) => take(e.inputBuffer.getChannelData(0)); node = n; }
      if (!stream) { node = null; return; }
      mic.connect(node); node.connect(ac.destination);
    } catch (e) { miss(e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'refused' : 'down', 'microphone', e instanceof Error ? `${e.name} ${e.message}` : ''); }
  })();

  fetch(base + '/api/hear', { method: 'POST', credentials: base ? 'omit' : 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1', ...hdr }, body: '{}' }).then(async (r) => {
    if (!r.ok) { const b = (await r.json().catch(() => ({}))) as { upstream?: number; why?: string }; miss(r.status === 429 ? 'spent' : 'down', 'token', `${r.status} upstream ${b.upstream ?? ''} ${b.why ?? ''}`); return; }
    const t = (await r.json()) as { id: string; url: string };
    id = t.id;
    if (over && !settled) { settle(); return; }
    const s = ws = new WebSocket(t.url);
    s.onopen = () => { opened = performance.now(); send(true); if (asked) s.send(chunk(hush, true)); };
    s.onmessage = (e) => {
      let m: { message_type?: string; text?: string; error?: string };
      try { m = JSON.parse(String(e.data)) as typeof m; } catch { return; }
      const was = w; w = words(w, m);
      if (w !== was) onWords(w);
      if (m.message_type === 'committed_transcript') phrase = performance.now();
      // Stopped, the phrase it settles is the last; one it settled by itself before it was asked is, where nothing was said after it.
      if (settled && (m.message_type === 'committed_transcript' ? asked || !unsaid() : asked && /insufficient_audio|commit_throttled/.test(m.message_type ?? ''))) finish();
      else if (w !== was) { clearTimeout(rest); if (w.said && !w.soon && !over) rest = window.setTimeout(onRest, QUIET_MS); }
      if (m.error || /error|exceeded|limit/.test(m.message_type ?? '')) miss(m.message_type === 'quota_exceeded' ? 'spent' : 'down', 'scribe', `${m.message_type ?? ''} ${m.error ?? ''}`);
    };
    s.onclose = () => { if (over) { finish(); return; } over = true; quiet(); settle(); onEnd(); };
    s.onerror = () => { if (!opened) miss('down', 'socket', 'never opened'); };
  }, (e: unknown) => miss('down', 'token', e instanceof Error ? e.message : 'network'));

  return {
    stop: () => new Promise<string>((ok) => {
      if (over) { ok(whole(w)); return; }
      over = true; settled = ok;
      const last = (): void => {
        quiet(); if (!settled) return;
        if (ws?.readyState === WebSocket.OPEN) { if (!unsaid()) { finish(); return; } send(true); ws.send(chunk(hush, true)); }
        // The last sound goes with the word to settle; where the socket is not open yet, it settles as soon as it opens.
        asked = true; setTimeout(finish, LAST_MS + (opened ? 0 : OPENING_MS));
      };
      setTimeout(last, stream ? TAIL_MS : 0);
    }),
    cancel: () => { if (over && !settled) return; over = true; settled = null; quiet(); finish(); },
  };
}
