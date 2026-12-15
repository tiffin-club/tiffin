/*
 * Hearing the person while they hold the microphone (owner 12-13): the words are made by ElevenLabs Scribe on its servers,
 * never by the browser's own speech recognition. The worker gives a single-use token for one hold (src/hear/hear.ts);
 * the microphone's sound is taken as plain samples (Web Audio), made 16 kHz 16-bit PCM here, and streamed to Scribe's
 * socket as it comes. Plain samples are what Scribe takes, so the formats a phone records in (iOS: mp4/aac) never come
 * into it, and nothing waits for a file.
 *
 * Everything that can start at the press starts at once and side by side: the microphone, the token, the socket. Sound
 * taken before the socket is open waits in order and goes first.
 */

export const RATE = 16_000;
/** A hold this short is a slip of the finger: nothing is heard and nothing is kept against the day. */
export const SLIP_MS = 250;
/** After the finger lifts, how long the last words may take to come back before what was heard stands. */
const LAST_MS = 1500;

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

export function base64(samples: Int16Array): string {
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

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

/** Why a hold heard nothing: the microphone was refused, the day's seconds are spent, or Scribe could not be reached. */
export type Miss = 'refused' | 'spent' | 'down';

/**
 * Whether hearing is here at all (a key and a day set on the server); asked once. 'off' is a server that has none (it
 * answers 404, HEAR_NOT_HERE); 'unknown' is a question that did not get through, about which nothing is drawn.
 */
let here: Promise<'ready' | 'off' | 'unknown'> | null = null;
export const hearingHere = (): Promise<'ready' | 'off' | 'unknown'> => (here ??= fetch('/api/hear', { credentials: 'same-origin' })
  .then((r) => (r.ok ? 'ready' : r.status === 404 ? 'off' : 'unknown'), () => 'unknown'));

export interface Hold {
  /** The finger lifted: the last words, settled. */
  stop: () => Promise<string>;
  /** Dropped: nothing more is said. */
  cancel: () => void;
}

/**
 * Starts hearing at once (call it inside the press itself, so a phone lets the sound start). `hint` is the agent's last
 * line, given to Scribe as what came before, so it leans toward the talk's language without fixing it.
 */
export function listen({ hint, onWords, onLevel, onMiss, onEnd }: {
  hint: string; onWords: (w: Words) => void; onLevel: (level: number) => void; onMiss: (why: Miss) => void; /** Scribe closed the hold itself (its minute ran out). */ onEnd: () => void;
}): Hold {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ac = new Ctx();
  void ac.resume();
  const t0 = performance.now();
  let w: Words = { said: '', soon: '' }, over = false, first = true, opened = 0, id = '';
  let stream: MediaStream | null = null, node: ScriptProcessorNode | null = null, ws: WebSocket | null = null;
  const waiting: Int16Array[] = [];
  let settled: ((text: string) => void) | null = null;

  const chunk = (samples: Int16Array, commit: boolean): string => {
    const m: Record<string, unknown> = { message_type: 'input_audio_chunk', audio_base_64: base64(samples), commit, sample_rate: RATE };
    if (first && hint) m.previous_text = hint.slice(-300);
    first = false;
    return JSON.stringify(m);
  };
  const send = (samples: Int16Array, commit = false): void => {
    if (ws?.readyState === WebSocket.OPEN) ws.send(chunk(samples, commit)); else waiting.push(samples);
  };
  const quiet = (): void => {
    node?.disconnect(); node = null;
    stream?.getTracks().forEach((t) => t.stop()); stream = null;
    if (ac.state !== 'closed') void ac.close();
  };
  const settle = (): void => {
    const used = opened ? (performance.now() - opened) / 1000 : 0;
    if (id) void fetch('/api/hear/done', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: JSON.stringify({ id, seconds: used }) }).catch(() => {});
    id = '';
  };
  const finish = (): void => {
    if (settled) { const s = settled; settled = null; s(whole(w)); }
    if (ws && ws.readyState <= WebSocket.OPEN) ws.close();
    settle();
  };
  /** Where it failed goes to the server's log: the microphone, the token, the socket, or Scribe's own error. */
  const trace = (stage: string, detail = ''): void => {
    void fetch('/api/hear/log', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: JSON.stringify({ stage, detail }) }).catch(() => {});
  };
  const miss = (why: Miss, stage: string = why, detail = ''): void => { if (over) return; over = true; trace(stage, detail); quiet(); finish(); onMiss(why); };

  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }).then((s) => {
    if (over) { s.getTracks().forEach((t) => t.stop()); return; }
    stream = s;
    const src = ac.createMediaStreamSource(s);
    node = ac.createScriptProcessor(2048, 1, 1);
    node.onaudioprocess = (e) => {
      const input = e.inputBuffer.getChannelData(0);
      let sum = 0;
      for (let i = 0; i < input.length; i += 4) sum += input[i]! * input[i]!;
      onLevel(Math.min(1, Math.sqrt(sum / (input.length / 4)) * 8));
      send(pcm16(input, ac.sampleRate));
    };
    src.connect(node); node.connect(ac.destination);
  }, (e: unknown) => miss(e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'refused' : 'down', 'microphone', e instanceof Error ? e.name + ' ' + e.message : ''));

  fetch('/api/hear', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: '{}' }).then(async (r) => {
    if (!r.ok) { const b = (await r.json().catch(() => ({}))) as { upstream?: number; why?: string }; miss(r.status === 429 ? 'spent' : 'down', 'token', `${r.status} upstream ${b.upstream ?? ''} ${b.why ?? ''}`); return; }
    const t = (await r.json()) as { id: string; url: string; seconds: number };
    id = t.id;
    if (over && !settled) { settle(); return; }
    ws = new WebSocket(t.url);
    ws.onopen = () => {
      opened = performance.now();
      const lifted = Boolean(settled);
      while (waiting.length) { const s = waiting.shift()!; ws!.send(chunk(s, lifted && !waiting.length)); }
      if (lifted && first) ws!.send(chunk(new Int16Array(RATE / 10), true));
    };
    ws.onmessage = (e) => {
      let m: { message_type?: string; text?: string; error?: string };
      try { m = JSON.parse(String(e.data)) as typeof m; } catch { return; }
      w = words(w, m);
      onWords(w);
      if (m.message_type === 'committed_transcript' && settled) finish();
      if (m.error && m.message_type === 'quota_exceeded') miss('spent', 'scribe', m.message_type);
      else if (m.error || /error|exceeded|limit/.test(m.message_type ?? '')) miss('down', 'scribe', `${m.message_type ?? ''} ${m.error ?? ''}`);
    };
    ws.onclose = () => { if (!over) { over = true; quiet(); settle(); onEnd(); } else finish(); };
    ws.onerror = () => { if (!opened) miss('down', 'socket', 'never opened'); };
  }, (e: unknown) => miss('down', 'token', e instanceof Error ? e.message : 'network'));

  return {
    stop: () => new Promise<string>((ok) => {
      if (over) { ok(whole(w)); return; }
      over = true;
      quiet();
      if (performance.now() - t0 < SLIP_MS) { ok(''); finish(); return; }
      settled = ok;
      // The last sound goes with the word to settle; when the socket is not open yet, it settles as soon as it opens.
      if (ws?.readyState === WebSocket.OPEN) ws.send(chunk(new Int16Array(RATE / 10), true));
      setTimeout(finish, LAST_MS + (opened ? 0 : 2500));
    }),
    cancel: () => { if (over && !settled) return; over = true; settled = null; quiet(); finish(); },
  };
}
