/*
 * Hearing what the person says over a page (AskLine.tsx, and StageTalk.tsx where the place has agents). The words are made by ElevenLabs Scribe,
 * never by the browser's own speech recognition: the worker gives a token for one hearing (src/hear/hear.ts), and the
 * microphone's sound goes to Scribe's socket as 16 kHz 16-bit samples, as it comes. The microphone, the token and the socket
 * start side by side; sound taken before the socket is open waits in order and goes first.
 */

export const RATE = 16_000;
/** A phrase Scribe has settled, and this long with nothing after it: the person has said what they had to say. */
export const QUIET_MS = 1200;
/** Once it is stopped, how long the last words may take before what was heard stands. */
const LAST_MS = 1500, OPENING_MS = 2500;

/** Mono samples at `from` Hz to 16-bit samples at 16 kHz, averaging what falls in each new sample (speech needs no more). */
export function pcm16(input: Float32Array, from: number): Int16Array {
  const k = from / RATE, n = Math.floor(input.length / k), out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * k), b = Math.min(input.length, Math.max(a + 1, Math.floor((i + 1) * k)));
    let s = 0;
    for (let j = a; j < b; j++) s += input[j]!;
    const v = Math.max(-1, Math.min(1, s / (b - a)));
    out[i] = v < 0 ? Math.round(v * 0x8000) : Math.round(v * 0x7fff);
  }
  return out;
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
  let stream: MediaStream | null = null, node: ScriptProcessorNode | null = null, ws: WebSocket | null = null, settled: ((text: string) => void) | null = null;
  const waiting: Int16Array[] = [], hush = new Int16Array(RATE / 10);
  const chunk = (samples: Int16Array, commit = false): string => JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: base64(samples), commit, sample_rate: RATE });
  const quiet = (): void => { clearTimeout(rest); node?.disconnect(); node = null; stream?.getTracks().forEach((t) => t.stop()); stream = null; if (ac.state !== 'closed') void ac.close(); };
  /** What was not used of the day goes back to it. */
  const settle = (): void => { if (id) post('/api/hear/done', { id, seconds: opened ? (performance.now() - opened) / 1000 : 0 }); id = ''; };
  const finish = (): void => { const s = settled; settled = null; s?.(whole(w)); if (ws && ws.readyState <= WebSocket.OPEN) ws.close(); settle(); };
  /** Where it failed goes to the server's log: the microphone, the token, the socket, or Scribe's own error. */
  const miss = (why: Miss, stage: string, detail: string): void => { if (over) return; over = true; post('/api/hear/log', { stage, detail }); quiet(); finish(); onMiss(why); };

  void (async () => {
    try {
      if (!navigator.mediaDevices) throw new Error('no media devices');
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      if (over) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      // Safari lets the sound run once the page has the microphone, where the press came before this file.
      void ac.resume();
      node = ac.createScriptProcessor(2048, 1, 1);
      node.onaudioprocess = (e) => {
        const input = e.inputBuffer.getChannelData(0), samples = pcm16(input, ac.sampleRate);
        let sum = 0;
        for (let i = 0; i < input.length; i += 4) sum += input[i]! * input[i]!;
        onLevel(Math.min(1, Math.sqrt(sum / (input.length / 4)) * 8));
        if (ws?.readyState === WebSocket.OPEN) ws.send(chunk(samples)); else waiting.push(samples);
      };
      ac.createMediaStreamSource(s).connect(node); node.connect(ac.destination);
    } catch (e) { miss(e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'refused' : 'down', 'microphone', e instanceof Error ? `${e.name} ${e.message}` : ''); }
  })();

  fetch(base + '/api/hear', { method: 'POST', credentials: base ? 'omit' : 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1', ...hdr }, body: '{}' }).then(async (r) => {
    if (!r.ok) { const b = (await r.json().catch(() => ({}))) as { upstream?: number; why?: string }; miss(r.status === 429 ? 'spent' : 'down', 'token', `${r.status} upstream ${b.upstream ?? ''} ${b.why ?? ''}`); return; }
    const t = (await r.json()) as { id: string; url: string };
    id = t.id;
    if (over && !settled) { settle(); return; }
    const s = ws = new WebSocket(t.url);
    s.onopen = () => { opened = performance.now(); for (const x of waiting.splice(0)) s.send(chunk(x)); if (settled) s.send(chunk(hush, true)); };
    s.onmessage = (e) => {
      let m: { message_type?: string; text?: string; error?: string };
      try { m = JSON.parse(String(e.data)) as typeof m; } catch { return; }
      const was = w; w = words(w, m);
      if (w !== was) onWords(w);
      if (m.message_type === 'committed_transcript' && settled) finish();
      else if (w !== was) { clearTimeout(rest); if (w.said && !w.soon && !over) rest = window.setTimeout(onRest, QUIET_MS); }
      if (m.error || /error|exceeded|limit/.test(m.message_type ?? '')) miss(m.message_type === 'quota_exceeded' ? 'spent' : 'down', 'scribe', `${m.message_type ?? ''} ${m.error ?? ''}`);
    };
    s.onclose = () => { if (over) { finish(); return; } over = true; quiet(); settle(); onEnd(); };
    s.onerror = () => { if (!opened) miss('down', 'socket', 'never opened'); };
  }, (e: unknown) => miss('down', 'token', e instanceof Error ? e.message : 'network'));

  return {
    stop: () => new Promise<string>((ok) => {
      if (over) { ok(whole(w)); return; }
      over = true; quiet();
      settled = ok;
      // The last sound goes with the word to settle; where the socket is not open yet, it settles as soon as it opens.
      if (ws?.readyState === WebSocket.OPEN) { if (!w.soon && w.said) { finish(); return; } ws.send(chunk(hush, true)); }
      setTimeout(finish, LAST_MS + (opened ? 0 : OPENING_MS));
    }),
    cancel: () => { if (over && !settled) return; over = true; settled = null; quiet(); finish(); },
  };
}
