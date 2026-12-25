// After GemJam web-audio-synth-transport, Copyright 2026 Google LLC, Apache-2.0.
// Changed: its engine contract and clock rules are kept; Tone.js and the sampled piano are replaced by Web Audio alone.
// A clip is { beats, notes: [{ id, pitch, velocity, startBeat, durationBeats }] }: time is in beats, so tempo changes live.
const TONES = {
  keys: { wave: 'triangle', cutoff: 3200, attack: 0.006, decay: 0.5, sustain: 0.25, release: 0.25, level: 0.3 },
  bass: { wave: 'sawtooth', cutoff: 420, attack: 0.01, decay: 0.3, sustain: 0.5, release: 0.12, level: 0.34 },
  pad: { wave: 'sawtooth', cutoff: 900, attack: 0.18, decay: 0.8, sustain: 0.7, release: 0.6, level: 0.12 },
};
function createTransport({ context, lookahead = 0.12, every = 25, bpm = 96 } = {}) {
  let ctx = null, out = null, clip = { beats: 4, notes: [] }, timer = 0, on = false, click = false;
  let fromTime = 0, fromBeat = 0, cursor = 0; // beats counted on past the loop's end, so a lap is a division
  const held = new Map(), ringing = new Set();
  const at = (time) => fromBeat + Math.max(0, time - fromTime) * bpm / 60;
  const when = (beat) => fromTime + (beat - fromBeat) * 60 / bpm;
  const now = () => (on ? at(ctx.currentTime) : fromBeat);
  const anchor = (beat) => { fromBeat = beat; fromTime = ctx ? ctx.currentTime : 0; };
  // The first call has to come from a tap: a phone gives no sound before one.
  const wake = () => {
    if (!ctx) {
      ctx = context ? context() : new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    }
    return ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
  };
  const voice = (pitch, start, seconds, velocity, tone) => {
    const osc = ctx.createOscillator(), low = ctx.createBiquadFilter(), gain = ctx.createGain(), top = tone.level * velocity / 127;
    osc.type = tone.wave; osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    low.type = 'lowpass'; low.frequency.value = tone.cutoff * (0.5 + velocity / 127);
    gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(top, start + tone.attack);
    gain.gain.setTargetAtTime(top * tone.sustain, start + tone.attack, tone.decay / 3);
    osc.connect(low); low.connect(gain); gain.connect(out); osc.start(start);
    const v = { end(t) { gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, tone.release / 4); osc.stop(t + tone.release * 1.5); } };
    osc.onended = () => { ringing.delete(v); gain.disconnect(); };
    ringing.add(v); if (seconds) v.end(start + seconds);
    return v;
  };
  const tock = (start, down) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain(); osc.frequency.value = down ? 1200 : 800;
    gain.gain.setValueAtTime(0.16, start); gain.gain.exponentialRampToValueAtTime(0.001, start + 0.06);
    osc.connect(gain); gain.connect(out); osc.start(start); osc.stop(start + 0.07);
  };
  const pump = () => {
    const until = at(ctx.currentTime + lookahead), here = at(ctx.currentTime);
    if (here - cursor > 0.5) cursor = here; // the tab slept: go on from here, play nothing late
    for (let lap = Math.floor(cursor / clip.beats); lap * clip.beats < until; lap++) {
      for (const n of clip.notes) {
        const b = lap * clip.beats + n.startBeat;
        if (b >= cursor && b < until) voice(n.pitch, Math.max(ctx.currentTime, when(b)), n.durationBeats * 60 / bpm, n.velocity, TONES[n.tone] || TONES.keys);
      }
    }
    if (click) for (let b = Math.ceil(cursor); b < until; b++) tock(Math.max(ctx.currentTime, when(b)), b % clip.beats % 4 === 0);
    cursor = until;
  };
  const hush = () => { for (const v of [...ringing]) v.end(ctx.currentTime); ringing.clear(); held.clear(); };
  return {
    wake, get playing() { return on; }, get bpm() { return bpm; },
    /** Where the loop is, in beats: read it in requestAnimationFrame, never from a timer. */
    get beat() { return now() % clip.beats; },
    /** Notes may be swapped or edited while it plays; the clock goes on. */
    setClip(next) { clip = next; },
    setBpm(next) { if (ctx) anchor(now()); bpm = Math.min(300, Math.max(20, next)); },
    setClick(yes) { click = yes; },
    async play() { await wake(); if (on) return; anchor(fromBeat % clip.beats); cursor = fromBeat; on = true; pump(); timer = setInterval(pump, every); },
    pause() { if (!on) return; const b = now() % clip.beats; clearInterval(timer); on = false; anchor(b); hush(); },
    seek(beat) { const b = Math.max(0, beat) % clip.beats; if (on) hush(); anchor(b); cursor = b; },
    noteOn(pitch, velocity = 96, tone = 'keys') { if (!ctx || held.has(pitch)) return; held.set(pitch, voice(pitch, ctx.currentTime, 0, velocity, TONES[tone])); },
    noteOff(pitch) { const v = held.get(pitch); if (v) { held.delete(pitch); v.end(ctx.currentTime); } },
    dispose() { clearInterval(timer); on = false; if (ctx) { hush(); void ctx.close(); ctx = null; } },
  };
}
