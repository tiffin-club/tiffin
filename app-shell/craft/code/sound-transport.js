// After GemJam web-audio-synth-transport, Copyright 2026 Google LLC, Apache-2.0.
// Changed: its engine contract and clock rules are kept; Tone.js is replaced by Web Audio, and what sounds is the instrument it is given.
// A clip is { beats, notes: [{ id, pitch, velocity, startBeat, durationBeats }] }: time is in beats, so tempo changes live.
/** instrument: { start(pitch, time, velocity) -> { end(time) } }, or several by name; a note's tone names its own, the first is the rest's. */
function createTransport({ context: ctx, instrument, lookahead = 0.12, every = 25, bpm = 96 } = {}) {
  const band = instrument.start ? { it: instrument } : instrument, first = Object.values(band)[0];
  let clip = { beats: 4, notes: [] }, timer = 0, on = false;
  let fromTime = 0, fromBeat = 0, cursor = 0; // beats counted on past the loop's end, so a lap is a division
  const held = new Map(), ringing = new Set();
  const at = (time) => fromBeat + Math.max(0, time - fromTime) * bpm / 60;
  const when = (beat) => fromTime + (beat - fromBeat) * 60 / bpm;
  const now = () => (on ? at(ctx.currentTime) : fromBeat);
  const anchor = (beat) => { fromBeat = beat; fromTime = ctx.currentTime; };
  // The first call has to come from a tap: a phone gives no sound before one.
  const wake = () => (ctx.state === 'suspended' ? ctx.resume() : Promise.resolve());
  const voice = (n, start, seconds) => { const v = (band[n.tone] || first).start(n.pitch, start, n.velocity), r = { v, until: start + seconds }; ringing.add(r); v.end(r.until); };
  const pump = () => {
    const until = at(ctx.currentTime + lookahead), here = at(ctx.currentTime);
    for (const r of ringing) if (r.until < ctx.currentTime) ringing.delete(r);
    if (here - cursor > 0.5) cursor = here; // the tab slept: go on from here, play nothing late
    for (let lap = Math.floor(cursor / clip.beats); lap * clip.beats < until; lap++) {
      for (const n of clip.notes) {
        const b = lap * clip.beats + n.startBeat;
        if (b >= cursor && b < until) voice(n, Math.max(ctx.currentTime, when(b)), n.durationBeats * 60 / bpm);
      }
    }
    cursor = until;
  };
  const hush = () => { for (const r of ringing) r.v.end(ctx.currentTime); ringing.clear(); for (const v of held.values()) v.end(ctx.currentTime); held.clear(); };
  return {
    wake, get playing() { return on; }, get bpm() { return bpm; },
    /** Where the loop is, in beats: read it in requestAnimationFrame, never from a timer. */
    get beat() { return now() % clip.beats; },
    /** Notes may be swapped or edited while it plays; the clock goes on. */
    setClip(next) { clip = next; },
    setBpm(next) { anchor(now()); bpm = Math.min(300, Math.max(20, next)); },
    async play() { await wake(); if (on) return; anchor(fromBeat % clip.beats); cursor = fromBeat; on = true; pump(); timer = setInterval(pump, every); },
    pause() { if (!on) return; const b = now() % clip.beats; clearInterval(timer); on = false; anchor(b); hush(); },
    seek(beat) { const b = Math.max(0, beat) % clip.beats; if (on) hush(); anchor(b); cursor = b; },
    noteOn(pitch, velocity = 80, tone) { if (!held.has(pitch)) held.set(pitch, (band[tone] || first).start(pitch, ctx.currentTime, velocity)); },
    noteOff(pitch) { const v = held.get(pitch); if (v) { held.delete(pitch); v.end(ctx.currentTime); } },
    dispose() { clearInterval(timer); on = false; hush(); },
  };
}
