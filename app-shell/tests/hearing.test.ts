import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listen, QUIET_MS, RATE, TAIL_MS, to16k, whole, words, type Miss, type Words } from '../web/src/hearing.js';

/* What is heard over a page (web/src/hearing.ts): Scribe's answers into words, and a hearing from its start to its end. */
describe('the words', () => {
  it('stand as Scribe settles them, with the ones it may still change after them', () => {
    let w: Words = { said: '', soon: '' };
    for (const m of [{ message_type: 'session_started' }, { message_type: 'partial_transcript', text: 'make the' }, { message_type: 'committed_transcript', text: 'Make the sea warmer. ' }, { message_type: 'partial_transcript', text: 'and slower' }]) w = words(w, m);
    expect(w).toEqual({ said: 'Make the sea warmer.', soon: 'and slower' });
    expect(whole(w)).toBe('Make the sea warmer. and slower');
  });
  it('come from 16 kHz samples, whatever the microphone gives', () => {
    expect([...to16k(RATE)(new Float32Array([2, -2]))]).toEqual([32767, -32768]);
    // Piece after piece it is one sound: as many samples as were spoken, and the same ones as in one piece.
    for (const from of [44_100, 48_000, 24_000]) {
      const tone = Float32Array.from({ length: from }, (_, i) => .5 * Math.sin(2 * Math.PI * 440 * i / from)), one = to16k(from)(tone), by = to16k(from), many: number[] = [];
      for (let i = 0; i < tone.length; i += 2048) many.push(...by(tone.slice(i, i + 2048)));
      expect(many).toEqual([...one]); expect(Math.abs(many.length - RATE)).toBeLessThan(40);
      expect(Math.max(...many) / 32767).toBeCloseTo(.5, 2);
    }
    // What 16 kHz cannot hold is taken out, not folded down into the voice.
    const hiss = to16k(48_000)(Float32Array.from({ length: 48_000 }, (_, i) => .5 * Math.sin(2 * Math.PI * 11_000 * i / 48_000)));
    expect(Math.max(...hiss.slice(100)) / 32767).toBeLessThan(.001);
  });
});

