var rndS = Math.random,
  Sound = class {
    constructor() {
      this.on = false;
      this.mus = 0;
      this.bpm = 162;
      this.step = 0;
      this.next = 0;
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
      e.connect(n).connect(t.destination);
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
      t.resume();
    }
    amb(t) {
      if (!this.on) return;
      let e = this.c.currentTime,
        n = (s, r) => s.gain.setTargetAtTime(r, e, 0.8);
      n(this.wind, t === 1 ? 0.1 : 0.03);
      n(this.rain, t === 2 ? 0.055 : t === 3 ? 0.016 : 0);
      n(this.hum, t === 3 ? 0.45 : 0.12);
    }
    n(t) {
      if (!this.on) return;
      let e = this.c,
        n = e.currentTime + (t.at || 0),
        s = e.createBufferSource();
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
      o.connect(this.out);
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
    roar(t = 1) {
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
