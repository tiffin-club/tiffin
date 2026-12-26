import { DataTexture, DataUtils, Euler, HalfFloatType, LinearFilter, Matrix4, Quaternion, RGBAFormat, Vector3 } from 'three';

var vec = (i, t, e) => new Vector3(i, t, e),
  vecOf = (i) => new Vector3(i[0], i[1], i[2]),
  quat = (i, t, e, n = 'YXZ') => new Quaternion().setFromEuler(new Euler(i, t, e, n)),
  Mat4 = Matrix4,
  TAU = Math.PI * 2,
  { sin: sinA, cos: cosA, abs: absA, min: minA, max: maxA, PI: PI_A, exp: expA } = Math,
  clampA = (i, t = 0, e = 1) => (i < t ? t : i > e ? e : i),
  lerp = (i, t, e) => i + (t - i) * e,
  smoothstep = (i, t, e) => {
    let n = clampA((e - i) / (t - i));
    return n * n * (3 - 2 * n);
  },
  bump = (i, t, e, n) => smoothstep(t, e, i) * (1 - smoothstep(e, n, i)),
  translation = (i, t = 1) => new Mat4().makeTranslation(i.x * t, i.y * t, i.z * t);
function pivot(i, t, e) {
  return translation(e || t)
    .multiply(new Mat4().makeRotationFromQuaternion(i))
    .multiply(translation(t, -1));
}
var basisFrom = (i, t) => {
    let e = i.clone().normalize(),
      n = t.clone().addScaledVector(e, -t.dot(e)).normalize(),
      s = n.clone().cross(e);
    return new Mat4().makeBasis(e, s, n);
  },
  Rig = class {
    constructor(t) {
      this.n = t;
      this.G = Array.from(
        {
          length: t,
        },
        () => new Mat4(),
      );
    }
    fk(t, e, n, s) {
      this.G[t].copy(e).multiply(pivot(n, s));
      return this.G[t];
    }
    ik(t, e, n, s, r, o) {
      let a = vecOf(n[0]),
        l = vecOf(n[1]),
        c = vecOf(n[2]),
        h = l.distanceTo(a),
        f = c.distanceTo(l),
        u = r.clone().sub(s),
        d = u.length(),
        m = (h + f) * 0.995;
      if (d > m) {
        u.multiplyScalar(m / d);
        d = m;
      }
      d = maxA(d, absA(h - f) * 1.05 + 0.001);
      let x = u.clone().normalize(),
        g = o.clone().addScaledVector(x, -o.dot(x)).normalize(),
        p = (h * h - f * f + d * d) / (2 * d),
        y = Math.sqrt(maxA(0, h * h - p * p)),
        _ = s.clone().addScaledVector(x, p).addScaledVector(g, y),
        M = s.clone().addScaledVector(x, d),
        C = l.clone().sub(a),
        A = c.clone().sub(l),
        R = C.clone().cross(A),
        T = _.clone().sub(s),
        S = M.clone().sub(_),
        b = T.clone().cross(S);
      if (b.lengthSq() < 1e-8) {
        b.copy(R);
      }
      let P = (B, O, W, j, q) => {
        let ot = basisFrom(W, b).multiply(basisFrom(O, R).transpose());
        this.G[B].copy(translation(q)).multiply(ot).multiply(translation(j, -1));
      };
      P(t, C, T, a, s);
      P(e, A, S, l, _);
      this.knee = _;
      this.end = M;
      return this.G[e];
    }
  },
  xform = (i, t) => (t.isVector3 ? t.clone() : vecOf(t)).applyMatrix4(i),
  gait = (i, t, e, n) => {
    i = ((i % 1) + 1) % 1;
    if (i < t) {
      let r = i / t;
      return [lerp(-e, e, r), 0];
    }
    let s = (i - t) / (1 - t);
    return [lerp(e, -e, s * s * (3 - 2 * s)), sinA(s * PI_A) * n];
  };
