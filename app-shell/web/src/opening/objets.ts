import { arc, extrude, Heap, ID, lathe, lin, path, tube, V, type M4, type Mat, type Part, type Studio, type V2, type V3 } from './draw.js';

/*
 * The objets of the sign-in: a clock, a moon jar, a lamp, an armillary sphere, a fan and a parasol. Each is turned, bent or
 * folded out of one arc, the one over the double f of the name, and each does what it is for: the clock tells the time where
 * the person is, the lamp lights up, the fan and the parasol open. `line` is the outline that the arc becomes; `parts` is the
 * whole of it at a moment.
 */
export const PI = Math.PI;
/** Half the angle of that arc, as drawn in the mark. */
export const HALF = 0.926;
export const cl = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const sm = (x: number): number => {
  x = cl(x);
  return x * x * (3 - 2 * x);
};
export const seg = (x: number, a: number, b: number): number => cl((x - a) / (b - a));
export const out = (x: number): number => 1 - Math.pow(1 - cl(x), 3);
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** How far it is in what it does (`act`), how much of it has grown (`grow`), and its own clock (`t`). */
export interface Moment {
  now: Date;
  act: number;
  grow: number;
  t: number;
}
export interface Made {
  foot: number;
  h: number;
  size?: number;
  face: number;
  lean?: number;
  line: () => V3[];
  looks: number;
  lampAt?: V3;
  warm?: V3;
  parts: (look: number, m: Moment) => Part[];
}
/** An objet with its looks in hand: the caller names a look by its number. */
const made = <K>(o: Omit<Made, 'looks' | 'parts'> & { looks: K[]; parts: (k: K, m: Moment) => Part[] }): Made => ({
  ...o,
  looks: o.looks.length,
  parts: (n, m) => o.parts(o.looks[n % o.looks.length]!, m),
});

const BRASS: Mat = { c: [0.86, 0.64, 0.33], metal: 1, rough: 0.15 },
  ROSE: Mat = { c: [0.88, 0.57, 0.43], metal: 1, rough: 0.15 },
  STEEL: Mat = { c: [0.78, 0.78, 0.77], metal: 1, rough: 0.14 };
const lacquer = (h: string): Mat => ({ c: lin(h), rough: 0.09, coat: 1.3, bow: 0.16 }),
  porcelain = (h: string): Mat => ({ c: lin(h), rough: 0.1, coat: 1.2, kind: 9 }),
  wood = (h: string): Mat => ({ c: lin(h), rough: 0.26, coat: 0.9, bow: 0.1 }),
  glaze = (h: string): Mat => ({ c: lin(h), rough: 0.12, coat: 1, kind: 3 }),
  stone = (h: string, au = 0, k = 9): Mat => ({ c: lin(h), rough: 0.07, coat: 1.2, kind: 6, c2: [au, k, 0] });
const arch = (w: number, h: number, r: number): V2[] => {
  const a = Math.acos(w / r),
    cy = h - r * Math.sin(a);
  return path([[-w, 0, 0.03], [w, 0, 0.03], [w, h, 0.09], ...arc(0, cy, r, a, PI - a, 40).slice(2, -2), [-w, h, 0.09]], true);
};
const ring = (R: number, w: number, t: number, f = 0.006): V2[] => {
  const p = path(
    [
      [R - t, -w / 2, f],
      [R, -w / 2, f],
      [R, w / 2, f],
      [R - t, w / 2, f],
    ],
    true,
  );
  return [...p, p[0]!];
};
const BAMBOO: Mat = { c: lin('#d3b981'), rough: 0.28, coat: 0.8 };
const flat = (P: V2[], y = 0, z = 0): V3[] => P.map(([a, b]) => [a, b + y, z]);

