import { describe, expect, it } from 'vitest';
import { NO_AUDIO_ASSET, audioAdvice, hasAudio } from '../src/make/audio.js';
import { qualityOf, type Seen as QSeen } from '../src/make/reads.js';
import { liftInline } from '../src/page/bundle.js';
import { askOf, previewLoad, previewOf } from '../src/page/preview.js';
import { SILENT } from '../src/play/sound.js';

/*
 * The audio gate reads a recording, not a tag or a word (2026-12-28). Way past the gate found on staging:
 *   C1a an empty <audio src="">; C1b a one-byte data:audio/mpeg;base64,AA==; C2a a fake <audio> inside an HTML comment;
 *   C2b .mp3 named in a JS comment or a bare string; C2c new Audio(...) only in a JS comment or string;
 *   G3 a local audio path with no delivered file, hidden behind preload="none".
 *   G3d new Audio("/sub/../nope.mp3") to a local path not delivered is a broken source, not sound by some other way;
 *   G3f a 0-byte silence.mp3 and G3g a 10-byte fake.mp3 delivered as assets are no recording: the bytes are read too.
 * Each is no audio: the sound row is shown and fails with NO_AUDIO_ASSET, and first agrees with advice.
 * The normal cases stay: A silent editorial is flagged, B a synth-only editorial is flagged, D / D2 an interactive work
 * is not counted for sound, and E a real recording passes 7/7.
 */
const frame = (words = 'A line', moved: number | null = 0.1, touch = false) => ({ words, moved, touch });
const seen = (more: Partial<QSeen> = {}): QSeen => ({ frames: [frame('A line', null), frame(), frame('A line', 0.2, true)], wall: null, measured: true, ...more });
const quiet = '<h1 style="font-size:40px">Voices</h1><p style="font-size:16px">Said</p><img src="a.jpg"><a href="https://example.org/story">Source</a>';
const failed = (html: string, files: { name: string; bytes?: Uint8Array }[] = []): string[] => qualityOf(html, files, null, seen()).checks.filter((c) => !c.ok).map((c) => c.name);
const soundOf = (html: string, files: { name: string; bytes?: Uint8Array }[] = []): ReturnType<typeof qualityOf>['checks'][number] | undefined => qualityOf(html, files, null, seen()).checks.find((c) => c.name === 'sound');

/** Two seconds of a tone as WAV (8 kHz, 8-bit mono): a real recording a phone plays. */
function wavBase64(n = 16000): string {
  const b = Buffer.alloc(44 + n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) b[44 + i] = 128 + Math.round(90 * Math.sin((2 * Math.PI * 440 * i) / 8000));
  return b.toString('base64');
}
const WAV = `data:audio/wav;base64,${wavBase64()}`;
/** A real MP3-sized recording: ID3 header and past the wake-clip length (never played here). */
const MP3_B64 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(1200, 0x21)]).toString('base64');
const MP3 = `data:audio/mpeg;base64,${MP3_B64}`;

const A = quiet;
const B = quiet + '<script>const c = new AudioContext(); const o = c.createOscillator(); o.connect(c.destination); o.start();</script>';
const C1a = quiet + '<audio id="bgm" src="" loop></audio>';
const C1b = quiet + '<audio src="data:audio/mpeg;base64,AA==" loop></audio>';
const C2a = quiet + '<!-- <audio src="data:audio/mpeg;base64,AA==" loop></audio> -->';
const C2b = quiet + '<script>// winter-night.mp3\nconst name = "intro.mp3";</script>';
const C2c = quiet + '<script>// new Audio("winter-night.mp3")\nconst name = "new Audio(\'intro.mp3\')";</script>';
const G3 = quiet + '<audio src="winter-night.mp3" preload="none" loop></audio>';
const G3D = quiet + '<script>const pending = new Audio("/sub/../nope.mp3"); pending.preload = "none";</script>';
const G3F = quiet + '<audio src="silence.mp3" preload="none" loop></audio>';
const G3G = quiet + '<audio src="fake.mp3" preload="none" loop></audio>';
const E = quiet + `<audio src="${WAV}" loop></audio>`;
const TOY = '<canvas id="ice"></canvas><script>const g = document.getElementById("ice").getContext("2d"); addEventListener("keydown", () => {}); (function f() { requestAnimationFrame(f); g.clearRect(0, 0, 9, 9); })();</script>';
const D = quiet + TOY;
const D2 = D + '<script>const c = new AudioContext(); const o = c.createOscillator(); o.connect(c.destination); o.start();</script>';

