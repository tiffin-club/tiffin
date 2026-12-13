import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { base64, pcm16, RATE, whole, words } from '../web/src/listen.js';
import { SHELL_CSP } from '../src/shell.js';

// Owner 12-13: the talk hears the person through ElevenLabs Scribe, never the browser's own recognition.
describe('hearing in the app', () => {
  it('turns a phone microphone (44.1 or 48 kHz floats) into 16 kHz 16-bit samples, the format Scribe is opened with', () => {
    for (const from of [48_000, 44_100]) {
      const sec = new Float32Array(from).map((_, i) => Math.sin((2 * Math.PI * 440 * i) / from) * 0.5);
      const out = pcm16(sec, from);
      expect(Math.abs(out.length - RATE)).toBeLessThanOrEqual(1);
      expect(Math.max(...out)).toBeGreaterThan(0.45 * 0x7fff);
      expect(Math.max(...out)).toBeLessThanOrEqual(0.5 * 0x7fff + 1);
    }
    expect([...pcm16(new Float32Array([2, -2, 0]), RATE)]).toEqual([0x7fff, -0x8000, 0]);
    // Little-endian bytes, base64 as Scribe's audio_base_64 takes it.
    expect(base64(new Int16Array([1, -1]))).toBe(Buffer.from([1, 0, 0xff, 0xff]).toString('base64'));
  });

  it('keeps settled words and lets the forming ones change, Korean and English together', () => {
    let w = { said: '', soon: '' };
    w = words(w, { message_type: 'partial_transcript', text: '내일 회의는' });
    w = words(w, { message_type: 'partial_transcript', text: '내일 회의는 three PM' });
    expect(w).toEqual({ said: '', soon: '내일 회의는 three PM' });
    w = words(w, { message_type: 'committed_transcript', text: '내일 회의는 three PM으로' });
    w = words(w, { message_type: 'session_started' });
    w = words(w, { message_type: 'partial_transcript', text: 'deadline은' });
    expect(w).toEqual({ said: '내일 회의는 three PM으로', soon: 'deadline은' });
    expect(whole(w)).toBe('내일 회의는 three PM으로 deadline은');
  });

  it('never uses the browser speech recognition, and the app may reach Scribe and nothing else beyond itself', () => {
    const src = ['Composer.tsx', 'listen.ts'].map((f) => readFileSync(new URL('../web/src/' + f, import.meta.url), 'utf8')).join('\n');
    expect(src).not.toMatch(/SpeechRecognition/);
    expect(src).not.toMatch(/MediaRecorder/);
    expect(SHELL_CSP).toContain("connect-src 'self' wss://api.elevenlabs.io;");
  });

  it('the microphone is held: pressed to hear, lifted to keep the words; refusal shows on the button, not in a sentence', () => {
    const c = readFileSync(new URL('../web/src/Composer.tsx', import.meta.url), 'utf8');
    expect(c).toMatch(/onPointerDown=\{press\}/);
    expect(c).toMatch(/onPointerUp=\{lift\}/);
    expect(c).toMatch(/onPointerCancel=\{lift\}/);
    expect(c).toMatch(/data-miss=/);
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).not.toMatch(/microphone is off/i);
  });
});

describe('letting go of the microphone', () => {
  it('never sends: the click of the lift lands on the send button that takes its place, and is not a send', () => {
    const c = readFileSync(new URL('../web/src/Composer.tsx', import.meta.url), 'utf8');
    expect(c).toMatch(/lifted\.current = performance\.now\(\)/);
    expect(c).toMatch(/performance\.now\(\) - lifted\.current < LIFT_MS\) return;/);
  });
});