function crawlerBody(i, t) {
  let e = t.legs.map(([s, r, o, a]) => ({
      r: i[s],
      a: r,
      b: o,
      ph: a,
      side: Math.sign(i[s][0][0]) || 1,
    })),
    n = vec(0, t.c, t.cz || 0);
  return {
    C: n,
    legs: e,
    body(s, r, o, a, l, c = 0, h = 0) {
      let f = pivot(quat(r, o, a), n, vec(c, l, n.z + h));
      for (let u of t.body) s.G[u].copy(f);
      return f;
    },
    feet(s, r, o, a = 1) {
      for (let l of e) {
        let c = xform(r, l.r[0]),
          h = o(l, vecOf(l.r[2]));
        s.ik(l.a, l.b, l.r, c, h, vec(l.side * 0.8, 1.6 * a, 0).applyMatrix4(new Mat4().extractRotation(a < 0 ? r : new Mat4())));
      }
    },
    curl(s, r, o, a = 0) {
      for (let l of e) {
        let c = vecOf(l.r[2]),
          h = vecOf(l.r[0]),
          f = vecOf(l.r[1]),
          u = vec(h.x * 1.6 + l.side * 0.1, t.c - 0.3 - 0.1 * l.ph, h.z * 0.75 + sinA(a * 9 + l.ph * 7) * 0.05),
          d = c.lerp(u, o),
          m = xform(r, l.r[0]),
          x = d.applyMatrix4(r),
          g = vec(l.side * 1.2, 1, 0).transformDirection(r);
        s.ik(l.a, l.b, l.r, m, x, g);
      }
    },
  };
}
function skitterClips(i) {
  let t = crawlerBody(i, {
      c: 0.86,
      cz: 0.15,
      body: [0, 1, 2, 11, 12, 13, 14, 15, 16, 17, 18, 19],
      legs: [
        ['FL', 3, 4, 0],
        ['FR', 5, 6, 0.14],
        ['BL', 7, 8, 0.52],
        ['BR', 9, 10, 0.66],
      ],
    }),
    e = (a, l, c, h, f, u = 0, d = 0, m = 0) => {
      for (let [x, g, p] of [
        [-1, 11, 'SL'],
        [1, 14, 'SR'],
      ]) {
        let y = c + d * x,
          _ = a.fk(g, l, quat(y, -x * u, x * u * 0.5 - x * m), vecOf(i[p][0])),
          M = a.fk(g + 1, _, quat(h - d * x * 0.6, 0, 0), vecOf(i[p][1]));
        a.fk(g + 2, M, quat(f, 0, 0), vecOf(i[p][2]));
      }
    },
    n = (a, l, c = 0, h = 0, f = 0, u = 0, d = 0, m = 0, x = 0) => {
      a.fk(2, l, quat(c, h, f), vecOf(i.head));
      let g = a.fk(1, l, quat(u, d, 0), vecOf(i.abd));
      a.fk(19, g, quat(x, d, 0), vecOf(i.tail));
      a.fk(17, g, quat(m * 0.5, -m, -m * 0.7), vecOf(i.WL));
      a.fk(18, g, quat(m * 0.5, m, m * 0.7), vecOf(i.WR));
    },
    s = (a, l, c, h, f) => (u, d) => {
      let m = d * TAU,
        x = (l * a * c) / 2,
        g = t.body(u, 0.06 + sinA(m + 0.6) * f, 0, sinA(m) * f * 0.3, 0.86 - 0.07 + absA(sinA(m)) * f * 0.9);
      n(
        u,
        g,
        -sinA(m + 0.6) * f * 1.1 + 0.05,
        sinA(m * 1) * 0.06,
        0,
        sinA(m - 0.7) * f * 1.3,
        0,
        0.15 + sinA(m * 2) * 0.1,
        sinA(m - 1.2) * 0.3,
      );
      e(u, g, -0.12 + sinA(m + 1) * 0.16, 0.1 + sinA(m + 1.8) * 0.22, 0.12 + sinA(m + 2.2) * 0.2, 0.05, sinA(m) * 0.1);
      t.feet(u, g, (p, y) => {
        let [_, M] = gait(d + p.ph, c, x, h);
        return vec(y.x * 0.92, M, y.z * 0.8 + _);
      });
    },
    r = (a, l, c) => (h, f) => {
      let u = f * 1.5,
        [d, m, x, g] = a(u),
        p = t.body(h, d, m, x, maxA(0.24, g)),
        y = smoothstep(0.12, 0.75, u),
        _ = u < 1.25 ? 1.25 - u : 0,
        M = sinA(u * 47) * 0.1 * _;
      n(h, p, M + 0.35 * y, M * 2 + c * 0.4 * y, 0, -0.35 * y + M, c * 0.2 * y, 0.3 * sinA(u * 40) * _ + 0.5 * y, 0.6 * y);
      e(h, p, -0.35 * y + M, 0.9 * y, 0.7 * y, 0.4 * y, M + c * 0.2 * y, 1.35 * y);
      t.curl(h, p, y * 0.9, _ * u * 2);
    },
    o = (a, l, c) => maxA(0, l * (1 - a / c));
  return {
    run: {
      n: 16,
      dur: 0.42,
      loop: 1,
      speed: 7.6,
      f: s(0.42, 7.6, 0.36, 0.34, 0.13),
    },
    walk: {
      n: 24,
      dur: 0.8,
      loop: 1,
      speed: 2.6,
      f: s(0.8, 2.6, 0.6, 0.2, 0.045),
    },
    idle: {
      n: 48,
      dur: 2.2,
      loop: 1,
      f: (a, l) => {
        let c = l * TAU,
          h = t.body(a, 0.16 + sinA(c) * 0.03, sinA(c) * 0.05, 0, 0.88 + sinA(c * 2) * 0.025);
        n(a, h, -0.12 + sinA(c * 2 + 1) * 0.08, sinA(c + 2) * 0.22, 0, -0.12, 0, 0.35 + 0.06 * sinA(c * 6), 0.3 + sinA(c) * 0.15);
        e(a, h, 0.35 + sinA(c * 2) * 0.08, -0.25, -0.12 + sinA(c * 3) * 0.1, 0.18, 0.07 * sinA(c));
        t.feet(a, h, (f, u) => u);
      },
    },
    // up on the hind legs, scythes wide, shaking
    howl: {
      n: 28,
      dur: 1.15,
      f: (a, l) => {
        let k = smoothstep(0, 0.22, l) * (1 - smoothstep(0.78, 1, l)),
          w = sinA(l * 95) * 0.05 * k,
          h = t.body(a, 0.62 * k, w, w * 0.6, 0.86 + 0.26 * k, 0, 0.18 * k);
        n(a, h, 0.55 * k + w, w * 2, 0, -0.45 * k, 0, 1.2 * k, 0.8 * k);
        e(a, h, 0.95 * k + w, -0.35 * k, -0.3 * k, 0.75 * k, 0);
        t.feet(a, h, (f, u) => vec(u.x, u.z < 0 ? 0.42 * k + w : 0, u.z * (1 - 0.1 * k)));
      },
    },
    attack: {
      n: 24,
      dur: 0.72,
      hit: 0.42,
      f: (a, l) => {
        let c = smoothstep(0, 0.32, l) * (1 - smoothstep(0.34, 0.46, l)),
          h = smoothstep(0.34, 0.46, l) * (1 - smoothstep(0.6, 1, l)),
          f = t.body(a, c * 0.42 - h * 0.3, 0, 0, 0.86 + c * 0.18 - h * 0.14, 0, c * 0.15 - h * 0.55);
        n(a, f, c * 0.2 + h * 0.1, 0, 0, -c * 0.3, 0, c * 0.8, c * 0.5);
        e(a, f, c * 0.75 - h * 1.05, -c * 0.7 + h * 0.75, -c * 0.4 + h * 0.5, 0.12 - h * 0.2, 0);
        t.feet(a, f, (u, d) => vec(d.x, d.z < 0 ? c * 0.22 : 0, d.z - h * 0.25));
      },
    },
    leap: {
      n: 14,
      dur: 0.5,
      loop: 1,
      f: (a, l) => {
        let c = l * TAU,
          h = t.body(a, 0.24 + sinA(c) * 0.04, 0, sinA(c) * 0.06, 0.95);
        n(a, h, -0.1, 0, 0, -0.3, 0, 1 + sinA(c * 2) * 0.3, 0.4);
        e(a, h, 0.7, -0.55, -0.5, 0.35, 0);
        t.feet(a, h, (f, u) => vec(u.x * 0.95, 0.42 + sinA(c + f.ph * 6) * 0.06, u.z * 0.8 + 0.45));
      },
    },
    stagger: {
      n: 12,
      dur: 0.34,
      f: (a, l) => {
        let c = sinA(l * PI_A),
          h = t.body(a, c * 0.34, c * 0.22, -c * 0.24, 0.86 - c * 0.1, 0, c * 0.22);
        n(a, h, c * 0.5, -c * 0.6, c * 0.3, -c * 0.2, c * 0.2, c * 0.8, c * 0.4);
        e(a, h, c * 0.4, -c * 0.3, -c * 0.2, c * 0.4, c * 0.35);
        t.feet(a, h, (f, u) => u);
      },
    },
    // light in all its eyes: low, the head thrown about, one scythe before the face and the other cutting at nothing
    blind: {
      n: 44,
      dur: 1.6,
      loop: 1,
      speed: 1.7,
      f: (a, l) => {
        let c = l * TAU,
          k = sinA(c * 7) * 0.09,
          h = t.body(a, -0.05 + sinA(c * 2) * 0.09, sinA(c) * 0.14, sinA(c + 1) * 0.16, 0.7 + sinA(c * 2 + 1) * 0.06);
        n(a, h, -0.35 + sinA(c * 2) * 0.3 + k, sinA(c) * 0.75 + k, sinA(c * 2) * 0.35, 0.2 + sinA(c * 2) * 0.12, sinA(c) * 0.2, 0.7 + 0.5 * sinA(c * 9), 0.5);
        e(a, h, 0.35 + sinA(c * 2 + 0.6) * 0.3, -0.55 + sinA(c * 2) * 0.3, -0.3, -0.12, 0.5 * sinA(c), 0.12);
        t.feet(a, h, (f, u) => {
          let [d, m] = gait(l + f.ph, 0.62, 0.55, 0.12);
          return vec(u.x * 1.15, m, u.z + d);
        });
      },
    },
    emerge: {
      n: 24,
      dur: 0.8,
      f: (a, l) => {
        let c = 1 - smoothstep(0, 0.8, l),
          h = sinA(l * 60) * c,
          f = t.body(a, 0.9 * c, h * 0.1, h * 0.15, 0.86 - 1.7 * c);
        n(a, f, 0.3 * c, h * 0.3, 0, -0.3 * c, 0, 0.4, 0.3);
        e(a, f, 0.6 * c + 0.1, -0.5 * c, 0, 0.3 * c + 0.05, h * 0.2);
        t.feet(a, f, (u, d) => vec(d.x * (1 - 0.4 * c), -c * 0.5, d.z * (1 - 0.4 * c)));
      },
    },
    crawl: {
      n: 20,
      dur: 0.75,
      loop: 1,
      speed: 1.7,
      f: (a, l) => {
        let c = l * TAU,
          h = t.body(a, 0.1 + sinA(c) * 0.1, 0, sinA(c) * 0.16, 0.42 + sinA(c * 2) * 0.03);
        n(a, h, 0.3 + sinA(c) * 0.2, sinA(c) * 0.2, 0, -0.1, 0, 0.2, 0);
        e(a, h, -0.35 + sinA(c) * 0.4, 0.3, 0.2, 0.3, cosA(c) * 0.35);
        t.feet(a, h, (f, u) => {
          let [d, m] = gait(l + f.ph, 0.6, 0.4, 0.12);
          return vec(u.x * 1.12, m, u.z + d);
        });
      },
    },
    dieA: {
      n: 40,
      dur: 1.5,
      f: r(
        (a) => [
          -PI_A * smoothstep(0, 0.62, a) - 0.15 * sinA(a * 5) * expA(-a * 2),
          0.3 * smoothstep(0, 0.8, a),
          0.25 * smoothstep(0.2, 0.8, a),
          0.86 + 0.35 * sinA(minA(1, a / 0.55) * PI_A) - 0.52 * smoothstep(0.3, 0.62, a),
        ],
        0,
        1,
      ),
    },
    dieB: {
      n: 40,
      dur: 1.5,
      f: r(
        (a) => [
          0.15 * smoothstep(0, 0.3, a),
          -0.5 * smoothstep(0, 0.7, a),
          1.62 * smoothstep(0, 0.5, a) + 0.12 * sinA(a * 9) * expA(-a * 4),
          0.86 - 0.46 * smoothstep(0.05, 0.5, a),
        ],
        0,
        -1,
      ),
    },
    dieC: {
      n: 40,
      dur: 1.5,
      f: r(
        (a) => [
          PI_A * 0.97 * smoothstep(0, 0.55, a),
          0.2,
          -0.2 * smoothstep(0, 0.6, a),
          0.86 + 0.5 * sinA(minA(1, a / 0.5) * PI_A) - 0.52 * smoothstep(0.25, 0.55, a),
        ],
        0,
        1,
      ),
    },
    dieD: {
      n: 40,
      dur: 1.5,
      f: (a, l) => {
        let c = l * 1.5,
          h = smoothstep(0, 0.32, c),
          f = maxA(0, 1 - c),
          u = sinA(c * 44) * 0.08 * f,
          d = t.body(a, -0.1 * h + u, 0.1 * h, 0.16 * h, 0.86 - 0.56 * h + 0.05 * sinA(c * 12) * expA(-c * 5));
        n(a, d, -0.45 * h + u, 0.3 * h, 0, 0.1 * h, 0, 0.4 * h + u, -0.4 * h);
        e(a, d, -0.95 * h, 0.75 * h + u, 0.4 * h, 0.35 * h, 0.12 * h);
        t.feet(a, d, (m, x) => vec(x.x * (1 + 0.3 * h), 0, x.z * (1 + 0.12 * h)));
      },
    },
    dieE: {
      n: 40,
      dur: 1.5,
      f: r(
        (a) => [
          0.1 * sinA(a * 4),
          5.2 * smoothstep(0, 0.75, a),
          -1.7 * smoothstep(0.1, 0.55, a),
          0.86 + 0.3 * sinA(minA(1, a / 0.5) * PI_A) - 0.48 * smoothstep(0.2, 0.6, a),
        ],
        0,
        1,
      ),
    },
  };
}
function spitterClips(i) {
  let t = crawlerBody(i, {
      c: 0.95,
      body: Array.from(
        {
          length: 14,
        },
        (r, o) => o,
      ),
      legs: [
        ['FL', 3, 4, 0],
        ['FR', 5, 6, 0.5],
        ['BL', 7, 8, 0.55],
        ['BR', 9, 10, 0.05],
      ],
    }),
    e = (r, o, a, l, c, h, f, u = 0) => {
      let d = r.fk(1, o, quat(a, l, 0), vecOf(i.torso));
      r.fk(2, d, quat(c, h, 0), vecOf(i.head));
      r.fk(11, d, quat(f, 0, 0), vecOf(i.AL[0]));
      r.fk(12, d, quat(f, 0, 0), vecOf(i.AR[0]));
      r.G[13]
        .copy(o)
        .multiply(translation(vecOf(i.sac)))
        .multiply(new Mat4().makeScale(1 + u, 1 + u, 1 + u))
        .multiply(translation(vecOf(i.sac), -1));
    },
    n = (r, o, a, l, c) => (h, f) => {
      let u = f * TAU,
        d = (o * r * a) / 2,
        m = t.body(h, sinA(u * 2) * c * 0.5, sinA(u) * c, sinA(u) * c, 0.93 + absA(sinA(u)) * c);
      e(h, m, sinA(u * 2 + 1) * c, -sinA(u) * c, sinA(u * 2) * c, sinA(u) * 0.1, sinA(u) * 0.2, sinA(u * 2) * 0.03);
      t.feet(h, m, (x, g) => {
        let [p, y] = gait(f + x.ph, a, d, l);
        return vec(g.x, y, g.z + p);
      });
    },
    s = (r, o) => (a, l) => {
      let c = l * 1.6,
        h = smoothstep(0, 0.7, c),
        f = maxA(0, 1.2 - c),
        u = sinA(c * 40) * 0.07 * f,
        d = t.body(a, o * h, 0.3 * h, r * h + u, 0.95 - 0.52 * h + 0.1 * sinA(c * 6) * expA(-c * 3));
      e(a, d, -0.7 * h + u, 0.4 * h, 0.5 * h + u * 2, -0.5 * h, 0.8 * h, -0.5 * h);
      t.curl(a, d, h * 0.8, f);
    };
  return {
    run: {
      n: 24,
      dur: 0.8,
      loop: 1,
      speed: 4,
      f: n(0.8, 4, 0.55, 0.28, 0.06),
    },
    idle: {
      n: 40,
      dur: 2.4,
      loop: 1,
      f: (r, o) => {
        let a = o * TAU,
          l = t.body(r, 0, sinA(a) * 0.04, 0, 0.95 + sinA(a * 2) * 0.03);
        e(
          r,
          l,
          sinA(a * 2) * 0.04,
          sinA(a) * 0.1,
          sinA(a * 2 + 1) * 0.08,
          sinA(a + 1) * 0.15,
          sinA(a * 2) * 0.15,
          0.05 + sinA(a * 4) * 0.04,
        );
        t.feet(r, l, (c, h) => h);
      },
    },
    attack: {
      n: 32,
      dur: 1.15,
      hit: 0.56,
      f: (r, o) => {
        let a = smoothstep(0, 0.48, o) * (1 - smoothstep(0.5, 0.6, o)),
          l = smoothstep(0.5, 0.58, o) * (1 - smoothstep(0.66, 1, o)),
          c = t.body(r, a * 0.1 - l * 0.12, 0, 0, 0.95 - a * 0.08, 0, a * 0.15 - l * 0.2);
        e(r, c, a * 0.5 - l * 0.75, 0, a * 0.5 - l * 0.4, 0, a * 0.8 - l * 0.6, a * 0.24 - l * 0.2);
        t.feet(r, c, (h, f) => f);
      },
    },
    stagger: {
      n: 12,
      dur: 0.4,
      f: (r, o) => {
        let a = sinA(o * PI_A),
          l = t.body(r, a * 0.15, a * 0.2, a * 0.1, 0.95 - a * 0.1, 0, a * 0.2);
        e(r, l, a * 0.45, -a * 0.3, a * 0.5, a * 0.4, a, 0.1 * a);
        t.feet(r, l, (c, h) => h);
      },
    },
    // the neck wrung from side to side, the mouth open, backing on its legs
    blind: {
      n: 44,
      dur: 1.8,
      loop: 1,
      speed: 1.2,
      f: (r, o) => {
        let a = o * TAU,
          k = sinA(a * 7) * 0.06,
          l = t.body(r, 0.1 + sinA(a * 2) * 0.07, sinA(a) * 0.1, sinA(a + 1) * 0.13, 0.84 + sinA(a * 2) * 0.06, 0, 0.08);
        e(r, l, 0.25 + sinA(a * 2) * 0.25, sinA(a) * 0.45 + k, 0.3 + sinA(a * 2 + 1) * 0.35, sinA(a - 0.7) * 0.8 + k, 0.55 + 0.3 * sinA(a * 5), 0.1 + 0.08 * sinA(a * 6));
        t.feet(r, l, (c, h) => {
          let [f, u] = gait(o + c.ph, 0.62, 0.5, 0.14);
          return vec(h.x * 1.1, u, h.z + f);
        });
      },
    },
    dieA: {
      n: 42,
      dur: 1.6,
      f: s(1.35, 0.1),
    },
    dieB: {
      n: 42,
      dur: 1.6,
      f: s(-1.2, 0.25),
    },
    dieC: {
      n: 42,
      dur: 1.6,
      f: s(0.2, 0.9),
    },
  };
}
function bruteClips(i) {
  let t = crawlerBody(i, {
      c: 1.4,
      body: [0, 1, 10],
      legs: [
        ['FL', 2, 3, 0],
        ['FR', 4, 5, 0.5],
        ['BL', 6, 7, 0.62],
        ['BR', 8, 9, 0.12],
      ],
    }),
    e = (s, r, o, a, l, c) => {
      s.fk(1, r, quat(o, a, 0), vecOf(i.head));
      s.fk(10, r, quat(l, c, 0), vecOf(i.tail));
    },
    n = (s, r, o, a, l, c) => (h, f) => {
      let u = f * TAU,
        d = minA(1.15, (r * s * o) / 2),
        m = t.body(h, sinA(u * c + 0.5) * l, 0, sinA(u) * l * 0.8, 1.36 + absA(sinA((u * c) / 2 + 0.3)) * l * 1.6);
      e(h, m, -sinA(u * c + 0.2) * l * 0.9 - (c === 1 ? 0.28 : 0), sinA(u) * 0.06, sinA(u * c) * 0.1, sinA(u) * 0.22);
      t.feet(h, m, (x, g) => {
        let [p, y] = gait(f + (c === 1 ? (x.r[2][2] < 0 ? x.ph * 0.3 : 0.5 + x.ph * 0.2) : x.ph), o, d, a);
        return vec(g.x, y, g.z + p);
      });
    };
  return {
    run: {
      n: 28,
      dur: 1.15,
      loop: 1,
      speed: 3.4,
      f: n(1.15, 3.4, 0.58, 0.4, 0.05, 2),
    },
    charge: {
      n: 20,
      dur: 0.62,
      loop: 1,
      speed: 11,
      f: n(0.62, 11, 0.34, 0.55, 0.13, 1),
    },
    idle: {
      n: 40,
      dur: 2.8,
      loop: 1,
      f: (s, r) => {
        let o = r * TAU,
          a = t.body(s, sinA(o) * 0.02, 0, 0, 1.4 + sinA(o * 2) * 0.03);
        e(s, a, sinA(o * 2 + 1) * 0.06, sinA(o) * 0.14, sinA(o) * 0.1, sinA(o * 2) * 0.25);
        t.feet(s, a, (l, c) => c);
      },
    },
    roar: {
      n: 40,
      dur: 1.5,
      f: (s, r) => {
        let o = smoothstep(0, 0.25, r) * (1 - smoothstep(0.75, 1, r)),
          a = sinA(r * 95) * 0.03 * o,
          l = t.body(s, o * 0.16, a, a, 1.4 + o * 0.12);
        e(s, l, o * 0.52 + a * 2, a * 2, -o * 0.5, sinA(r * 20) * 0.2 * o);
        t.feet(s, l, (c, h) => vec(h.x, c.ph === 0 ? bump(r, 0.02, 0.14, 0.24) * 0.6 : 0, h.z));
      },
    },
    attack: {
      n: 30,
      dur: 1.1,
      hit: 0.5,
      f: (s, r) => {
        let o = smoothstep(0, 0.38, r) * (1 - smoothstep(0.4, 0.52, r)),
          a = smoothstep(0.42, 0.52, r) * (1 - smoothstep(0.66, 1, r)),
          l = t.body(s, o * 0.34 - a * 0.14, 0, 0, 1.4 + o * 0.32 - a * 0.18, 0, o * 0.3 - a * 0.5);
        e(s, l, o * 0.45 - a * 0.5, 0, -o * 0.4 + a * 0.3, 0);
        t.feet(s, l, (c, h) => vec(h.x, h.z < 0 ? o * 0.85 : 0, h.z));
      },
    },
    stagger: {
      n: 40,
      dur: 2.2,
      f: (s, r) => {
        let o = smoothstep(0, 0.12, r) * (1 - smoothstep(0.75, 1, r)),
          a = t.body(s, -o * 0.22, sinA(r * 14) * 0.05 * o, o * 0.12 + sinA(r * 9) * 0.04 * o, 1.4 - o * 0.34);
        e(s, a, -o * 0.35 + sinA(r * 11) * 0.1 * o, sinA(r * 8) * 0.35 * o, o * 0.4, 0);
        t.feet(s, a, (l, c) => c);
      },
    },
    // a great head swung low and wide, feeling for what it can no longer see
    blind: {
      n: 48,
      dur: 2.4,
      loop: 1,
      speed: 1.1,
      f: (s, r) => {
        let o = r * TAU,
          k = sinA(o * 6) * 0.05,
          a = t.body(s, -0.08 + sinA(o * 2) * 0.05, sinA(o) * 0.12, sinA(o + 0.8) * 0.09, 1.24 + sinA(o * 2) * 0.07);
        e(s, a, -0.25 + sinA(o * 2 + 0.6) * 0.3 + k, sinA(o) * 0.6 + k, 0.2 + sinA(o * 2) * 0.2, -sinA(o) * 0.5);
        t.feet(s, a, (l, c) => {
          let [d, m] = gait(r + l.ph, 0.68, 0.6, 0.22);
          return vec(c.x * 1.08, m, c.z + d);
        });
      },
    },
    dieA: {
      n: 60,
      dur: 2.4,
      f: (s, r) => {
        let o = r * 2.4,
          a = smoothstep(0, 0.7, o),
          l = smoothstep(0.6, 1.3, o),
          c = sinA(o * 30) * 0.03 * maxA(0, 1.6 - o),
          h = t.body(s, a * 0.2 - l * 0.3 + c, 0, l * 0.42 + c, 1.4 + a * 0.3 * (1 - l) - l * 0.66);
        e(s, h, a * 0.5 - l * 0.95, l * 0.4, l * 0.6, l * 0.5);
        t.feet(s, h, (f, u) => vec(u.x * (1 + l * 0.25), u.z < 0 ? a * (1 - l) * 0.4 : 0, u.z * (1 + l * 0.12)));
      },
    },
  };
}
function flyerClips(i) {
  let t = vec(0, 0, 0.2),
    e = (n, s, r, o, a, l, c, h, f, u = 0) => {
      let d = pivot(quat(s, r, o), t, vec(0, u, 0.2));
      n.G[0].copy(d);
      n.fk(1, d, quat(h, 0, 0), vecOf(i.abd));
      n.fk(2, d, quat(c, 0, 0), vecOf(i.head));
      for (let [m, x, g] of [
        [3, -1, 0],
        [4, 1, 0],
        [5, -1, 1],
        [6, 1, 1],
      ]) {
        let p = a - g * 0.35;
        n.fk(m, d, quat(sinA(p) * 0.25, x * l, -x * -sinA(p) * 0 + x * (sinA(p) * 0.85 + 0.12)), vecOf(i['W' + m]));
      }
      n.fk(7, d, quat(f, 0, 0), vecOf(i.C7));
      n.fk(8, d, quat(f, 0, 0), vecOf(i.C8));
    };
  return {
    run: {
      n: 12,
      dur: 0.26,
      loop: 1,
      speed: 9,
      f: (n, s) => {
        let r = s * TAU;
        e(n, -0.1, 0, 0, r, 0, 0.15, -0.15 + sinA(r) * 0.08, 0.2 + sinA(r) * 0.05, -sinA(r) * 0.1);
      },
    },
    dive: {
      n: 12,
      dur: 0.2,
      loop: 1,
      speed: 17,
      f: (n, s) => {
        let r = s * TAU;
        e(n, -0.55, 0, 0, r * 1, -0.75, 0.35, 0.2 + sinA(r) * 0.04, 1);
      },
    },
    attack: {
      n: 16,
      dur: 0.5,
      hit: 0.5,
      f: (n, s) => {
        let r = bump(s, 0, 0.5, 1);
        e(n, 0.3 * r, 0, 0, s * TAU * 2, 0, -0.2 * r, -1.1 * r, -0.8 * r);
      },
    },
    dieA: {
      n: 30,
      dur: 1,
      loop: 1,
      f: (n, s) => {
        let r = s * TAU;
        e(n, r, r, r * 0 + 0.8, sinA(r * 3) * 0.6 + 1, -0.9 + sinA(r * 2) * 0.3, 0.5, 0.7 + sinA(r * 2) * 0.2, 0.5);
      },
    },
    dieB: {
      n: 2,
      dur: 0.1,
      f: (n) => e(n, 0.1, 0, 2.7, -1.2, -1, 0.6, 0.9, 0.9, 0.25),
    },
  };
}
function gunPoints(i) {
  let t = i.gunscale,
    e = i.gun,
    n = (s, r, o) => [e[0] + s * t, e[1] + o * t, e[2] - r * t];
  return {
    grip: n(0, -0.055, -0.055),
    fore: n(0, 0.35, 0),
    muzzle: n(0, 0.875, 0.045),
    cutter: n(0, 0.73, 0.025),
    foam: n(0, 0.65, 0.03),
    long: n(0, 1.36, 0.045),
    butt: n(0, -0.38, 0.03),
    eject: n(0.04, 0.08, 0.06),
  };
}
/** `more(pose, joints)`: clips another part adds to these; J.wear: what a bone past the arms rides on, where it is not the kit's own place */
function soldierClips(i, more) {
  let t = gunPoints(i),
    e = vecOf(i.gun),
    n = vec(0, 1, 0),
    s = (f, u) => {
      let d = vec(0, 1.1, 0),
        m = pivot(quat(u.px || 0, u.py || 0, u.pz || 0), d, vec(u.x || 0, 1.1 + (u.y || 0), u.z || 0));
      f.G[0].copy(m);
      let x = f.fk(1, m, quat(u.cx || 0, u.cy || 0, u.cz || 0), vecOf(i.chest));
      f.fk(2, x, quat(u.hx || 0, u.hy || 0, u.hz || 0), vecOf(i.head));
      if (u.gun) {
        let [p, y, _, M, C, A] = u.gun;
        f.G[13].copy(u.gunWorld ? new Mat4() : x).multiply(pivot(quat(M, C, A), e, vec(p, y, _)));
      }
      let g = (p, y, _, M) => {
        let C = xform(x, i[y][0]);
        f.ik(p, p + 1, i[y], C, _, M.clone().transformDirection(x));
      };
      if (u.arms) {
        g(3, 'armL', xform(x, u.arms[0]), vec(-1, -0.6, 0.6));
        g(5, 'armR', xform(x, u.arms[1]), vec(1, -0.6, 0.6));
      } else {
        let p = f.G[13],
          y = vec(0, 0, 1).transformDirection(p);
        g(5, 'armR', xform(p, t.grip).addScaledVector(y, 0.075).addScaledVector(n, -0.03), vec(0.9, -1, 0.35));
        g(
          3,
          'armL',
          xform(p, u.lh || t.fore)
            .addScaledVector(y, 0.07)
            .addScaledVector(n, -0.055),
          vec(-0.75, -1, 0.15),
        );
      }
      // kit rides on the back, whatever the hands hold rides with the gun
      for (let p = 14; p < f.n; p++) f.G[p].copy(f.G[i.wear ? i.wear[p] ?? 1 : p < 18 ? 1 : 13]);
      for (let [p, y, _] of [
        [0, 'legL', 7],
        [1, 'legR', 10],
      ]) {
        let M = u.feet[p],
          C = vecOf(i[y][2]),
          A = u.local
            ? vec(C.x + (M[0] || 0), C.y + M[1], C.z + M[2]).applyMatrix4(m)
            : vec(C.x + (M[0] || 0) + (u.x || 0) * 0, C.y + M[1], C.z + M[2]);
        f.ik(_, _ + 1, i[y], xform(m, i[y][0]), A, vec((p ? 1 : -1) * 0.18, 0, -1).transformDirection(u.local ? m : new Mat4()));
        let R = quat(M[3] || 0, 0, 0);
        if (u.local) {
          f.G[_ + 2].copy(pivot(new Quaternion().setFromRotationMatrix(new Mat4().extractRotation(f.G[_ + 1])), C, f.end));
        } else {
          f.G[_ + 2].copy(pivot(R, C, f.end));
        }
      }
    },
    // the chest stands SIDE off the line of fire and the rifle turns back onto it
    SIDE = 0.42,
    r = (f = 0, u = 0, d = 0) => [-0.056 + u, 1.625 + d, -0.37 + f * 0.05, 0.02 + f * 0.035, SIDE, 0],
    o = [0.06, 1.45, -0.23, -0.35, 0.55, 0.1],
    a = (f, u, d, m, x, g, p, q = 0) => (y, _) => {
      let M = _ * TAU,
        C = minA(0.62, (u * f * d) / 2),
        A = (R) => {
          let [T, S] = gait(_ + R, d, C, m);
          return [0, S, T, S > 0.02 ? -S * 1.1 : 0];
        };
      s(y, {
        y: -0.09 + absA(cosA(M)) * x,
        px: -p * 0.4,
        py: sinA(M) * 0.12,
        pz: cosA(M) * 0.03,
        cx: -p,
        cy: -sinA(M) * 0.16 - q,
        cz: -cosA(M) * 0.02,
        hx: p * 1.2,
        hy: sinA(M) * 0.04 + q,
        gun: [g[0] + sinA(M) * 0.02, g[1] + absA(sinA(M)) * 0.025, g[2], g[3] + sinA(M * 2) * 0.02, g[4], g[5] + cosA(M) * 0.03],
        feet: [A(0), A(0.5)],
      });
    },
    l = [
      [-0.06, 0, -0.24],
      [0.08, 0, 0.26, 0],
    ],
    c = (f, u) => {
      let d = u * 1.4,
        m = smoothstep(0, 0.55, d),
        x = 0.06 * sinA(d * 14) * expA(-d * 4);
      s(f, {
        local: 1,
        px: 1.52 * m + x,
        py: 0.2 * m,
        y: -0.86 * m + 0.12 * sinA(minA(1, d / 0.45) * PI_A),
        z: 0.5 * m,
        cx: -0.1 * m,
        hx: 0.3 * m,
        hy: 0.5 * m,
        gun: [0.06 - 0.04 * m, 1.6 - 0.3 * m, -0.34, 0.1 + 0.5 * m, 0.5 * m, 0.9 * m],
        feet: [
          [-0.1 * m, 0.06 * m, -0.3 * m],
          [0.12 * m, 0.22 * m, -0.42 * m],
        ],
      });
    },
    h = (f, u) => {
      let d = u * 1.4,
        m = smoothstep(0, 0.3, d),
        x = smoothstep(0.22, 0.7, d);
      s(f, {
        local: 1,
        px: -0.35 * m - 1.15 * x,
        y: -0.4 * m - 0.47 * x,
        z: -0.35 * x,
        pz: 0.2 * x,
        cx: -0.2 * m + 0.25 * x,
        hx: -0.3 * m + 0.3 * x,
        hy: 0.6 * x,
        gun: [0.08, 1.45 - 0.1 * x, -0.3, -0.7 * m, 0.5 * x, 0.3 * x],
        feet: [
          [-0.06, 0.34 * m - 0.2 * x, 0.4 * m - 0.2 * x],
          [0.1, 0.3 * m - 0.28 * x, 0.42 * m - 0.25 * x],
        ],
      });
    };
  if (more && i.wear) return more(s, t);
  return {
    ...(more ? more(s, t) : {}),
    aim: {
      n: 40,
      dur: 2.6,
      loop: 1,
      f: (f, u) => {
        let d = u * TAU;
        s(f, {
          y: -0.1 + sinA(d) * 0.008,
          px: -0.05,
          py: -0.32,
          cx: -0.1,
          cy: -0.1,
          hx: 0.1,
          hz: 0.07,
          hy: 0.4 + sinA(d) * 0.03,
          gun: r(0, sinA(d) * 0.006, sinA(d * 2) * 0.006),
          feet: l,
        });
      },
    },
    fire: {
      n: 9,
      dur: 0.3,
      loop: 1,
      f: (f, u) => {
        let d = sq(1 - ((u * 3) % 1));
        s(f, {
          y: -0.11,
          px: -0.05,
          py: -0.32,
          cx: -0.13 + d * 0.03,
          cy: -0.1 + d * 0.012,
          hx: 0.12,
          hz: 0.08,
          hy: 0.4,
          gun: r(d, sinA(u * TAU) * 0.004, d * 0.008),
          feet: l,
        });
      },
    },
    run: {
      n: 20,
      dur: 0.66,
      loop: 1,
      speed: 5.4,
      f: a(0.66, 5.4, 0.36, 0.3, 0.1, [0.06, 1.46, -0.25, -0.22, 0.55, 0.1], 0.2),
    },
    runfire: {
      n: 24,
      dur: 0.8,
      loop: 1,
      speed: 3.6,
      f: a(0.8, 3.6, 0.5, 0.2, 0.05, r(0.3), 0.1, SIDE),
    },
    idle: {
      n: 48,
      dur: 3.4,
      loop: 1,
      f: (f, u) => {
        let d = u * TAU;
        s(f, {
          y: -0.03 + sinA(d) * 0.01,
          pz: 0.03,
          cx: -0.03 + sinA(d) * 0.012,
          hx: 0.04,
          hy: sinA(d) * 0.35,
          gun: [o[0], o[1] + sinA(d) * 0.01, o[2], o[3], o[4], o[5]],
          feet: [
            [-0.05, 0, -0.08],
            [0.07, 0, 0.1],
          ],
        });
      },
    },
    reload: {
      n: 48,
      dur: 1.8,
      f: (f, u) => {
        let d = smoothstep(0, 0.14, u) * (1 - smoothstep(0.86, 1, u)),
          m = r(0),
          x = bump(u, 0.18, 0.34, 0.5),
          g = bump(u, 0.5, 0.62, 0.72),
          p = [
            lerp(t.fore[0], t.grip[0] - 0.02, d),
            lerp(t.fore[1], t.grip[1] - 0.06 - x * 0.32, d),
            lerp(t.fore[2], t.grip[2] - 0.2 + x * 0.1, d),
          ];
        s(f, {
          y: -0.1,
          px: -0.05,
          py: -0.32,
          cx: -0.08 - d * 0.06,
          cy: -0.1 + d * 0.2,
          hx: -0.12 * d + 0.1,
          hy: 0.4 - 0.3 * d,
          gun: [m[0] - d * 0.03, m[1] - d * 0.1 + g * 0.03, m[2] + d * 0.03, m[3] + d * 0.35, m[4], m[5] - d * 0.5],
          lh: p,
          feet: l,
        });
      },
    },
    hit: {
      n: 12,
      dur: 0.4,
      f: (f, u) => {
        let d = sinA(u * PI_A);
        s(f, {
          y: -0.1 - d * 0.08,
          z: d * 0.1,
          px: d * 0.12,
          cx: d * 0.32 - 0.1,
          cy: -0.1 - d * 0.3,
          hx: -d * 0.3,
          hy: 0.4 + d * 0.2,
          gun: r(d, 0.02, -d * 0.1),
          feet: [
            [-0.06, 0, -0.24 - d * 0.05],
            [0.08, d * 0.05, 0.26 + d * 0.2],
          ],
        });
      },
    },
    float: {
      n: 48,
      dur: 1.8,
      loop: 1,
      f: (f, u) => {
        let d = u * TAU;
        s(f, {
          local: 1,
          px: 0.28 + sinA(d) * 0.1,
          py: sinA(d) * 0.3,
          pz: cosA(d) * 0.2,
          cx: 0.42,
          cz: sinA(d * 2) * 0.1,
          hx: 0.5 + sinA(d * 3) * 0.1,
          hy: sinA(d * 2) * 0.3,
          gun: [0.5, 0.95, -0.1, -1.2, 0.4, 0.2],
          arms: [
            [-0.95 + sinA(d * 3) * 0.1, 1.72 + cosA(d * 2) * 0.2, -0.1],
            [0.95, 1.62 + sinA(d * 3) * 0.2, 0.05 + cosA(d * 2) * 0.1],
          ],
          feet: [
            [-0.05, 0.14 + sinA(d * 3) * 0.12, 0.2 + cosA(d * 3) * 0.16],
            [0.05, 0.08 - sinA(d * 3) * 0.12, 0.1 - cosA(d * 3) * 0.2],
          ],
        });
      },
    },
    dieA: {
      n: 42,
      dur: 1.4,
      f: c,
    },
    dieB: {
      n: 42,
      dur: 1.4,
      f: h,
    },
    seat: {
      n: 40,
      dur: 1.2,
      loop: 1,
      f: (f, u) => {
        let d = u * TAU,
          m = sinA(d * 3) * 0.008;
        s(f, {
          y: -0.44 + m,
          z: 0.15,
          cx: 0.02 + m,
          hx: -0.05 + sinA(d) * 0.03,
          hy: sinA(d) * 0.05,
          gun: [0.02, 1.32 + m, -0.34, 1.25, 0, 0],
          lh: t.fore,
          feet: [
            [-0.06, 0, -0.42],
            [0.06, 0, -0.4],
          ],
        });
      },
    },
    wave: {
      n: 40,
      dur: 1.4,
      loop: 1,
      f: (f, u) => {
        let d = u * TAU;
        s(f, {
          y: -0.06,
          py: 0.5,
          cy: 0.2,
          cx: -0.05,
          hy: 0.5,
          gun: [0.16, 1.32, -0.3, -0.35, 0.3, 0],
          arms: [
            [-0.62, 2.1 + sinA(d) * 0.12, 0.15 - cosA(d) * 0.3],
            [t.grip[0] + 0.1, 1.22, -0.32],
          ],
          feet: l,
        });
      },
    },
  };
}
var sq = (i) => i * i,
  toHalf = DataUtils.toHalfFloat;
