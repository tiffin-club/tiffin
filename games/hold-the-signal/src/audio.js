import { Voice } from './voice.js';
import { Samples } from './samples.js';

var rndS = Math.random,
  Sound = class {
    constructor() {
      this.on = false;
      this.mus = 0;
      this.bpm = 162;
      this.step = 0;
      this.next = 0;
      this.v = new Voice(this);
      this.tape = new Samples(this);
      this.quiet = false;
      this.live = 0;
      this.most = matchMedia('(pointer:coarse)').matches ? 26 : 60;
    }
    /** a crowd makes more sounds than an ear, or a phone, can follow: past a number the faint ones give way.
        Only what comes from a place in the world (p): the score, the radio's beeps, a hit told and her warnings always sound */
    room(t, s) {
      // the title: its music, and none of the fight behind it
      if (this.still) return false;
      if (this.live > this.most && t.p !== undefined && t.g < 0.2) return false;
      this.live++;
      s.onended = () => this.live--;
      return true;
    }
    /** a line of the radio; null to fall silent; answers the seconds it takes */
    voice(e) {
      return e ? this.v.say(e) : (this.v.stop(), 0);
    }
    start() {
      if (this.on) {
        this.c.resume();
        return;
      }
      let t = (this.c = new (window.AudioContext || window.webkitAudioContext)());
      this.on = true;
      let e = (this.out = t.createGain());
      e.gain.value = 0.75;
      let n = t.createDynamicsCompressor();
      n.threshold.value = -16;
      n.ratio.value = 5;
      n.attack.value = 0.002;
      // everything passes one low-pass, which closes for a moment when the needle goes in
      let ear = (this.ear = t.createBiquadFilter());
      ear.type = 'lowpass';
      ear.frequency.value = 20000;
      ear.Q.value = 0.4;
      let last = (this.last = t.createGain());
      last.gain.value = this.quiet ? 0 : 1;
      e.connect(ear).connect(n).connect(last).connect(t.destination);
      // body: heart and breath, heard past that filter
      this.body = t.createGain();
      this.body.connect(n);
      let s = (this.nb = t.createBuffer(1, t.sampleRate * 2, t.sampleRate)),
        r = s.getChannelData(0);
      for (let l = 0; l < r.length; l++) r[l] = rndS() * 2 - 1;
      let o = t.createBuffer(2, t.sampleRate * 1.8, t.sampleRate);
      for (let l = 0; l < 2; l++) {
        let c = o.getChannelData(l);
        for (let h = 0; h < c.length; h++) c[h] = (rndS() * 2 - 1) * Math.pow(1 - h / c.length, 3.2);
      }
      this.rev = t.createConvolver();
      this.rev.buffer = o;
      this.rg = t.createGain();
      this.rg.gain.value = 0.22;
      this.rev.connect(this.rg).connect(e);
      let a = (l, c, h) => {
        let f = t.createBufferSource();
        f.buffer = s;
        f.loop = true;
        let u = t.createBiquadFilter();
        u.type = h;
        u.frequency.value = l;
        u.Q.value = c;
        let d = t.createGain();
        d.gain.value = 0;
        f.connect(u).connect(d).connect(e);
        f.start(0, rndS());
        return d;
      };
      this.wind = a(320, 0.6, 'bandpass');
      this.rain = a(3800, 0.3, 'highpass');
      this.hum = a(90, 4, 'bandpass');
      this.tape.start();
      t.resume();
    }
    mute(on) {
      this.quiet = on;
      if (this.on) this.last.gain.setTargetAtTime(on ? 0 : 1, this.c.currentTime, 0.02);
    }
    /** the place (1 open, 2 rain, 3 under a roof of her making), the chapter whose lines are said, its music */
    amb(t, ch = t, tune = t) {
      if (!this.on) return;
      this.v.load(ch);
      let e = this.c.currentTime,
        n = (s, r) => s.gain.setTargetAtTime(r, e, 0.8);
      n(this.wind, t === 1 ? 0.1 : 0.03);
      n(this.rain, t === 2 ? 0.055 : t === 3 ? 0.016 : 0);
      n(this.hum, t === 3 ? 0.45 : 0.12);
      // on the way to her hall her music is still far off, behind the drone
      this.tape.hold('drone', t === 3 ? 0.4 : 0);
      this.tape.far = t === 3 ? 0.55 : 1;
      this.tape.music(tune);
    }
    n(t) {
      if (!this.on) return;
      let e = this.c,
        n = e.currentTime + (t.at || 0),
        s = e.createBufferSource();
      if (!this.room(t, s)) return;
      s.buffer = this.nb;
      s.playbackRate.value = t.rate || 1;
      let r = e.createBiquadFilter();
      r.type = t.type || 'lowpass';
      r.frequency.setValueAtTime(t.f, n);
      if (t.f2) {
        r.frequency.exponentialRampToValueAtTime(t.f2, n + t.d);
      }
      r.Q.value = t.q || 0.7;
      this.env(s.connect(r), n, t);
      s.start(n, rndS() * 1.5);
      s.stop(n + t.d + 0.05);
    }
    t(t) {
      if (!this.on) return;
      let e = this.c,
        n = e.currentTime + (t.at || 0),
        s = e.createOscillator();
      if (!this.room(t, s)) return;
      s.type = t.w || 'sine';
      s.frequency.setValueAtTime(t.f, n);
      if (t.f2) {
        s.frequency.exponentialRampToValueAtTime(t.f2, n + t.d * (t.fd || 1));
      }
      if (t.fm) {
        let r = e.createOscillator(),
          o = e.createGain();
        r.frequency.value = t.fm;
        o.gain.value = t.fa;
        r.connect(o).connect(s.frequency);
        r.start(n);
        r.stop(n + t.d);
      }
      this.env(s, n, t);
      s.start(n);
      s.stop(n + t.d + 0.05);
    }
    /** the needle: shroud click, gas, and the world going under water */
    inject() {
      if (!this.on) return;
      this.click(1900);
      this.tape.play('spray', { g: 0.9, body: 1 });
      this.tape.play('slow', { g: 0.8, body: 1, at: 0.12 });
      this.n({ type: 'highpass', f: 3200, f2: 5200, d: 0.34, g: 0.4, body: 1, a: 0.01 });
      this.t({ f: 210, f2: 60, d: 0.09, g: 0.7, w: 'triangle', body: 1 });
      this.n({ type: 'bandpass', f: 900, f2: 240, q: 2, d: 0.16, g: 0.5, body: 1, at: 0.02 });
      this.t({ f: 48, f2: 150, d: 0.55, g: 0.5, w: 'sine', body: 1, at: 0.06, a: 0.2 });
      let f = this.ear.frequency,
        c = this.c.currentTime;
      f.cancelScheduledValues(c);
      f.setValueAtTime(20000, c);
      f.exponentialRampToValueAtTime(260, c + 0.05);
      f.setValueAtTime(260, c + 0.32);
      f.exponentialRampToValueAtTime(20000, c + 0.95);
    }
    heart(k = 1) {
      this.t({ f: 62, f2: 36, d: 0.13, g: 0.75 * k, body: 1 });
      this.t({ f: 54, f2: 32, d: 0.16, g: 0.5 * k, body: 1, at: 0.14 });
    }
    /** in: drawing air; otherwise letting it go. spent: after the drug */
    breath(into, k = 1, spent = 0) {
      this.n({ type: 'bandpass', f: into ? 1500 : 820, f2: into ? 2300 : 420, q: 0.9, d: (into ? 0.26 : 0.34) * (1 + spent), a: 0.09, g: 0.11 * k, body: 1 });
      if (!into) this.t({ f: 135 - spent * 25, f2: 92, d: 0.26 + spent * 0.2, a: 0.05, g: 0.028 * k, w: 'sawtooth', fm: 23, fa: 22, body: 1 });
    }
    /** foam from the medic's sprayer */
    foam(k, p) {
      this.n({ type: 'bandpass', f: 2600, f2: 1700, q: 0.6, d: 0.22, a: 0.05, g: 0.07 * k, p });
      this.t({ f: 420 + rndS() * 160, f2: 640, d: 0.07, g: 0.02 * k, p });
    }
    /** what a round does to what it meets */
    strike(kind, k = 1, p = 0) {
      let e = 0.88 + rndS() * 0.24;
      if (kind === 'plate') {
        this.t({ f: 2700 * e, f2: 2300 * e, d: 0.16, g: 0.1 * k, w: 'triangle', p, r: 0.5 });
        this.t({ f: 4300 * e, f2: 3900 * e, d: 0.07, g: 0.06 * k, p });
        this.n({ type: 'highpass', f: 3600, d: 0.03, g: 0.24 * k, p });
        return;
      }
      // shell cracks, then what is under it
      this.n({ type: 'bandpass', f: (kind === 'head' ? 2300 : 1500) * e, q: 1.6, d: 0.028, g: 0.42 * k, p });
      this.n({ f: (kind === 'soft' ? 620 : 420) * e, f2: 130, d: kind === 'soft' ? 0.15 : 0.1, g: 0.42 * k, p, at: 0.006 });
      this.t({ f: 150 * e, f2: 52, d: 0.08, g: 0.36 * k, w: 'triangle', p });
      if (kind === 'head') this.n({ type: 'bandpass', f: 1100 * e, f2: 380, q: 3, d: 0.12, g: 0.34 * k, p, at: 0.02 });
    }
    shell(k, p) {
      let f = 3400 + rndS() * 1500;
      this.t({ f, f2: f * 0.96, d: 0.09, g: 0.022 * k, p });
      this.t({ f: f * 1.51, d: 0.05, g: 0.012 * k, p, at: 0.05 + rndS() * 0.05 });
    }
    env(t, e, n) {
      let s = this.c,
        r = s.createGain();
      r.gain.setValueAtTime(1e-4, e);
      r.gain.exponentialRampToValueAtTime(Math.max(2e-4, n.g), e + (n.a || 0.002));
      r.gain.exponentialRampToValueAtTime(1e-4, e + n.d);
      t.connect(r);
      let o = r;
      if (n.p && s.createStereoPanner) {
        let a = s.createStereoPanner();
        a.pan.value = Math.max(-1, Math.min(1, n.p));
        r.connect(a);
        o = a;
      }
      o.connect(n.body ? this.body : this.out);
      if (n.r) {
        let a = s.createGain();
        a.gain.value = n.r;
        o.connect(a).connect(this.rev);
      }
    }
    shot(t) {
      let e = 0.92 + rndS() * 0.16;
      this.n({
        f: 7e3 * e,
        f2: 700,
        d: 0.1,
        g: 0.5,
        r: 0.5,
      });
      this.t({
        f: 190 * e,
        f2: 42,
        d: 0.12,
        g: 0.75,
        w: 'triangle',
      });
      this.n({
        type: 'bandpass',
        f: 2400 * e,
        q: 1.2,
        d: 0.045,
        g: 0.42,
      });
      if (t) {
        this.t({
          f: 900,
          f2: 180,
          d: 0.07,
          g: 0.1,
          w: 'sawtooth',
        });
      }
    }
    far(t, e) {
      this.n({
        f: 1500,
        f2: 300,
        d: 0.14,
        g: 0.13 * t,
        p: e,
        r: 0.8,
      });
      this.t({
        f: 120,
        f2: 50,
        d: 0.1,
        g: 0.12 * t,
        p: e,
      });
    }
    hit(t = 1, e = 0) {
      this.n({
        type: 'bandpass',
        f: 700 + rndS() * 500,
        q: 1,
        d: 0.07,
        g: 0.22 * t,
        p: e,
      });
      this.t({
        f: 160,
        f2: 60,
        d: 0.06,
        g: 0.22 * t,
        p: e,
      });
    }
    mark(t) {
      this.t({
        f: t ? 900 : 1500,
        f2: t ? 500 : 1300,
        d: t ? 0.09 : 0.035,
        g: t ? 0.14 : 0.07,
        w: 'triangle',
      });
    }
    boom(t = 1, e = 0) {
      this.n({
        f: 1400,
        f2: 60,
        d: 1.3,
        g: 0.85 * t,
        p: e,
        r: 1,
      });
      this.t({
        f: 92,
        f2: 24,
        d: 0.9,
        g: 1 * t,
        p: e,
      });
      this.n({
        type: 'highpass',
        f: 2500,
        d: 0.18,
        g: 0.28 * t,
        p: e,
      });
    }
    screech(t = 1, e = 0, n = 1) {
      let s = (620 + rndS() * 700) * n;
      this.t({
        f: s,
        f2: s * 0.45,
        d: 0.28 + rndS() * 0.2,
        g: 0.085 * t,
        w: 'sawtooth',
        fm: 45 + rndS() * 50,
        fa: s * 0.4,
        p: e,
        r: 0.6,
      });
      this.n({
        type: 'bandpass',
        f: s * 2.4,
        q: 3,
        d: 0.24,
        g: 0.1 * t,
        p: e,
      });
    }
    /** big: hers, lower than any other */
    roar(t = 1, big = 0) {
      this.tape.play('roar', { g: (big ? 0.85 : 0.55) * t, rate: (big ? 0.8 : 1) * (0.95 + rndS() * 0.1), gap: 0.5 });
      this.t({
        f: 118,
        f2: 52,
        d: 1.6,
        g: 0.42 * t,
        w: 'sawtooth',
        fm: 31,
        fa: 55,
        r: 1,
        a: 0.06,
      });
      this.t({
        f: 520,
        f2: 240,
        d: 1.3,
        g: 0.12 * t,
        w: 'sawtooth',
        fm: 73,
        fa: 260,
        r: 1,
        a: 0.05,
      });
      this.n({
        type: 'bandpass',
        f: 900,
        f2: 300,
        q: 1.2,
        d: 1.5,
        g: 0.35 * t,
        a: 0.05,
        r: 1,
      });
    }
    /** a voice for each of them: the pack's call, the roller, the burrower, the marksman's string, an egg */
    howl(k = 1, p = 0) {
      let f = 330 + rndS() * 90;
      this.t({ f, f2: f * 1.9, fd: 0.5, d: 0.75, g: 0.13 * k, w: 'sawtooth', fm: 38, fa: 120, p, r: 0.9, a: 0.08 });
      this.n({ type: 'bandpass', f: 1500, f2: 2600, q: 4, d: 0.7, g: 0.12 * k, p, a: 0.1, r: 0.6 });
    }
    curl(k = 1, p = 0) {
      for (let i = 0; i < 6; i++) this.n({ type: 'bandpass', f: 1500 + i * 230, q: 7, d: 0.04, g: 0.26 * k, p, at: i * 0.05 });
    }
    roll(k = 1, p = 0) {
      this.n({ type: 'bandpass', f: 210 + rndS() * 60, q: 1.4, d: 0.17, g: 0.5 * k, p, a: 0.03 });
      this.n({ type: 'bandpass', f: 1900, q: 5, d: 0.03, g: 0.13 * k, p });
    }
    burrow(k = 1, p = 0) {
      this.n({ f: 130, f2: 55, d: 0.55, g: 0.75 * k, p, a: 0.12 });
      this.n({ type: 'bandpass', f: 520 + rndS() * 200, q: 2.5, d: 0.3, g: 0.12 * k, p, a: 0.08 });
    }
    wail(k = 1, p = 0, e = 1) {
      this.t({ f: 190 * e, f2: 74 * e, d: 0.95, g: 0.30 * k, w: 'sawtooth', fm: 17, fa: 60, p, r: 0.8, a: 0.05 });
      this.n({ type: 'bandpass', f: 820 * e, f2: 260, q: 2.2, d: 0.8, g: 0.34 * k, p, a: 0.04, r: 0.6 });
    }
    quill(k = 1, p = 0) {
      this.t({ f: 520, f2: 130, d: 0.07, g: 0.24 * k, w: 'triangle', p });
      this.n({ type: 'bandpass', f: 3000, f2: 1200, q: 2, d: 0.11, g: 0.22 * k, p });
    }
    pop(k = 1, p = 0) {
      this.n({ f: 900, f2: 160, d: 0.24, g: 0.6 * k, p, r: 0.4 });
      this.t({ f: 240, f2: 60, d: 0.13, g: 0.4 * k, w: 'triangle', p });
      this.n({ type: 'bandpass', f: 1700, f2: 600, q: 3, d: 0.32, g: 0.2 * k, p, at: 0.04 });
    }
    thunder(t = 1) {
      this.n({
        f: 900,
        f2: 50,
        d: 3.2,
        g: 0.55 * t,
        a: 0.02,
        r: 0.8,
      });
      this.n({
        f: 240,
        f2: 40,
        d: 4,
        g: 0.5 * t,
        a: 0.5,
      });
    }
    zap(t = 1) {
      this.n({
        type: 'highpass',
        f: 3e3,
        d: 0.16,
        g: 0.3 * t,
      });
      this.t({
        f: 1700,
        f2: 90,
        d: 0.2,
        g: 0.16 * t,
        w: 'sawtooth',
        r: 0.6,
      });
    }
    click(t = 900) {
      this.n({
        type: 'bandpass',
        f: t,
        q: 5,
        d: 0.04,
        g: 0.35,
      });
      this.t({
        f: t * 0.3,
        f2: t * 0.15,
        d: 0.04,
        g: 0.12,
      });
    }
    ui(t = 1) {
      this.t({
        f: 520,
        f2: 520 * (t ? 1.5 : 0.7),
        d: 0.16,
        g: 0.1,
        w: 'triangle',
      });
      this.t({
        f: 780,
        f2: 780 * (t ? 1.5 : 0.7),
        d: 0.2,
        g: 0.07,
        at: 0.07,
      });
    }
    beep() {
      this.t({
        f: 1180,
        d: 0.09,
        g: 0.07,
      });
      this.t({
        f: 1180,
        d: 0.09,
        g: 0.05,
        at: 0.16,
      });
    }
    hurt() {
      this.n({
        f: 500,
        f2: 120,
        d: 0.2,
        g: 0.5,
      });
      this.t({
        f: 95,
        f2: 45,
        d: 0.18,
        g: 0.5,
      });
    }
    tick() {
      if (!this.on || !this.mus) return;
      // the made score plays where there is no recorded one
      if (this.tape.lean(this.mus)) return (this.next = 0);
      let t = this.c,
        e = 60 / this.bpm / 2;
      for (this.next < t.currentTime && (this.next = t.currentTime + 0.05); this.next < t.currentTime + 0.18; ) {
        let n = this.next - t.currentTime,
          s = this.step++ % 32,
          r = this.mus,
          o = this.bpm < 120 ? [41.2, 41.2, 43.7, 38.9][(this.step >> 5) % 4] : [36.7, 36.7, 43.7, 32.7][(this.step >> 5) % 4];
        if (s % 8 === 0 || (r > 0.5 && s % 8 === 3) || (r > 0.7 && s % 16 === 14)) {
          this.t({
            f: 110,
            f2: 34,
            d: 0.26,
            g: 0.42 * r,
            at: n,
          });
          this.n({
            f: 300,
            d: 0.1,
            g: 0.16 * r,
            at: n,
          });
        }
        if (r > 0.35 && s % 8 === 4) {
          this.n({
            type: 'bandpass',
            f: 1500,
            q: 0.7,
            d: 0.13,
            g: 0.13 * r,
            at: n,
            r: 0.6,
          });
        }
        if (r > 0.55 && s % 2) {
          this.n({
            type: 'highpass',
            f: 7e3,
            d: 0.03,
            g: 0.035 * r,
            at: n,
          });
        }
        if (s % 4 === 0 || (r > 0.6 && s % 4 === 3)) {
          this.t({
            f: o * 2,
            d: 0.2,
            g: 0.1 * r,
            w: 'sawtooth',
            at: n,
          });
        }
        if (s === 0) {
          this.t({
            f: o * 4,
            d: e * 30,
            g: 0.035 * r,
            w: 'triangle',
            at: n,
            a: 0.8,
            r: 1,
          });
          this.t({
            f: o * 4.76,
            d: e * 30,
            g: 0.026 * r,
            w: 'triangle',
            at: n,
            a: 1.2,
            r: 1,
          });
        }
        this.next += e;
      }
    }
  };

export { Sound };
