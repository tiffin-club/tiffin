// tiffin — procedural sound effects in Web Audio (handbook Part 10). No sample file: a button, a landing, a fast move,
// a success and a night background, each made from noise and a few tones on the page's own AudioContext, ON from the
// first tap. const ctx = new AudioContext() on load; ctx.resume() in the first pointerdown; const sfx = createSfx(ctx).
function createSfx(ctx, out) {
  var master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(out || ctx.destination);
  function noiseBuffer(dur) {
    var n = Math.max(1, Math.floor(ctx.sampleRate * dur)), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  function noiseSource(dur) {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur);
    return src;
  }
  function tone(type, from, to, dur, peak) {
    var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    if (to && to !== from) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.02, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  // A button: 20 ms of filtered noise.
  function click(level) {
    var t = ctx.currentTime, v = level || 0.5, src = noiseSource(0.02), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass';
    f.frequency.value = 2400;
    f.Q.value = 0.8;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.025);
  }
  // A heavy landing: a low tone falling 120 -> 50 Hz in 150 ms, with a short click on top (a phone speaker loses the low tone).
  function land(level) {
    var v = level || 0.9;
    tone('sine', 120, 50, 0.15, v);
    click(v * 0.5);
  }
  // A fast move: 300 ms of noise whose filter opens and closes.
  function whoosh(level) {
    var t = ctx.currentTime, v = level || 0.5, src = noiseSource(0.3), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass';
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.15);
    f.frequency.exponentialRampToValueAtTime(400, t + 0.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.32);
  }
  // Success: two soft tones a fifth apart, faded out over 400 ms.
  function success(level) {
    var t = ctx.currentTime, v = level || 0.35, semis = [0, 7];
    for (var i = 0; i < semis.length; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain(), at = t + i * 0.06;
      o.type = 'triangle';
      o.frequency.value = 440 * Math.pow(2, semis[i] / 12);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(v, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g);
      g.connect(master);
      o.start(at);
      o.stop(t + 0.42);
    }
  }
  // Night background: quiet low noise that slowly breathes; returns a stop function.
  function night(level) {
    var v = level || 0.06, src = noiseSource(2.4), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    src.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 220;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 2.2);
    g.gain.exponentialRampToValueAtTime(v * 0.35, t + 4.4);
    g.gain.exponentialRampToValueAtTime(v, t + 6.6);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
    return function stop() { g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4); src.stop(ctx.currentTime + 0.5); };
  }
  return { click: click, land: land, whoosh: whoosh, success: success, night: night, master: master };
}
