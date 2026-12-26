// tiffin sound-instrument. A real instrument from a few of its notes, each played for the pitches near it, in one room.
/**
 * notes: [{ pitch, bytes }], bytes an ArrayBuffer of an mp3 or m4a, pitch the MIDI number it was recorded at.
 * keep: seconds of each kept. mellow: how much a soft note loses of its high end, from 0 to 1.
 * Resolves to start(pitch, time, velocity), which gives { end(time) }: what createTransport({ instrument }) plays.
 */
async function createInstrument(ctx, notes, { out = ctx.destination, keep = 9, level = 0.5, mellow = 0.75, damp = 0.28, voices = 64 } = {}) {
  const set = (await Promise.all(notes.map(async ({ pitch, bytes }) => {
    const whole = await ctx.decodeAudioData(bytes), rate = whole.sampleRate, first = whole.getChannelData(0);
    // An encoder leaves silence before the note, and a library records each note at its own level: both are taken out.
    let peak = 0; for (let i = 0; i < first.length; i++) peak = Math.max(peak, Math.abs(first[i]));
    let on = 0; while (on < first.length && Math.abs(first[on]) < peak * 0.03) on++; on = Math.max(0, on - Math.round(rate * 0.002));
    const n = Math.min(whole.length - on, Math.round(keep * rate)), buffer = ctx.createBuffer(whole.numberOfChannels, n, rate), fade = Math.min(n, Math.round(rate * 0.8)); let sum = 0;
    for (let c = 0; c < whole.numberOfChannels; c++) {
      const from = whole.getChannelData(c), to = buffer.getChannelData(c); to.set(from.subarray(on, on + n));
      for (let i = 0; i < fade; i++) to[n - 1 - i] *= i / fade; for (let i = 0; i < Math.min(n, rate); i++) sum += to[i] * to[i];
    }
    return { pitch, buffer, gain: 0.045 / Math.sqrt(sum / whole.numberOfChannels / Math.min(n, rate) || 1) };
  }))).sort((a, b) => a.pitch - b.pitch);
  const live = [];
  return {
    start(pitch, time = ctx.currentTime, velocity = 80) {
      const near = set.reduce((a, b) => (Math.abs(b.pitch - pitch) < Math.abs(a.pitch - pitch) ? b : a)), v = velocity / 127;
      const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), gain = ctx.createGain(), top = near.gain * level * 4 * v ** 1.7;
      src.buffer = near.buffer; src.playbackRate.value = 2 ** ((pitch - near.pitch) / 12);
      // A hammer that falls softly makes a darker note, not only a quieter one.
      low.type = 'lowpass'; low.Q.value = 0.3; low.frequency.value = Math.min(18000, 18000 * (1 - mellow * (1 - v) ** 0.6) ** 2 + 440 * 2 ** ((pitch - 69) / 12));
      gain.gain.value = top; src.connect(low); low.connect(gain); gain.connect(out); src.start(time);
      const voice = { end(t) { const at = Math.max(t, ctx.currentTime); gain.gain.setTargetAtTime(0, at, damp / 3); src.stop(at + damp * 2.5); } };
      src.onended = () => { gain.disconnect(); const i = live.indexOf(voice); if (i >= 0) live.splice(i, 1); };
      live.push(voice); if (live.length > voices) live.shift().end(time);
      return voice;
    },
  };
}
/** A room to play in: what goes into it comes out dry and with the room's answer. Low notes stay clear of the echo. */
function createRoom(ctx, { out = ctx.destination, seconds = 2.4, wet = 0.24, warm = 3200 } = {}) {
  const into = ctx.createGain(), send = ctx.createBiquadFilter(), hall = ctx.createConvolver(), back = ctx.createGain(), safe = ctx.createDynamicsCompressor(), rate = ctx.sampleRate, n = Math.round(seconds * rate), answer = ctx.createBuffer(2, n, rate);
  for (let c = 0; c < 2; c++) {
    const d = answer.getChannelData(c); let dark = 0, seed = 7919 * (c + 1);
    for (let i = Math.round(rate * 0.014); i < n; i++) { // the far end of the echo is darker than its start
      seed = (seed * 16807) % 2147483647; const t = i / n, k = Math.exp(-6.28 * warm * (1 - 0.7 * t) / rate); dark = dark * k + (seed / 1073741824 - 1) * (1 - k); d[i] = dark * 10 ** (-3 * t) * Math.min(1, i / rate / 0.03);
    }
  }
  hall.buffer = answer; send.type = 'highpass'; send.frequency.value = 180; back.gain.value = wet * 4;
  safe.threshold.value = -6; safe.knee.value = 6; safe.ratio.value = 12; safe.attack.value = 0.003; safe.release.value = 0.25;
  into.connect(safe); into.connect(send); send.connect(hall); hall.connect(back); back.connect(safe); safe.connect(out);
  return into;
}