function bakeClips(i, t, e = null) {
  let n = 0,
    s = {};
  for (let [f, u] of Object.entries(i)) {
    s[f] = {
      row: n,
      n: u.n,
      dur: u.dur,
      loop: !!u.loop,
      speed: u.speed || 0,
      hit: u.hit || 0,
    };
    n += u.n + 1;
  }
  let r = t * 3,
    o = new Uint16Array(r * n * 4),
    a = e
      ? {
          bone: e.bone,
          p: {},
        }
      : null;
  if (e) for (let f in e.pts) a.p[f] = new Float32Array(n * 3);
  let l = new Rig(t),
    c = new Vector3();
  for (let [f, u] of Object.entries(i))
    for (let d = 0; d <= u.n; d++) {
      let m = s[f].row + d;
      u.f(l, u.loop ? (d % u.n) / u.n : d / u.n);
      if (u.loop && d === u.n) {
        u.f(l, 0);
      }
      for (let x = 0; x < t; x++) {
        let g = l.G[x].elements,
          p = (m * r + x * 3) * 4;
        for (let y = 0; y < 3; y++) {
          o[p + y * 4] = toHalf(g[y]);
          o[p + y * 4 + 1] = toHalf(g[4 + y]);
          o[p + y * 4 + 2] = toHalf(g[8 + y]);
          o[p + y * 4 + 3] = toHalf(g[12 + y]);
        }
      }
      if (e)
        for (let x in e.pts) {
          c.fromArray(e.pts[x]).applyMatrix4(l.G[e.bone]);
          a.p[x].set([c.x, c.y, c.z], m * 3);
        }
    }
  let h = new DataTexture(o, r, n, RGBAFormat, HalfFloatType);
  h.minFilter = h.magFilter = LinearFilter;
  h.generateMipmaps = false;
  h.needsUpdate = true;
  return {
    tex: h,
    clips: s,
    rows: n,
    W: r,
    attach: a,
  };
}

export { bakeClips, smoothstep, pivot, skitterClips, spitterClips, flyerClips, bruteClips, soldierClips, gunPoints, Rig };