const ask = askOf({ at: [1.5, 6], touch: null })!, { names } = previewLoad(ask);
const out = { ok: true, outputs: names.map((n) => (n.includes('shot') ? '/9j/' + 'A'.repeat(40) : n.includes('words') ? 'A line' : n === 'geometry' || n === 'voids' || n === 'errs' || n === 'after' ? [] : n === 'frames' ? 4 : null)), seen: names.filter((n) => n.includes('shot')).map(() => ({ moved: 0.1, flat: false })) };
const preview = (html: string, files: { name: string; bytes?: Uint8Array }[] = []) => previewOf(html, files, ask, names, out)!;

describe('audio gate loopholes (C1a, C1b, C2a, C2b, C2c)', () => {
  for (const [name, html] of [['C1a empty audio src', C1a], ['C1b one-byte data:audio', C1b], ['C2a audio in an HTML comment', C2a], ['C2b .mp3 in a JS comment/string', C2b], ['C2c new Audio in a JS comment/string', C2c]] as const) {
    it(`${name}: is no recording, and the sound row and first say NO_AUDIO_ASSET`, () => {
      expect(hasAudio(html), 'hasAudio').toBe(false);
      expect(audioAdvice(html), 'audioAdvice').toBe(NO_AUDIO_ASSET);
      const q = qualityOf(html, [], null, seen());
      const sound = q.checks.find((c) => c.name === 'sound');
      expect(sound, 'sound row is shown').toBeDefined();
      expect(sound!.ok).toBe(false);
      expect(sound!.says).toContain(NO_AUDIO_ASSET);
      expect(failed(html)).toEqual(['sound']);
      expect(q.first).toMatch(/^sound: /);
      expect(q.first).toContain(NO_AUDIO_ASSET);
      // preview_page's advice, worst rows and first agree with the quality row.
      const p = preview(html);
      expect(p.found).toContain(NO_AUDIO_ASSET);
      expect(p.quality.first).toContain(NO_AUDIO_ASSET);
      expect(p.worst.some((r) => r.problem.startsWith('NO_AUDIO_ASSET'))).toBe(true);
    });
  }

  it('a fake audio data: URI is not lifted into an asset file (C1b, C2a); a real MP3 data: URI is', () => {
    expect(liftInline(C1b).assets).toEqual([]);
    expect(liftInline(C1b).html).toContain('data:audio/mpeg;base64,AA==');
    const commented = liftInline(quiet + `<!-- <audio src="${WAV}" loop></audio> -->`);
    expect(commented.assets).toEqual([]);
    expect(commented.html).toContain(`<!-- <audio src="${WAV}" loop></audio> -->`);
    expect(hasAudio(commented.html)).toBe(false);
    const real = liftInline(`<audio src="${MP3}" loop></audio>`);
    expect(real.assets.map((a) => a.name)).toEqual(['inline-1.mp3']);
    expect(real.html).toContain('<audio src="assets/inline-1.mp3" loop></audio>');
    expect(hasAudio(real.html, real.assets)).toBe(true);
  });

  it('an empty <audio>, <source> or <video> src names no source', () => {
    for (const html of [
      quiet + '<audio src="   " loop></audio>',
      quiet + '<audio><source src="" type="audio/mpeg"></audio>',
      quiet + '<video src="" muted></video>',
    ]) {
      expect(hasAudio(html)).toBe(false);
      expect(failed(html)).toEqual(['sound']);
    }
    // A real film is sound by another way and is not judged here.
    expect(failed(quiet + '<video src="a.mp4" muted></video>', [{ name: 'a.mp4' }])).toEqual([]);
  });

  it('a one-byte URI, the SILENT wake clip and a valid header under the minimum length are no recording', () => {
    expect(hasAudio(`<audio src="data:audio/mpeg;base64,AA=="></audio>`)).toBe(false);
    expect(hasAudio(`<audio src="${SILENT}"></audio>`)).toBe(false);
    expect(hasAudio(`<script>const a = new Audio("${SILENT}")</script>`)).toBe(false);
    expect(hasAudio(`<audio src="${MP3}"></audio>`)).toBe(true);
  });
});

