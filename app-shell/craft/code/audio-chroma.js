// After GemJam audio-harmonic-analysis, Copyright 2026 Google LLC, Apache-2.0.
// Changed: no Essentia (AGPL-3.0); the browser's own FFT folded into twelve pitch classes, matched to 24 triads.
/** db: getFloatFrequencyData of an AnalyserNode with fftSize 8192 or more. Twelve numbers, C first, the loudest 1. */
function chromaOf(db, sampleRate, fftSize, low = 65, high = 2000) {
  const c = new Float32Array(12);
  for (let i = 1; i < db.length; i++) {
    const hz = i * sampleRate / fftSize; if (hz < low || hz > high) continue;
    const a = 10 ** (db[i] / 20); if (Number.isFinite(a)) c[(Math.round(69 + 12 * Math.log2(hz / 440)) % 12 + 12) % 12] += a * a;
  }
  const top = Math.max(...c); return top > 0 ? c.map((v) => v / top) : c;
}
/** The nearest major or minor triad, how near (0 to 1), and null where nothing sounds. */
function triadOf(chroma) {
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], size = Math.hypot(...chroma);
  if (!size) return null;
  let best = { name: '', near: -1 };
  for (let r = 0; r < 12; r++) for (const [q, third] of [['', 4], ['m', 3]]) { const near = (chroma[r] + chroma[(r + third) % 12] + chroma[(r + 7) % 12]) / (size * Math.sqrt(3)); if (near > best.near) best = { name: names[r] + q, near }; }
  return best;
}