export const OBJETS = {
  /* tells the time where you are */
  clock(S: Studio): Made {
    const body = S.mesh(extrude(arch(0.54, 0.66, 0.62), 0.34, 0.03)),
      foot = S.mesh(
        extrude(
          path(
            [
              [-0.62, 0, 0.02],
              [0.62, 0, 0.02],
              [0.62, 0.07, 0.025],
              [-0.62, 0.07, 0.025],
            ],
            true,
          ),
          0.42,
          0.012,
        ),
      );
    const bezel = S.mesh(
        lathe(
          [
            ...path([
              [0.368, 0],
              [0.372, 0.03, 0.01],
              [0.392, 0.034, 0.01],
            ]),
            ...arc(0.42, 0.034, 0.03, PI, 0, 20),
            [0.452, 0],
          ],
          128,
        ),
      ),
      dial = S.mesh(
        lathe(
          [
            [0, 0.012],
            [0.1, 0.0118],
            [0.2, 0.011],
            [0.3, 0.0092],
            [0.378, 0.007],
          ],
          96,
        ),
      );
    const hand = (l: number, w: number, tail: number) =>
        S.mesh(
          extrude(
            path(
              [
                [-w * 0.5, -tail, w * 0.3],
                [w * 0.5, -tail, w * 0.3],
                [w, l * 0.62, w * 0.4],
                [0, l, 0.001],
                [-w, l * 0.62, w * 0.4],
              ],
              true,
            ),
            0.008,
            0.003,
          ),
        ),
      hr = hand(0.205, 0.015, 0.05),
      mn = hand(0.318, 0.0105, 0.06),
      sc = S.mesh(
        extrude(
          path(
            [
              [-0.0042, -0.09],
              [0.0042, -0.09],
              [0.0028, 0.33],
              [-0.0028, 0.33],
            ],
            true,
          ),
          0.004,
          0.001,
        ),
      ),
      cap = S.mesh(
        lathe(
          path([
            [0, 0.03],
            [0.014, 0.03, 0.008],
            [0.02, 0],
          ]),
          32,
        ),
      ),
      ball = S.mesh(lathe(arc(0, 0.035, 0.035, -PI / 2, PI / 2, 16), 32)),
      D = 0.505,
      z = 0.17;
    return made({
      foot: 0.52,
      h: 1.02,
      size: 0.88,
      face: -0.3,
      line: () => {
        const A = arch(0.54, 0.66, 0.62),
          i = A.reduce((m, p, k) => (p[0] + p[1] < A[m]![0] + A[m]![1] ? k : m), 0),
          B = [...A.slice(i), ...A.slice(0, i)],
          up = B[1]![1] > B[B.length - 1]![1] ? B : [B[0]!, ...B.slice(1).reverse()],
          n = up.findIndex((p) => p[0] > 0.5 && p[1] < 0.03);
        /* up one side, over, down the other */ return flat(up.slice(0, n < 0 ? undefined : n + 1), 0.13, 0.17);
      },
      looks: [
        { b: lacquer('#1c2f4d'), m: BRASS, d: '#efe9dd', h: '#15120f' },
        { b: lacquer('#0f3529'), m: BRASS, d: '#efe8d8', h: '#15120f' },
        { b: glaze('#d9d5ca'), m: ROSE, d: '#f3efe6', h: '#1d2c42' },
      ],
      parts(k, { now, act, grow }) {
        const g = out(seg(grow, 0, 0.7)),
          up = V.at(0, 0.13, 0),
          deep = V.size(1, 1, Math.max(0.02, g)),
          Z = z * g,
          s = now.getSeconds() + now.getMilliseconds() / 1000,
          m = now.getMinutes() + s / 60,
          h = (now.getHours() % 12) + m / 60,
          u = cl((s % 1) * 8),
          tick = Math.floor(s) - 1 + u * (1 + 0.35 * Math.sin(u * PI)),
          run = 1 - out(act),
          H = (a: number, dz: number): M4 => V.all(up, V.at(0, D, Z + dz), V.rz(-a), V.size(sm(seg(grow, 0.5, 0.8)) || 0.001)),
          ink = { c: lin(k.h), rough: 0.2, coat: 1 },
          turn = sm(seg(grow, 0.25, 0.8)),
          F = V.all(up, V.at(0, D, Z), V.rx(PI / 2));
        return [
          { m: body, O: V.mul(up, deep), mat: k.b },
          { m: foot, O: V.all(V.at(0, 0.06, 0), V.size(g, 1, Math.max(0.02, g))), mat: k.b },
          ...(
            [
              [-0.5, 0.14],
              [0.5, 0.14],
              [-0.5, -0.14],
              [0.5, -0.14],
            ] as V2[]
          ).map(([x, y]) => ({ m: ball, O: V.at(x * g, 0, y * g), mat: k.m, turn })),
          { m: bezel, O: F, mat: { ...k.m, rough: 0.11 }, turn },
          { m: dial, O: F, mat: { c: lin(k.d), rough: 0.14, coat: 0.9, kind: 1, c2: [0.13 + D, 0.378, 0] }, turn },
          { m: hr, O: H((h / 12) * 2 * PI - run * 2.4, 0.026), mat: ink },
          { m: mn, O: H((m / 60) * 2 * PI - run * 9, 0.036), mat: ink },
          { m: sc, O: H((tick / 60) * 2 * PI, 0.045), mat: k.m },
          { m: cap, O: V.all(up, V.at(0, D, Z + 0.03), V.rx(PI / 2)), mat: k.m, turn },
        ];
      },
    });
  },
  /* a moon jar: two bowls joined at the belly, white, and never quite round. Mouth two fifths of its width, foot a third */
  jar(S: Studio): Made {
    const mid = 0.555,
      R = 0.468,
      low = 0.528,
      high = 0.438,
      seam = ([x, y]: V2): V2 => [x + 0.0016 * Math.exp(-Math.pow((y - mid) / 0.02, 2)) - 0.0022 * Math.exp(-Math.pow((y - mid + 0.06) / 0.04, 2)), y];
    const half = (
      [
        [0.161, 0.004],
        [0.165, 0.034],
        ...arc(0, mid, R, -Math.acos(0.172 / R), 0, 26, low).slice(1),
        ...arc(0, mid, R, 0, Math.acos(0.186 / R), 26, high).slice(1),
        [0.189, 0.972],
        [0.199, 1.018],
      ] as V2[]
    ).map(seam);
    const m = S.mesh(
      lathe(
        [
          ...path([
            [0, 0.024],
            [0.138, 0.024, 0.01],
            [0.146, 0, 0.006],
            [0.158, 0, 0.004],
          ]),
          ...half,
          ...path([
            [0.199, 1.018],
            [0.196, 1.027, 0.004],
            [0.187, 1.024, 0.004],
            [0.176, 0.975, 0.02],
            [0.215, 0.9],
          ]).slice(1),
        ],
        112,
      ),
    );
    return made({
      foot: 0.19,
      h: 1.03,
      size: 0.95,
      face: 0,
      line: () => [...half.map(([x, y]): V3 => [-x, y, 0]), ...half.map(([x, y]): V3 => [x, y, 0]).reverse()],
      looks: [{ c: porcelain('#d6d5cb') }, { c: porcelain('#cdd6cf') }, { c: porcelain('#d9d2c4') }],
      parts: (k, { t, grow }) => [{ m, O: V.mul(V.rz(-0.022), V.ry(t * 0.3)), mat: { ...k.c, wob: 0.024 }, turn: sm(seg(grow, 0, 0.85)) }],
    });
  },
  /* lights up */
  lamp(S: Studio): Made {
    const r = 0.385,
      y = 0.985,
      B = arc(0, y - r, r, PI / 2, 0.08, 28),
      rim = B[B.length - 1]!,
      shade = S.mesh(
        lathe(
          [
            ...B,
            ...path([
              [rim[0] + 0.001, rim[1] - 0.012],
              [rim[0] - 0.012, rim[1] - 0.012],
            ]),
            ...arc(0, y - r, r - 0.02, 0.08, PI / 2, 14),
          ],
          112,
        ),
      ),
      hem = S.mesh(lathe([...arc(rim[0], rim[1] - 0.012, 0.011, -PI, PI, 8)], 96)),
      knob = S.mesh(lathe([...arc(0, y + 0.035, 0.028, PI / 2, -PI / 3, 16), [0.012, y + 0.008], [0.03, y - 0.002]], 40));
    const stem = S.mesh(
        lathe(
          path([
            [0, 0.84],
            [0.017, 0.84],
            [0.017, 0.47, 0.01],
            [0.03, 0.455, 0.01],
            [0.03, 0.435, 0.01],
            [0.017, 0.42, 0.02],
            [0.017, 0.15, 0.08],
            [0.1, 0.066, 0.1],
            [0.232, 0.046, 0.02],
          ]),
          64,
        ),
      ),
      base = S.mesh(
        lathe(
          path([
            [0, 0.048],
            [0.255, 0.048, 0.018],
            [0.262, 0, 0.008],
            [0, 0],
          ]),
          96,
        ),
      ),
      bead = S.mesh(lathe(arc(0, 0, 0.0105, PI / 2, -PI / 2, 10), 16)),
      drop = S.mesh(
        lathe(
          path([
            [0, 0.03],
            [0.006, 0.03, 0.004],
            [0.018, -0.012, 0.012],
            [0, -0.026],
          ]),
          24,
        ),
      );
    return made({
      foot: 0.255,
      h: 1.05,
      face: 0.5,
      line: () =>
        flat(
          B.slice()
            .reverse()
            .map(([a, b]): V2 => [-a, b])
            .concat(B.slice(1)),
        ),
      looks: [
        { s: '#efe4d0', m: BRASS, b: wood('#3b2a1e') },
        { s: '#a5c1b0', m: BRASS, b: wood('#3b2a1e') },
        { s: '#dfe3dc', m: STEEL, b: glaze('#dcd7cb') },
        { s: '#d9a79a', m: BRASS, b: wood('#3b2a1e') },
      ],
      lampAt: [0, 0.7, 0],
      warm: [1, 0.62, 0.3],
      parts(k, { act, grow, t }) {
        const turn = sm(seg(grow, 0, 0.7)),
          g = sm(seg(grow, 0.35, 0.9)),
          on = act,
          pull = Math.sin(cl(act * 1.6) * PI) * 0.05 * (act < 0.62 ? 1 : 0),
          x = rim[0] * 0.45,
          zc = rim[0] * 0.45;
        const beads: Part[] = [];
        for (let i = 0; i < 11; i++) beads.push({ m: bead, O: V.all(V.at(x, rim[1] - 0.01 - i * 0.0235 - pull, zc), V.size(g || 0.001)), mat: k.m });
        return [
          { m: shade, O: ID, mat: { c: lin(k.s), rough: 0.22, coat: 0.8, thin: 0.35, glow: on * 0.95 }, turn },
          { m: hem, O: ID, mat: k.m, turn },
          { m: knob, O: ID, mat: k.m, turn },
          { m: stem, O: V.size(g || 0.001, 1, g || 0.001), mat: k.m },
          { m: base, O: V.size(g || 0.001, 1, g || 0.001), mat: k.b },
          ...beads,
          { m: drop, O: V.all(V.at(x, rim[1] - 0.285 - pull, zc), V.size(g || 0.001)), mat: k.m },
        ];
      },
    });
  },
  /* the sky, turning round a stone */
  sphere(S: Studio): Made {
    const Y = 0.74,
      R = 0.4,
      mer = S.mesh(lathe(ring(R + 0.035, 0.03, 0.022), 96)),
      hor = S.mesh(lathe([...ring(R + 0.115, 0.014, 0.075, 0.004)], 96)),
      eq = S.mesh(lathe(ring(R, 0.045, 0.009, 0.003), 96)),
      ecl = S.mesh(lathe(ring(R - 0.012, 0.085, 0.009, 0.003), 96)),
      tro = S.mesh(lathe(ring(R * 0.917, 0.016, 0.009, 0.003), 96)),
      col = S.mesh(lathe(ring(R - 0.004, 0.016, 0.009, 0.003), 96)),
      rod = S.mesh(
        lathe(
          path([
            [0, 0.47],
            [0.007, 0.47, 0.003],
            [0.007, -0.47, 0.003],
            [0, -0.47],
          ]),
          16,
        ),
      ),
      ball = S.mesh(lathe(arc(0, 0, 1, PI / 2, -PI / 2, 24), 48));
    const stem = S.mesh(
        lathe(
          path([
            [0, 0.3],
            [0.03, 0.3, 0.01],
            [0.045, 0.275, 0.015],
            [0.02, 0.25, 0.015],
            [0.03, 0.2, 0.03],
            [0.055, 0.165, 0.03],
            [0.022, 0.12, 0.03],
            [0.05, 0.09, 0.02],
            [0.075, 0.075, 0.01],
          ]),
          48,
        ),
      ),
      bar = S.mesh(
        extrude(
          path(
            [
              [-0.4, 0, 0.02],
              [0.4, 0, 0.02],
              [0.385, 0.075, 0.02],
              [-0.385, 0.075, 0.02],
            ],
            true,
          ),
          0.105,
          0.014,
        ),
      ),
      post = S.mesh(
        tube(
          Array.from({ length: 21 }, (_, i): V2 => {
            const u = i / 20,
              w = 1 - u,
              B = (a: number, b: number, c: number, d: number): number => w * w * w * a + 3 * w * w * u * b + 3 * w * u * u * c + u * u * u * d;
            return [B(0.315, 0.6, 0.335, 0.515), B(0.07, 0.22, 0.52, 0.735)];
          }),
          (u) => 0.0165 + 0.008 * Math.exp(-u * 9) - 0.003 * u,
          12,
        ),
      ),
      arm = S.mesh(lathe(ring(R + 0.062, 0.022, 0.02), 96));
    return made({
      foot: 0.29,
      h: 1.18,
      face: -0.35,
      line: () => arc(0, Y, R + 0.035, PI * 1.5, -PI / 2, 90).map(([x, y]): V3 => [x, y, 0]),
      looks: [
        { m: BRASS, b: wood('#3b2a1e'), g: stone('#12306e', 0.9, 11) },
        { m: ROSE, b: wood('#3b2a20'), g: stone('#e8e2d6', 0, 6) },
        { m: BRASS, b: wood('#3b2a1e'), g: stone('#2c7560', 0.25, 8) },
      ],
      parts(k, { act, grow, t }) {
        const g = sm(seg(grow, 0.3, 0.85)) || 0.001,
          c = V.at(0, Y, 0),
          T = (a: number): number => sm(seg(grow, a, a + 0.5)),
          spin = t * 0.55 + out(act) * 2.6,
          tip = V.all(c, V.rz(-0.409)),
          S1 = V.all(tip, V.ry(spin)),
          bv = { ...k.m, kind: 7 };
        return [
          { m: mer, O: V.mul(c, V.rx(PI / 2)), mat: k.m, turn: T(0) },
          { m: hor, O: c, mat: bv, turn: T(0.12) },
          { m: eq, O: S1, mat: bv, turn: T(0.2) },
          { m: ecl, O: V.all(S1, V.rx(0.409)), mat: bv, turn: T(0.28) },
          { m: tro, O: V.all(S1, V.at(0, R * 0.39, 0)), mat: k.m, turn: T(0.34) },
          { m: tro, O: V.all(S1, V.at(0, -R * 0.39, 0)), mat: k.m, turn: T(0.34) },
          { m: col, O: V.all(S1, V.rx(PI / 2)), mat: k.m, turn: T(0.24) },
          { m: col, O: V.all(S1, V.ry(PI / 2), V.rx(PI / 2)), mat: k.m, turn: T(0.3) },
          { m: rod, O: tip, mat: k.m },
          { m: ball, O: V.all(tip, V.ry(spin * 0.6), V.size(0.165 * g)), mat: k.g },
          ...[0.47, -0.47].map((y) => ({ m: ball, O: V.all(tip, V.at(0, y, 0), V.size(0.02 * g)), mat: k.m })),
          { m: stem, O: V.size(g, 1, g), mat: k.m },
          ...[0, 1].map((i) => ({ m: bar, O: V.all(V.ry(PI / 4 + (i * PI) / 2), V.size(g, 1, g)), mat: k.b })),
          ...[0, 1, 2, 3].map((i) => ({ m: post, O: V.all(V.ry(PI / 4 + (i * PI) / 2), V.size(g, 1, g)), mat: k.m })),
        ];
      },
    });
  },
  /* opens: paper on bamboo, a colour to a fold as on a festive sleeve; or hills behind hills */
  fan(S: Studio): Made {
    const N = 26,
      W = HALF * 2 * 1.12,
      r0 = 0.35,
      r1 = 0.9,
      leaf = S.mesh(new Heap().quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]), true),
      sticks = S.mesh(new Heap().quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]), true),
      guard = S.mesh(
        extrude(
          path(
            [
              [-0.011, -0.03, 0.01],
              [0.011, -0.03, 0.01],
              [0.02, 0.3, 0.02],
              [0.018, 0.896, 0.012],
              [-0.018, 0.896, 0.012],
              [-0.02, 0.3, 0.02],
            ],
            true,
          ),
          0.014,
          0.004,
        ),
      ),
      pin = S.mesh(
        lathe(
          path([
            [0, 0.036],
            [0.02, 0.036, 0.012],
            [0.026, 0.02, 0.006],
            [0.026, -0.02, 0.006],
            [0.02, -0.036, 0.012],
            [0, -0.036],
          ]),
          32,
        ),
      ),
      block = S.mesh(
        extrude(
          path(
            [
              [-0.25, 0, 0.015],
              [0.25, 0, 0.015],
              [0.22, 0.1, 0.03],
              [-0.22, 0.1, 0.03],
            ],
            true,
          ),
          0.2,
          0.014,
        ),
      );
    let was = -1;
    const Y = 0.125;
    return made({
      foot: 0.27,
      h: 1.03,
      size: 0.9,
      face: 0.12,
      line: () => flat(arc(0, 0, r1, PI / 2 + W / 2, PI / 2 - W / 2, 60), Y),
      looks: [
        { l: '#ece5d3', n: 1, s: BAMBOO, g: { c: lin('#8a5a33'), rough: 0.2, coat: 1.1 } },
        { l: '#ece5d3', n: 0, s: BAMBOO, g: { c: lin('#8a5a33'), rough: 0.2, coat: 1.1 } },
      ],
      parts(k, { act, grow }) {
        const o = mix(0.05, 1, out(act)),
          sp = W * o;
        if (Math.abs(o - was) > 1e-4) {
          was = o;
          const L = new Heap(),
            K = new Heap(),
            n = N * 2,
            dz = Math.sqrt(Math.max(0, Math.pow(((W * 0.5) / n) * 1.17, 2) - Math.pow((sp * 0.5) / n, 2))) * 1;
          for (let i = 0; i < n; i++) {
            const a = (i / n - 0.5) * sp,
              b = ((i + 1) / n - 0.5) * sp,
              za = (i % 2 ? 1 : -1) * dz,
              zb = -za,
              P = (t: number, r: number, z: number): V3 => [r * Math.sin(t), r * Math.cos(t), z * r];
            L.quad(P(a, r0, za), P(b, r0, zb), P(b, r1, zb), P(a, r1, za), [
              [i / n, r0],
              [(i + 1) / n, r0],
              [(i + 1) / n, r1],
              [i / n, r1],
            ]);
          }
          for (let i = 1; i < N; i++) {
            const a = (i / N - 0.5) * sp,
              c = Math.cos(a),
              s = Math.sin(a),
              z = (i / N - 0.5) * 0.018,
              P = (x: number, y: number, d: number): V3 => [x * c + y * s, -x * s + y * c, z + d];
            /* each lies a little over the next */ K.quad(P(-0.0125, -0.02, -0.0022), P(0.0125, -0.02, 0.0022), P(0.0125, r0 + 0.03, 0.0022), P(-0.0125, r0 + 0.03, -0.0022), [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ]);
          }
          S.pour(leaf, L);
          S.pour(sticks, K);
        }
        const up = V.at(0, Y, 0),
          G = (s: number): M4 => V.all(up, V.at(0, 0, s * 0.014), V.rz((-s * sp) / 2));
        return [
          { m: leaf, O: up, mat: { c: lin(k.l), rough: 0.62, coat: 0.45, thin: 0.75, glow: 0.05, kind: 5, c2: [k.n, 0, 0] } },
          { m: sticks, O: up, mat: { ...k.s, kind: 8 } },
          { m: guard, O: G(1), mat: { ...k.g, bow: 0 } },
          { m: guard, O: G(-1), mat: { ...k.g, bow: 0 } },
          { m: pin, O: V.mul(up, V.rx(PI / 2)), mat: BRASS },
          { m: block, O: V.size(sm(seg(grow, 0.2, 0.7)) || 0.001, 1, sm(seg(grow, 0.3, 0.8)) || 0.001), mat: wood('#3b2a1e') },
        ];
      },
    });
  },
  /* opens, and turns on its handle */
  parasol(S: Studio): Made {
    const Q = 10,
      L = 0.66,
      top = 1.13,
      silk = S.mesh(new Heap().quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]), true),
      wire = S.mesh(new Heap().quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]), true),
      rod = S.mesh(
        lathe(
          path([
            [0, 1.2],
            [0.006, 1.2, 0.003],
            [0.014, 1.15, 0.01],
            [0.0135, 0.4, 0.004],
            [0.0135, 0.39],
          ]),
          24,
        ),
      ),
      grip = S.mesh(
        tube([[0, 0.42], [0, 0.36], [0, 0.3], [0, 0.24], [0, 0.18], [0, 0.13], ...arc(-0.078, 0.1, 0.078, 0, -PI * 1.02, 26)], (t) => 0.0195 * Math.min(1, 0.35 + t * 14, 0.3 + (1 - t) * 14), 20),
      ),
      ferr = S.mesh(
        lathe(
          path([
            [0.0135, 0.45],
            [0.0215, 0.445, 0.006],
            [0.0215, 0.405, 0.006],
            [0.015, 0.4],
          ]),
          32,
        ),
      ),
      tip = S.mesh(lathe(arc(0, 0, 1, PI / 2, -PI / 2, 14), 20));
    let was = -1;
    const rib = (o: number): V2[] => {
      const p: V2[] = [[0.012, 0]];
      let x = 0.012,
        y = 0;
      const n = 16;
      for (let i = 0; i < n; i++) {
        const s = (i + 0.5) / n,
          d = mix(0.05, PI / 2 - 0.1 - s * HALF * 1.05, o);
        x += (Math.sin(d) * L) / n;
        y -= (Math.cos(d) * L) / n;
        p.push([x, y]);
      }
      return p;
    };
    return made({
      foot: 0.075,
      size: 0.92,
      h: 1.2,
      face: 0.15,
      lean: 0.2,
      line: () => {
        const p = rib(1);
        return [
          ...p
            .slice(1)
            .reverse()
            .map(([x, y]): V3 => [-x, y + top, 0]),
          ...p.map(([x, y]): V3 => [x, y + top, 0]),
        ];
      },
      looks: [
        { l: '#0f3a30', g: wood('#3b2a1e'), m: BRASS },
        { l: '#1c3a63', g: wood('#3b2a1e'), m: BRASS },
        { l: '#dfe0d4', g: wood('#3b2a1e'), m: BRASS },
        { l: '#c98d80', g: wood('#3b2a1e'), m: BRASS },
      ],
      parts(k, { act, grow, t }) {
        const o = out(act);
        if (Math.abs(o - was) > 1e-4) {
          was = o;
          const p = rib(o),
            H = new Heap(),
            K = new Heap(),
            M = 8,
            G = (2 * PI) / Q,
            at = (i: number, j: number, q: number): V3 => {
              const u = j / M,
                [r, y] = p[i]!,
                sag = 1 - (0.055 + 0.16 * (1 - o)) * Math.sin(u * PI) * (i / 16),
                a = (q + u) * G;
              return [r * sag * Math.cos(a), y - 0.0 + 0.02 * Math.sin(u * PI) * (i / 16) * o, -r * sag * Math.sin(a)];
            };
          const nor = (i: number, j: number, q: number): V3 => {
            const a = at(Math.max(0, i - 1), j, q),
              b = at(Math.min(16, i + 1), j, q),
              c = at(Math.max(1, i), Math.max(0, j - 1), q),
              d = at(Math.max(1, i), Math.min(M, j + 1), q);
            return V.norm(V.cross(V.sub(a, b), V.sub(c, d)));
          };
          for (let q = 0; q < Q; q++) {
            const b = H.v.length / 8;
            for (let i = 0; i <= 16; i++) for (let j = 0; j <= M; j++) H.v.push(...at(i, j, q), ...nor(i, j, q), j / M, i / 16);
            for (let i = 0; i < 16; i++)
              for (let j = 0; j < M; j++) {
                const a = b + i * (M + 1) + j;
                H.ix.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2);
              }
          }
          const run = mix(-0.62, -0.24, o);
          for (let q = 0; q < Q; q++) {
            const a = q * G,
              [r, y] = p[8]!,
              A: V2 = [0.02, run],
              dx = r - A[0],
              dy = y - 0.014 - A[1],
              len = Math.hypot(dx, dy),
              m = V.all(V.ry(a), V.at(A[0], A[1], 0), V.rz(Math.atan2(dy, dx)));
            K.box(m, [0, len], [-0.003, 0.003], [-0.003, 0.003]);
            for (let i = 0; i < 16; i += 2) {
              const [x0, y0] = p[i]!,
                [x1, y1] = p[i + 2]!,
                l = Math.hypot(x1 - x0, y1 - y0);
              K.box(V.all(V.ry(a), V.at(x0 - 0.004, y0 - 0.012, 0), V.rz(Math.atan2(y1 - y0, x1 - x0))), [0, l], [-0.0035, 0.0035], [-0.0035, 0.0035]);
            }
          }
          S.pour(silk, H);
          S.pour(wire, K);
        }
        const p = rib(o)[16]!,
          sp = V.ry(t * 0.35 + o * 1.2),
          U = V.mul(V.at(0, top, 0), sp),
          g = sm(seg(grow, 0.2, 0.8)) || 0.001;
        return [
          { m: silk, O: U, mat: { c: lin(k.l), rough: 0.5, coat: 0.7, thin: 0.55, kind: 4 } },
          { m: wire, O: U, mat: k.m },
          ...Array.from({ length: Q }, (_, q): Part => ({ m: tip, O: V.all(U, V.ry((q * 2 * PI) / Q), V.at(p[0], p[1] - 0.004, 0), V.size(0.0095)), mat: k.m })),
          { m: rod, O: ID, mat: k.m },
          { m: ferr, O: ID, mat: k.m },
          { m: grip, O: ID, mat: { ...k.g, bow: 0 } },
        ];
      },
    });
  },
};
