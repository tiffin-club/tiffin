import { SOUNDS } from './sounds.js';

/** Recorded sound, cut from the masters by tools/sound/pack.py: effects laid over the made ones, and a loop of music for
    each part of the story. Whatever is missing, or will not open, answers false and the made sound stands alone. */
const FADE = 2.4;
export class Samples {
  constructor(snd) {
    this.s = snd;
    this.buf = {};
    this.last = {};
    this.loops = {};
    this.part = 0;
    this.far = 1;
  }
  async open(f) {
    if (this.buf[f] === undefined)
      this.buf[f] = (async () => {
        const a = await (await fetch('assets/' + f)).arrayBuffer();
        return new Promise((ok, no) => this.s.c.decodeAudioData(a, ok, no)?.catch?.(no));
      })().then((b) => (this.buf[f] = b), () => (this.buf[f] = null));
    await this.buf[f];
    return this.buf[f];
  }
  start() {
    if (SOUNDS.file) this.open(SOUNDS.file);
    if (SOUNDS.more) this.open(SOUNDS.more);
  }
  source(name) {
    const cut = SOUNDS.at[name], b = this.buf[(cut && cut[2]) || SOUNDS.file];
    if (!this.s.on || this.s.still || !cut || !b || !b.duration) return null;
    const n = this.s.c.createBufferSource(), v = this.s.c.createGain();
    n.buffer = b;
    n.connect(v);
    return { n, v, cut };
  }
  /** one effect: g how loud, p where across, rate how high, body past the needle's low-pass */
  play(name, { g = 1, p = 0, rate = 1, at = 0, body = 0, gap = 0.12 } = {}) {
    const c = this.s.c, t = c ? c.currentTime + at : 0;
    // the same thing many times in one breath is one thing
    if (g < 0.02 || t - (this.last[name] ?? -9) < gap) return false;
    const x = this.source(name);
    if (!x) return false;
    this.last[name] = t;
    x.n.playbackRate.value = rate;
    x.v.gain.value = g;
    let o = x.v;
    if (p && c.createStereoPanner) {
      o = c.createStereoPanner();
      o.pan.value = Math.max(-1, Math.min(1, p));
      x.v.connect(o);
    }
    o.connect(body ? this.s.body : this.s.out);
    x.n.start(t, x.cut[0], x.cut[1]);
    return true;
  }
  /** a sound that goes on until it is told 0 */
  hold(name, g) {
    const c = this.s.c;
    let x = this.loops[name];
    if (!x) {
      if (!g || !(x = this.source(name))) return;
      this.loops[name] = x;
      x.n.loop = true;
      x.n.loopStart = x.cut[0];
      x.n.loopEnd = x.cut[0] + x.cut[1];
      x.v.gain.value = 0;
      x.v.connect(this.s.out);
      x.n.start(0, x.cut[0]);
    }
    if (x.g !== g) x.v.gain.setTargetAtTime((x.g = g), c.currentTime, 0.5);
    if (!g) {
      x.n.stop(c.currentTime + 3);
      delete this.loops[name];
    }
  }
  /** the music for a part of the story, faded over the one before it */
  async music(part) {
    if (!this.s.on || this.part === part) return;
    this.part = part;
    const cut = SOUNDS.music[part], b = cut && (await this.open(cut[0]));
    // another part was asked for while this one opened
    if (this.part !== part) return;
    const c = this.s.c, t = c.currentTime, old = this.tune;
    this.tune = null;
    if (old) {
      old.f.gain.setTargetAtTime(0, t, FADE / 3);
      old.n.stop(t + FADE * 2);
      // one opened piece is some fifteen megabytes: keep only the one that plays
      if (old.file !== cut?.[0]) delete this.buf[old.file];
    }
    if (!b || !b.duration) return;
    const n = c.createBufferSource(), f = c.createGain(), v = c.createGain();
    n.buffer = b;
    n.loop = true;
    n.loopStart = cut[1];
    n.loopEnd = cut[1] + cut[2];
    f.gain.setValueAtTime(0, t);
    f.gain.setTargetAtTime(1, t, old ? FADE / 3 : 0.4);
    v.gain.value = this.lv = this.level(0);
    n.connect(f).connect(v).connect(this.s.out);
    n.start(t, cut[1]);
    this.tune = { n, f, v, file: cut[0] };
  }
  /** at 0.45 it lies 11 dB under a burst of fire; the title has nothing else to hear */
  level(k) {
    return this.s.still ? 1 : 0.45 * (1 + 0.25 * k) * this.far;
  }
  /** how hard the fight is, 0 to 1: the music leans in with it a little, and stays under a shot, a hit and a voice */
  lean(k) {
    const g = this.level(k);
    if (this.tune && Math.abs(g - this.lv) > 0.02) this.tune.v.gain.setTargetAtTime((this.lv = g), this.s.c.currentTime, 0.8);
    return !!this.tune;
  }
}