describe('audio gate loopholes (G3: a local audio path needs a delivered file)', () => {
  const delivered = [{ name: 'winter-night.mp3' }];

  it('G3: a local <audio src> with preload="none" and no delivered file is no recording, and the sound row and first say NO_AUDIO_ASSET', () => {
    expect(hasAudio(G3), 'hasAudio').toBe(false);
    expect(audioAdvice(G3), 'audioAdvice').toBe(NO_AUDIO_ASSET);
    const q = qualityOf(G3, [], null, seen());
    const sound = q.checks.find((c) => c.name === 'sound');
    expect(sound, 'sound row is shown').toBeDefined();
    expect(sound!.ok).toBe(false);
    expect(sound!.says).toContain(NO_AUDIO_ASSET);
    expect(failed(G3)).toEqual(['sound']);
    expect(q.first).toMatch(/^sound: /);
    expect(q.first).toContain(NO_AUDIO_ASSET);
    const p = preview(G3);
    expect(p.found).toContain(NO_AUDIO_ASSET);
    expect(p.quality.first).toContain(NO_AUDIO_ASSET);
    expect(p.worst.some((r) => r.problem.startsWith('NO_AUDIO_ASSET'))).toBe(true);
  });

  it('G3: the same page passes when winter-night.mp3 was actually delivered', () => {
    expect(hasAudio(G3, delivered)).toBe(true);
    expect(audioAdvice(G3, delivered)).toBeNull();
    expect(failed(G3, delivered)).toEqual([]);
    expect(soundOf(G3, delivered)!.ok).toBe(true);
    expect(preview(G3, delivered).found).not.toContain(NO_AUDIO_ASSET);
    expect(qualityOf(G3, delivered, null, seen()).checks.filter((c) => !c.ok)).toEqual([]);
  });

  it('G3: ./ / assets/ and a query or hash name the same delivered file, and code-loaded local paths need the file too', () => {
    for (const src of ['winter-night.mp3', './winter-night.mp3', '/winter-night.mp3', 'assets/winter-night.mp3', './assets/winter-night.mp3', '/assets/winter-night.mp3', 'assets/winter-night.mp3?v=2#t=3']) {
      expect(hasAudio(quiet + `<audio src="${src}" preload="none" loop></audio>`, delivered), src).toBe(true);
    }
    for (const name of ['winter-night.mp3', 'assets/winter-night.mp3']) expect(hasAudio(G3, [{ name }]), name).toBe(true);
    expect(hasAudio(G3, [{ name: 'a.jpg' }])).toBe(false);
    expect(hasAudio('<script>const a = new Audio("voice.ogg")</script>')).toBe(false);
    expect(hasAudio('<script>const a = new Audio("voice.ogg")</script>', [{ name: 'voice.ogg' }])).toBe(true);
    expect(hasAudio('<script>const a = new Audio(); a.src = "assets/rain.mp3";</script>', [{ name: 'rain.mp3' }])).toBe(true);
    expect(hasAudio('<script>const a = new Audio(); a.src = "assets/rain.mp3";</script>', [{ name: 'a.jpg' }])).toBe(false);
  });
});

