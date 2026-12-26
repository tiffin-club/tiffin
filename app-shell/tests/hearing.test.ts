import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listen, pcm16, QUIET_MS, RATE, whole, words, type Miss, type Words } from '../web/src/hearing.js';

/* What is heard over a page (web/src/hearing.ts): Scribe's answers into words, and a hearing from its start to its end. */
describe('the words', () => {
  it('stand as Scribe settles them, with the ones it may still change after them', () => {
    let w: Words = { said: '', soon: '' };
    for (const m of [{ message_type: 'session_started' }, { message_type: 'partial_transcript', text: 'make the' }, { message_type: 'committed_transcript', text: 'Make the sea warmer. ' }, { message_type: 'partial_transcript', text: 'and slower' }]) w = words(w, m);
    expect(w).toEqual({ said: 'Make the sea warmer.', soon: 'and slower' });
    expect(whole(w)).toBe('Make the sea warmer. and slower');
  });
  it('come from 16 kHz samples, whatever the microphone gives', () => {
    expect(pcm16(new Float32Array(4800).fill(.5), 48_000)).toHaveLength(1600);
    expect([...pcm16(new Float32Array([2, -2]), RATE)]).toEqual([32767, -32768]);
  });
});

describe('a hearing', () => {
  const posts: [string, unknown][] = [];
  let socket: { readyState: number; sent: { commit: boolean }[]; onopen(): void; onmessage(e: { data: string }): void; onclose(): void }, stopped = 0, refuse: string | null = null, token = 200;
  const heard: { rest: number; end: number; miss: Miss[]; words: string[] } = { rest: 0, end: 0, miss: [], words: [] };
  const say = (type: string, text: string): void => socket.onmessage({ data: JSON.stringify({ message_type: type, text }) });
  const go = async (): Promise<ReturnType<typeof listen>> => { const h = listen({ onWords: (w) => heard.words.push(whole(w)), onLevel: () => {}, onRest: () => heard.rest++, onEnd: () => heard.end++, onMiss: (w) => heard.miss.push(w) }); await vi.advanceTimersByTimeAsync(1); return h; };
  beforeEach(() => {
    vi.useFakeTimers(); posts.length = 0; stopped = 0; refuse = null; token = 200; Object.assign(heard, { rest: 0, end: 0, miss: [], words: [] });
    const node = { connect() {}, disconnect() {} };
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('AudioContext', class { state = 'running'; sampleRate = 48_000; destination = {}; async resume() {} async close() { this.state = 'closed'; } createScriptProcessor() { return { ...node }; } createMediaStreamSource() { return node; } });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => { if (refuse) throw new DOMException('no', refuse); return { getTracks: () => [{ stop: () => stopped++ }] }; } } });
    vi.stubGlobal('fetch', async (path: string, o: { body?: string }) => { posts.push([path, JSON.parse(o.body ?? '{}')]); return new Response(JSON.stringify(token === 200 ? { id: 'h1', url: 'wss://x' } : { error: 'HEAR_LIMIT' }), { status: token }); });
    vi.stubGlobal('WebSocket', Object.assign(class { readyState = 0; sent: { commit: boolean }[] = []; constructor() { socket = this as never; } send(m: string) { this.sent.push(JSON.parse(m) as { commit: boolean }); } close() { this.readyState = 3; } }, { OPEN: 1 }));
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const opened = async (): Promise<ReturnType<typeof listen>> => { const h = await go(); socket.readyState = 1; socket.onopen(); return h; };

  it('rests once a phrase is settled and nothing follows it, and not while they go on', async () => {
    const h = await opened();
    say('committed_transcript', 'Make it night'); await vi.advanceTimersByTimeAsync(QUIET_MS - 200);
    say('partial_transcript', 'and add'); await vi.advanceTimersByTimeAsync(QUIET_MS * 2); expect(heard.rest).toBe(0);
    say('committed_transcript', 'and add snow'); await vi.advanceTimersByTimeAsync(QUIET_MS); expect(heard.rest).toBe(1);
    expect(await h.stop()).toBe('Make it night and add snow');
    expect(stopped).toBe(1); expect(posts.at(-1)![0]).toBe('/api/hear/done');
  });
  it('stopped in the middle of a phrase, it waits for the last words, and not for long', async () => {
    const h = await opened(); say('partial_transcript', 'warmer lig');
    const said = h.stop(); expect(socket.sent.at(-1)!.commit).toBe(true); say('committed_transcript', 'Warmer light'); expect(await said).toBe('Warmer light');
    const again = await opened(); say('partial_transcript', 'slower'); const late = again.stop(); await vi.advanceTimersByTimeAsync(1500); expect(await late).toBe('slower');
    expect(heard.rest).toBe(0);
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
