// After GemJam symbolic-midi-and-theory, Copyright 2026 Google LLC, Apache-2.0.
// Changed: rewritten as plain JavaScript and shortened; chordPitches and voiceLead are tiffin's.
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], NATURAL = [0, 2, 4, 5, 7, 9, 11];
const FLAT_KEYS = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm', 'Abm'];
const mod12 = (n) => ((n % 12) + 12) % 12;
const pitchClassOf = (name) => mod12(NATURAL[LETTERS.indexOf(name[0])] + [...name.slice(1)].reduce((s, c) => s + (c === '#' ? 1 : c === 'b' ? -1 : 0), 0));
/** The twelve names of a key ('Eb', 'F#m'): its seven degrees on seven letters, the rest by what they do in it. */
function namesInKey(key) {
  const minor = key.endsWith('m'), root = minor ? key.slice(0, -1) : key, first = LETTERS.indexOf(root[0]), tonic = pitchClassOf(root), flat = FLAT_KEYS.includes(key);
  const names = flat ? ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] : ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const spell = (degree, pc, most) => { const l = (first + degree) % 7, off = mod12(pc - NATURAL[l] + 6) - 6; if (Math.abs(off) <= most) names[pc] = LETTERS[l] + (off < 0 ? 'b'.repeat(-off) : '#'.repeat(off)); };
  (minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).forEach((step, d) => spell(d, mod12(tonic + step), 2));
  (minor ? [[1, 1], [4, 2], [6, 3], [9, 5]] : [[1, flat ? 1 : 0], [3, flat ? 2 : 1], [6, 3], [8, flat ? 5 : 4], [10, 6]]).forEach(([step, d]) => spell(d, mod12(tonic + step), 1));
  if (minor) spell(6, mod12(tonic + 11), 2);
  return names;
}
/** MIDI 60 is C4, and B#3 in C# major: the octave belongs to the letter. */
function pitchLabel(pitch, key = 'C') {
  const name = namesInKey(key)[mod12(pitch)], off = [...name.slice(1)].reduce((s, c) => s + (c === '#' ? 1 : -1), 0);
  return name + ((pitch - NATURAL[LETTERS.indexOf(name[0])] - off) / 12 - 1);
}
const CHORDS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 9: [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], dim: [0, 3, 6], m7b5: [0, 3, 6, 10], sus4: [0, 5, 7] };
/** 'Am7' as pitches, each the nearest one above `low`. */
function chordPitches(symbol, low = 57) {
  const m = /^([A-G][#b]?)(.*)$/.exec(symbol), steps = m && CHORDS[m[2]];
  if (!steps) throw new Error('No such chord: ' + symbol);
  return steps.map((s) => low + mod12(pitchClassOf(m[1]) + s - low)).sort((a, b) => a - b);
}
/** Chords one after another, each laid where the hand moves least from the one before: a list of pitches for each. */
function voiceLead(symbols, { low = 53, high = 76 } = {}) {
  let last = null;
  return symbols.map((symbol) => {
    const ways = []; for (let from = low; from <= low + 11; from++) { const c = chordPitches(symbol, from); if (c[c.length - 1] <= high) ways.push(c); }
    const far = (c) => (last ? c.reduce((n, p) => n + Math.min(...last.map((q) => Math.abs(p - q))), 0) + last.reduce((n, q) => n + Math.min(...c.map((p) => Math.abs(p - q))), 0) : Math.abs(c[0] - low));
    return (last = ways.reduce((a, c) => (far(c) < far(a) ? c : a)));
  });
}
/** What is wrong with a clip, in words; [] when it can be played. */
function clipFaults(clip) {
  const bad = [], num = (v) => typeof v === 'number' && Number.isFinite(v), ids = new Set();
  if (!num(clip?.beats) || clip.beats <= 0) bad.push('beats must be above 0');
  if (!Array.isArray(clip?.notes)) return [...bad, 'notes must be a list'];
  clip.notes.forEach((n, i) => {
    if (!Number.isInteger(n.pitch) || n.pitch < 0 || n.pitch > 127) bad.push(`note ${i}: pitch is a whole number from 0 to 127`);
    if (!Number.isInteger(n.velocity) || n.velocity < 1 || n.velocity > 127) bad.push(`note ${i}: velocity is a whole number from 1 to 127`);
    if (!num(n.startBeat) || n.startBeat < 0 || n.startBeat >= clip.beats) bad.push(`note ${i}: startBeat is inside the clip`);
    if (!num(n.durationBeats) || n.durationBeats <= 0) bad.push(`note ${i}: durationBeats is above 0`);
    if (!n.id || ids.has(n.id)) bad.push(`note ${i}: id is its own`); ids.add(n.id);
  });
  return bad;
}
/** The pitches sounding at a beat. Notes sorted by startBeat, so it stops early. */
function soundingAt(sorted, beat) {
  const on = new Set();
  for (const n of sorted) { if (n.startBeat > beat) break; if (beat < n.startBeat + n.durationBeats) on.add(n.pitch); }
  return on;
}