describe('audio gate loopholes (G3f, G3g: a delivered audio file is read by its bytes)', () => {
  const ZERO = { name: 'silence.mp3', bytes: new Uint8Array(0) };
  const TEN = { name: 'fake.mp3', bytes: Uint8Array.from(Buffer.from('MDEyMzQ1Njc4OQ==', 'base64')) };
  const REAL = { name: 'winter-night.mp3', bytes: Uint8Array.from(Buffer.from(MP3_B64, 'base64')) };

  for (const [name, html, file] of [['G3f 0-byte silence.mp3', G3F, ZERO], ['G3g 10-byte garbage fake.mp3', G3G, TEN]] as const) {
    it(`${name}: is no recording, and the sound row, first and advice say NO_AUDIO_ASSET`, () => {
      expect(hasAudio(html, [file]), 'hasAudio').toBe(false);
      expect(audioAdvice(html, [file]), 'audioAdvice').toBe(NO_AUDIO_ASSET);
      const q = qualityOf(html, [file], null, seen());
      const sound = q.checks.find((c) => c.name === 'sound');
      expect(sound, 'sound row is shown').toBeDefined();
      expect(sound!.ok).toBe(false);
      expect(sound!.says).toContain(NO_AUDIO_ASSET);
      expect(failed(html, [file])).toEqual(['sound']);
      expect(q.first).toMatch(/^sound: /);
      expect(q.first).toContain(NO_AUDIO_ASSET);
      const p = preview(html, [file]);
      expect(p.found).toContain(NO_AUDIO_ASSET);
      expect(p.quality.first).toContain(NO_AUDIO_ASSET);
      expect(p.worst.some((r) => r.problem.startsWith('NO_AUDIO_ASSET'))).toBe(true);
    });
  }

  it('a delivered audio file whose bytes hold a recording passes 7/7, by its name or referenced from the page', () => {
    expect(hasAudio(G3, [REAL])).toBe(true);
    expect(audioAdvice(G3, [REAL])).toBeNull();
    expect(failed(G3, [REAL])).toEqual([]);
    expect(soundOf(G3, [REAL])!.ok).toBe(true);
    expect(preview(G3, [REAL]).found).not.toContain(NO_AUDIO_ASSET);
    expect(failed(quiet, [REAL])).toEqual([]);
    expect(hasAudio('<script>const a = new Audio("winter-night.mp3")</script>', [REAL])).toBe(true);
  });

  it('a file name delivered without bytes is a listing or a fixture and is read by its name, as before', () => {
    expect(hasAudio(G3, [{ name: 'winter-night.mp3' }])).toBe(true);
    expect(failed(G3, [{ name: 'winter-night.mp3' }])).toEqual([]);
  });

  it('a short or headerless recording is no audio header: a WAV under 1,024 bytes or random bytes with an mp3 name is blocked', () => {
    const tinyWav = Buffer.alloc(64);
    tinyWav.write('RIFF', 0); tinyWav.write('WAVE', 8);
    expect(hasAudio(G3, [{ name: 'winter-night.mp3', bytes: new Uint8Array(tinyWav) }])).toBe(false);
    const headerless = new Uint8Array(2048).fill(0x21);
    expect(hasAudio(G3, [{ name: 'winter-night.mp3', bytes: headerless }])).toBe(false);
  });
});

describe('audio gate loopholes (G3d: new Audio to a local path that was not delivered is broken, not sound somehow)', () => {
  it('G3d: the sound row is shown and fails with NO_AUDIO_ASSET, and first and advice agree', () => {
    expect(hasAudio(G3D), 'hasAudio').toBe(false);
    expect(audioAdvice(G3D), 'audioAdvice').toBe(NO_AUDIO_ASSET);
    const q = qualityOf(G3D, [], null, seen());
    const sound = q.checks.find((c) => c.name === 'sound');
    expect(sound, 'sound row is shown').toBeDefined();
    expect(sound!.ok).toBe(false);
    expect(sound!.says).toContain(NO_AUDIO_ASSET);
    expect(failed(G3D)).toEqual(['sound']);
    expect(q.first).toMatch(/^sound: /);
    expect(q.first).toContain(NO_AUDIO_ASSET);
    const p = preview(G3D);
    expect(p.found).toContain(NO_AUDIO_ASSET);
    expect(p.quality.first).toContain(NO_AUDIO_ASSET);
    expect(p.worst.some((r) => r.problem.startsWith('NO_AUDIO_ASSET'))).toBe(true);
  });

  it('G3d: a new Audio to a delivered recording passes, and a live data URI that holds no recording is broken too', () => {
    const real = { name: 'voice.ogg', bytes: Uint8Array.from(Buffer.from(MP3_B64, 'base64')) };
    const page = quiet + '<script>const a = new Audio("voice.ogg")</script>';
    expect(hasAudio(page, [real])).toBe(true);
    expect(failed(page, [real])).toEqual([]);
    const fakeUri = quiet + '<script>const a = new Audio("data:audio/mpeg;base64,AA==");</script>';
    expect(hasAudio(fakeUri)).toBe(false);
    expect(failed(fakeUri)).toEqual(['sound']);
    expect(soundOf(fakeUri)!.says).toContain(NO_AUDIO_ASSET);
  });

  it('G3d: sound the gate cannot read stays unjudged — a dynamic new Audio, a built path, a remote stream', () => {
    for (const code of [
      'const a = new Audio(src);',
      'const n = 1; const a = new Audio("sound/" + n + ".mp3");',
      'const a = new Audio(`sound/${n}.mp3`);',
      'const a = new Audio("https://cdn.example/stream");',
    ]) expect(soundOf(quiet + `<script>${code}</script>`), code).toBeUndefined();
  });
});