describe('a hearing', () => {
  type Sent = { commit: boolean; audio_base_64: string };
  const posts: [string, unknown][] = [], hushed: boolean[] = [], session = { type: 'auto' };
  let ear: { port: { onmessage(e: { data: Float32Array }): void } };
  /** So long of somebody speaking, or of a still room, as the browser gives it. */
  const speaks = (ms: number, loud = .2): void => { for (let i = 0; i < ms * 48; i += 2048) ear.port.onmessage({ data: new Float32Array(2048).fill(loud) }); };
  /** What Scribe was given, in ms. */
  const given = (): number => socket.sent.filter((x) => !x.commit).reduce((n, x) => n + atob(x.audio_base_64).length / 2, 0) / 16;
  let socket: { readyState: number; sent: Sent[]; onopen(): void; onmessage(e: { data: string }): void; onclose(): void }, stopped = 0, refuse: string | null = null, token = 200;
  const heard: { rest: number; end: number; miss: Miss[]; words: string[] } = { rest: 0, end: 0, miss: [], words: [] };
  const say = (type: string, text: string): void => socket.onmessage({ data: JSON.stringify({ message_type: type, text }) });
  const go = async (): Promise<ReturnType<typeof listen>> => { const h = listen({ onWords: (w) => heard.words.push(whole(w)), onLevel: () => {}, onRest: () => heard.rest++, onEnd: () => heard.end++, onMiss: (w) => heard.miss.push(w) }); await vi.advanceTimersByTimeAsync(1); return h; };
  beforeEach(() => {
    vi.useFakeTimers(); posts.length = 0; stopped = 0; refuse = null; token = 200; Object.assign(heard, { rest: 0, end: 0, miss: [], words: [] });
    const node = { connect() {}, disconnect() {} };
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('AudioContext', class { state = 'running'; sampleRate = 48_000; destination = {}; async resume() {} async close() { this.state = 'closed'; } audioWorklet = { addModule: async () => {} }; createMediaStreamSource() { return node; } });
    vi.stubGlobal('AudioWorkletNode', class { port = { onmessage() {} }; connect() {} disconnect() {} constructor() { ear = this as never; } });
    hushed.length = 0; session.type = 'auto'; vi.stubGlobal('document', { querySelectorAll: () => [{ contentWindow: { postMessage: (m: { tiffin: string; on: boolean }) => { if (m.tiffin === 'hush') hushed.push(m.on); } } }] });
    vi.stubGlobal('navigator', { audioSession: session, mediaDevices: { getUserMedia: async () => { if (refuse) throw new DOMException('no', refuse); return { getTracks: () => [{ stop: () => stopped++ }] }; } } });
    vi.stubGlobal('fetch', async (path: string, o: { body?: string }) => { posts.push([path, JSON.parse(o.body ?? '{}')]); return new Response(JSON.stringify(token === 200 ? { id: 'h1', url: 'wss://x' } : { error: 'HEAR_LIMIT' }), { status: token }); });
    vi.stubGlobal('WebSocket', Object.assign(class { readyState = 0; sent: Sent[] = []; constructor() { socket = this as never; } send(m: string) { this.sent.push(JSON.parse(m) as Sent); } close() { this.readyState = 3; } }, { OPEN: 1 }));
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const opened = async (): Promise<ReturnType<typeof listen>> => { const h = await go(); socket.readyState = 1; socket.onopen(); return h; };

  it('rests once a phrase is settled and nothing follows it, and not while they go on', async () => {
    const h = await opened();
    say('committed_transcript', 'Make it night'); await vi.advanceTimersByTimeAsync(QUIET_MS - 200);
    say('partial_transcript', 'and add'); await vi.advanceTimersByTimeAsync(QUIET_MS * 2); expect(heard.rest).toBe(0);
    say('committed_transcript', 'and add snow'); await vi.advanceTimersByTimeAsync(QUIET_MS); expect(heard.rest).toBe(1);
    const said = h.stop(); await vi.advanceTimersByTimeAsync(TAIL_MS); expect(await said).toBe('Make it night and add snow');
    expect(stopped).toBe(1); expect(posts.at(-1)![0]).toBe('/api/hear/done');
  });
  it('stopped in the middle of a phrase, it waits for the last words, and not for long', async () => {
    const h = await opened(); say('partial_transcript', 'warmer lig');
    const said = h.stop(); await vi.advanceTimersByTimeAsync(TAIL_MS); expect(socket.sent.at(-1)!.commit).toBe(true); say('committed_transcript', 'Warmer light'); expect(await said).toBe('Warmer light');
    const again = await opened(); say('partial_transcript', 'slower'); const late = again.stop(); await vi.advanceTimersByTimeAsync(TAIL_MS + 1500); expect(await late).toBe('slower');
    expect(heard.rest).toBe(0);
  });
  // Owner 12-28: "the dictation … the precision is really worse". Each of these was a way a word was lost.
  it('nothing of what was said is lost: before the socket is open, between two pieces, or as the finger lifts', async () => {
    const h = await go(); speaks(3000); socket.readyState = 1; socket.onopen(); speaks(500);
    expect(given()).toBeGreaterThan(3300); expect(socket.sent.length).toBeLessThan(12);
    const said = h.stop(); speaks(TAIL_MS); await vi.advanceTimersByTimeAsync(TAIL_MS);
    expect(given()).toBeGreaterThan(3745); expect(socket.sent.at(-1)!.commit).toBe(true);
    say('committed_transcript', 'All of it'); expect(await said).toBe('All of it');
  });
  it('words after a settled phrase that Scribe has not begun to write yet are waited for, and a still room is not', async () => {
    const h = await opened(); speaks(500); await vi.advanceTimersByTimeAsync(1500); say('committed_transcript', 'Make it night.'); await vi.advanceTimersByTimeAsync(300); speaks(400);
    const said = h.stop(); await vi.advanceTimersByTimeAsync(TAIL_MS); expect(socket.sent.at(-1)!.commit).toBe(true);
    say('committed_transcript', 'And add snow.'); expect(await said).toBe('Make it night. And add snow.');
    const again = await opened(); speaks(500); await vi.advanceTimersByTimeAsync(1500); say('committed_transcript', 'Slower.'); speaks(400, 0);
    const now = again.stop(); await vi.advanceTimersByTimeAsync(TAIL_MS); expect(await now).toBe('Slower.');
  });
  it('the works on the screen are silent, and the page has the microphone and sound at once, only while it hears', async () => {
    const h = await opened(); expect([hushed, session.type]).toEqual([[true], 'play-and-record']);
    const said = h.stop(); await vi.advanceTimersByTimeAsync(TAIL_MS); await said; expect([hushed, session.type]).toEqual([[true, false], 'auto']);
    refuse = 'NotAllowedError'; await go(); expect([hushed, session.type]).toEqual([[true, false, true, false], 'auto']);
    refuse = null; (await opened()).cancel(); expect([hushed.length, hushed.at(-1), session.type]).toEqual([6, false, 'auto']);
  });
  it('dropped, the microphone is let go, the time is given back and nothing is said', async () => {
    const h = await opened(); say('committed_transcript', 'never mind'); h.cancel(); await vi.advanceTimersByTimeAsync(QUIET_MS * 2);
    expect([stopped, heard.rest, heard.end, heard.miss.length]).toEqual([1, 0, 0, 0]);
    expect(posts.filter(([p]) => p === '/api/hear/done')).toHaveLength(1);
  });
  it('says why it cannot hear: refused, spent, or not reached; and its time over, it ends', async () => {
    refuse = 'NotAllowedError'; await go(); refuse = null; token = 429; await go(); token = 502; await go();
    expect(heard.miss).toEqual(['refused', 'spent', 'down']);
    token = 200; await opened(); socket.readyState = 3; socket.onclose(); expect([heard.end, stopped]).toEqual([1, 3]);
  });
});
