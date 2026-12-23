import { VOICES } from './voices.js';
import { isKO } from './text.js';

/** Spoken lines: one sprite of sound per chapter and tongue, cut by an index, put through what each of them speaks through. */
const LANG = isKO ? 'ko' : 'en', TWO = { c4: 1, c8: 1, b13: 1, b17: 1, c16: 1 };
export class Voice {
  constructor(snd) {
    this.s = snd;
    this.buf = {};
    this.now = [];
  }
  /** a chapter's own lines, and the ones that can be said in any */
  load(ch) {
    if (VOICES[LANG]) for (const n of [ch - 1, 3]) this.get(VOICES[LANG].files[n]);
  }
  async get(f) {
    if (!f || !this.s.on || this.buf[f]) return;
    this.buf[f] = 1;
    try {
      const a = await (await fetch('assets/' + f)).arrayBuffer();
      this.buf[f] = await new Promise((ok, no) => this.s.c.decodeAudioData(a, ok, no));
    } catch {
      this.buf[f] = null;
    }
  }
  stop() {
    for (const n of this.now) try { n.stop(); } catch {}
    this.now = [];
  }
  /** says it and answers how long it takes; 0 when there is nothing to hear */
  say(e) {
    this.stop();
    const c = this.s.c, d = VOICES[LANG];
    if (!this.s.on || !d) return 0;
    const cut = d.at[TWO[e.key] ? `${e.key}_${e.voice || 'jun'}` : e.key];
    const b = cut && this.buf[d.files[cut[0]]];
    if (!b || !b.duration) return 0;
    const t = c.currentTime + 0.05, dur = cut[2], out = c.createGain(), nera = e.who === 'nera', jun = e.who === 'jun', near = e.who === 'rin';
    const f = (type, hz, q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; return n; };
    const src = (cents, when, g) => {
      const n = c.createBufferSource(), v = c.createGain();
      n.buffer = b;
      n.detune ? (n.detune.value = cents) : (n.playbackRate.value = 2 ** (cents / 1200));
      v.gain.value = g;
      n.start(t + when, cut[1], dur + 0.06);
      this.now.push(n);
      return n.connect(v);
    };
    let k = 1;
    if (nera) {
      // a voice she is wearing: itself, itself a step lower and late, and the room it comes out of
      k = 1.32;
      const low = f('lowpass', 2600);
      src(0, 0, 0.55).connect(low);
      src(-480, 0.03, 0.8).connect(low);
      src(-1200, 0.07, 0.35).connect(low);
      low.connect(out);
      low.connect(this.s.rev);
    } else {
      const hp = f('highpass', near ? 140 : 420), lp = f('lowpass', near ? 7000 : jun ? 2300 : 3300, 0.9), v = src(0, 0, 1);
      v.connect(hp).connect(lp).connect(out);
      if (jun) {
        // far off, and coming and going with the beat of the beacon
        const o = c.createOscillator(), g = c.createGain();
        o.frequency.value = 6.2;
        g.gain.value = 0.22;
        o.connect(g).connect(out.gain);
        o.start(t);
        o.stop(t + dur);
        lp.connect(this.s.rev);
      }
      if (!near) {
        // the set opening and closing round it
        this.s.n({ type: 'bandpass', f: 1900, q: 0.8, d: 0.06, g: 0.1, body: 1 });
        this.s.n({ type: 'bandpass', f: 1500, q: 0.5, d: dur + 0.1, g: jun ? 0.03 : 0.014, a: 0.05, body: 1, at: 0.04 });
        this.s.n({ type: 'bandpass', f: 2400, q: 0.8, d: 0.09, g: 0.09, body: 1, at: dur + 0.08 });
      }
    }
    out.gain.value = near ? 0.95 : 1.25;
    out.connect(this.s.body);
    // the fight steps back while someone speaks
    const m = this.s.out.gain;
    m.cancelScheduledValues(t);
    m.setTargetAtTime(0.42, t, 0.06);
    m.setTargetAtTime(0.75, t + dur * k, 0.3);
    return dur * k;
  }
}