describe('the normal audio cases stay (A, B, D, D2, E)', () => {
  it('A: a silent editorial page is flagged NO_AUDIO_ASSET', () => {
    expect(hasAudio(A)).toBe(false);
    expect(audioAdvice(A)).toBe(NO_AUDIO_ASSET);
    expect(failed(A)).toEqual(['sound']);
    expect(soundOf(A)!.says).toContain(NO_AUDIO_ASSET);
    expect(preview(A).found).toContain(NO_AUDIO_ASSET);
  });

  it('B: an editorial page with only a Web Audio synth is flagged all generated and NO_AUDIO_ASSET', () => {
    expect(hasAudio(B)).toBe(false);
    expect(audioAdvice(B)).toBe(NO_AUDIO_ASSET);
    expect(failed(B)).toEqual(['sound']);
    expect(soundOf(B)!.says).toMatch(/all generated/);
    expect(preview(B).found).toContain(NO_AUDIO_ASSET);
  });

  it('D and D2: an interactive work is not counted for media, sound or leads_on, with or without a synth', () => {
    for (const html of [D, D2]) {
      const q = qualityOf(html, [], null, seen());
      expect(q.genre).toBe('interactive');
      expect(q.not_counted).toEqual(['media', 'sound', 'leads_on']);
      expect(q.checks.some((c) => c.name === 'sound')).toBe(false);
      expect(q.score.passed).toBe(q.score.of);
      expect(preview(html).found.join()).not.toContain('NO_AUDIO_ASSET');
    }
  });

  it('E: a real WAV data: URI and a real audio asset file pass every check', () => {
    expect(hasAudio(E)).toBe(true);
    expect(audioAdvice(E)).toBeNull();
    expect(failed(E)).toEqual([]);
    expect(qualityOf(E, [], null, seen()).score).toEqual({ passed: 8, of: 8 });
    expect(soundOf(E)!.ok).toBe(true);
    expect(preview(E).found).not.toContain(NO_AUDIO_ASSET);

    const heard = quiet + '<audio src="assets/voice.mp3" autoplay loop></audio>';
    expect(hasAudio(heard, [{ name: 'a.jpg' }, { name: 'voice.mp3' }])).toBe(true);
    expect(failed(heard, [{ name: 'a.jpg' }, { name: 'voice.mp3' }])).toEqual([]);
    expect(failed(quiet, [{ name: 'a.jpg' }, { name: 'voice.mp3' }])).toEqual([]);
  });

  it('still counts a real audio call in code (new Audio, fetch, sampler, src assignment)', () => {
    expect(hasAudio('<script>const a = new Audio("voice.ogg")</script>', [{ name: 'voice.ogg' }])).toBe(true);
    expect(hasAudio('<script>fetch("https://cdn.example/harp.m4a")</script>')).toBe(true);
    expect(hasAudio('<script>new Tone.Sampler({ A1: "A1.mp3" })</script>', [{ name: 'A1.mp3' }])).toBe(true);
    expect(hasAudio('<script>const a = new Audio(); a.src = "assets/rain.mp3";</script>', [{ name: 'rain.mp3' }])).toBe(true);
    expect(hasAudio('<script>const name = "intro.mp3"; console.log(name);</script>')).toBe(false);
    expect(hasAudio('<script>// "intro.mp3"\nconst x = 1;</script>')).toBe(false);
    // createElement('audio') is sound by some other way (reads.ts does not judge it), not an audio asset.
    expect(hasAudio('<script>document.createElement("audio")</script>')).toBe(false);
    expect(soundOf(quiet + '<script>document.createElement("audio")</script>')).toBeUndefined();
  });
});
