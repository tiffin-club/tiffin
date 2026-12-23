// The two of the Vesk that move like nothing else here, and the quills their marksmen throw.
import { ConeGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { stdMat } from './render.js';
import { smoothstep } from './anim.js';

const { sin, cos, abs, max, min, PI, exp } = Math;
const TAU = PI * 2, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const M = () => new Matrix4();
const move = (x, y, z) => M().makeTranslation(x, y, z);
const turn = (axis, a) => M().makeRotationAxis(axis, a);
const about = (p, m) => move(p[0], p[1], p[2]).multiply(m).multiply(move(-p[0], -p[1], -p[2]));
const grow = (k) => M().makeScale(k, k, k);
const mix = (a, b, t) => a + (b - a) * t;

/** 산낭: seven plates. Unrolled it walks on fourteen hooks; shut, it is a wheel with a charge at the hub. */
export function sacClips(J) {
  const hub = [0, J.seg[3][1] - J.r, 0], FULL = TAU / 7, OUT = 0.67;
  /** k: how far shut. a: how far rolled. legs(i): [swing, lift]. y, pitch, roll of the whole. swell: the charge */
  const pose = (R, k, a, legs, y = 0, pitch = 0, roll = 0, wave = 0, t = 0, swell = 0) => {
    const root = move(0, mix(hub[1], OUT, k) + y, 0).multiply(turn(X, pitch - a)).multiply(turn(Z, roll)).multiply(move(-hub[0], -hub[1], -hub[2]));
    R.G[3].copy(root);
    for (let i = 2; i >= 0; i--) R.G[i].copy(R.G[i + 1]).multiply(about(J.seg[i + 1], turn(X, -FULL * k + wave * sin(t + i))));
    for (let i = 4; i < 7; i++) R.G[i].copy(R.G[i - 1]).multiply(about(J.seg[i], turn(X, FULL * k - wave * sin(t + i))));
    for (let i = 0; i < 7; i++) {
      const [s, l] = legs(i), z = J.seg[i][2] + J.step / 2;
      R.G[7 + i].copy(R.G[i]).multiply(about([0, 0.5, z], turn(Y, s).multiply(turn(Z, l)).multiply(grow(mix(1, 0.34, k)))));
    }
    R.G[14].copy(root).multiply(move(hub[0], mix(hub[1] + 0.17, hub[1], k), hub[2])).multiply(grow(mix(0.8, 1.35, k) * (1 + swell))).multiply(move(-J.core[0], -J.core[1], -J.core[2]));
  };
  const step = (p, s, l) => (i) => [sin(p - i * 0.95) * s, cos(p - i * 0.95) * l * (i % 2 ? 1 : -1)];
  const still = () => [0, 0];
  const dead = (side) => (R, u) => {
    const t = u * 1.5, f = smoothstep(0, 0.55, t), kick = exp(-t * 2.4) * sin(t * 34);
    pose(R, 0.30 * f + 0.05 * kick, 0, (i) => [kick * 0.4, side * 0.5 * f + 0.3 * sin(t * 26 + i) * exp(-t * 2)], 0.34 * f + 0.55 * sin(min(1, t / 0.5) * PI), 0.1 * kick, side * PI * f);
  };
  return {
    run: { n: 20, dur: 0.62, loop: 1, speed: 3.6, f: (R, u) => pose(R, 0, 0, step(u * TAU, 0.42, 0.10), 0.02 * sin(u * TAU * 2), 0, 0.03 * sin(u * TAU), 0.05, u * TAU) },
    idle: { n: 24, dur: 1.8, loop: 1, f: (R, u) => pose(R, 0.04 + 0.03 * sin(u * TAU), 0, step(u * TAU, 0.06, 0.02), 0, 0, 0, 0.02, u * TAU, 0.1 * sin(u * TAU)) },
    curl: { n: 16, dur: 0.42, f: (R, u) => { const k = smoothstep(0, 0.8, u); pose(R, k, 0.5 * k, still, 0.22 * sin(u * PI)); } },
    roll: { n: 24, dur: 0.40, loop: 1, speed: 10.5, f: (R, u) => pose(R, 1, 0.5 + u * TAU, still, 0, 0, 0.05 * sin(u * TAU), 0, 0, 0.08 * sin(u * TAU * 2)) },
    open: { n: 14, dur: 0.38, f: (R, u) => { const k = 1 - smoothstep(0.1, 1, u); pose(R, k, 0.5 * k, still, 0.12 * sin(u * PI)); } },
    swell: { n: 14, dur: 0.30, f: (R, u) => pose(R, 1 - 0.35 * u, 0.5, still, 0.05 * u, 0, 0.12 * sin(u * 60) * u, 0, 0, 1.5 * u * u) },
    stagger: { n: 10, dur: 0.3, f: (R, u) => { const k = sin(u * PI); pose(R, 0.12 * k, 0, step(u * 9, 0.4 * k, 0.2 * k), 0.1 * k, 0.2 * k, 0.35 * k); } },
    dieA: { n: 36, dur: 1.5, f: dead(1) },
    dieB: { n: 36, dur: 1.5, f: dead(-1) },
  };
}

/** 잠복충: six rings of throat and three jaws, let up out of the ground and drawn back into it. */
export function lurkClips(J) {
  const up = new Vector3(), side = J.jaw.map((p) => { up.set(p[0], 0, p[2]).normalize(); return new Vector3().crossVectors(Y, up).normalize(); });
  /** y: how far out of the ground. bend(i): [fore, side, twist] of each ring. open: jaws, collar: the torn ground */
  const pose = (R, y, bend, open, collar = 1) => {
    let g = move(0, y, 0);
    for (let i = 0; i < 6; i++) {
      const [f, s, w] = bend(i);
      g = g.clone().multiply(about(J.seg[i], turn(X, -f).multiply(turn(Z, s)).multiply(turn(Y, w || 0))));
      R.G[i].copy(g);
    }
    for (let k = 0; k < 3; k++) R.G[6 + k].copy(g).multiply(about(J.jaw[k], turn(side[k], typeof open === 'function' ? open(k) : open)));
    R.G[9].copy(move(0, -0.6 * (1 - collar), 0)).multiply(grow(max(0.02, collar)));
  };
  const sway = (u, k = 1) => (i) => [(0.05 * sin(u * TAU - i * 0.7) - (i < 2 ? 0.05 : -0.10)) * k, 0.07 * sin(u * TAU + 1 - i * 0.8) * k, 0.05 * sin(u * TAU)];
  const die = (s) => (R, u) => {
    const t = u * 1.5, f = smoothstep(0.05, 0.8, t), w = exp(-t * 2.2) * sin(t * 24);
    pose(R, -0.9 * smoothstep(0.5, 1.5, t), (i) => [0.12 * w + (i ? 0.16 * f : 0.42 * f), s * (i ? 0.13 : 0.55) * f + 0.1 * w, 0.1 * w], 0.9 * f + 0.4 * w, 1);
  };
  return {
    emerge: { n: 22, dur: 0.62, f: (R, u) => { const k = smoothstep(0, 0.55, u), o = sin(min(1, u / 0.8) * PI); pose(R, -4.7 * (1 - k) + 0.35 * sin(smoothstep(0.35, 1, u) * PI), (i) => [-0.07 * o, 0.05 * sin(u * 30 + i) * (1 - u), 0], 0.95 * smoothstep(0.2, 0.6, u) - 0.55 * smoothstep(0.7, 1, u), smoothstep(0, 0.25, u)); } },
    run: { n: 36, dur: 2.3, loop: 1, f: (R, u) => pose(R, 0, sway(u), (k) => 0.30 + 0.16 * sin(u * TAU * 2 + k * 2)) },
    attack: { n: 28, dur: 1.05, hit: 0.5, f: (R, u) => { const a = smoothstep(0, 0.36, u) * (1 - smoothstep(0.38, 0.52, u)), b = smoothstep(0.40, 0.54, u) * (1 - smoothstep(0.66, 1, u)); pose(R, 0.1 * a - 0.35 * b, (i) => [-0.20 * a + (i ? 0.33 : 0.24) * b + 0.04, 0.03 * sin(u * 20 + i), 0], 0.35 + 0.85 * a - 0.35 * b + 0.4 * smoothstep(0.7, 0.8, u) * (1 - smoothstep(0.85, 1, u))); } },
    stagger: { n: 12, dur: 0.42, f: (R, u) => { const k = sin(u * PI); pose(R, -0.2 * k, (i) => [-0.16 * k + 0.05, 0.13 * k * sin(i + u * 9), 0.1 * k], 0.4 + 0.7 * k); } },
    sink: { n: 18, dur: 0.6, f: (R, u) => { const k = u * u; pose(R, -4.7 * k, (i) => [0.04, 0.05 * sin(u * 26 + i) * u, 0], 0.4 * (1 - u), 1 - smoothstep(0.7, 1, u)); } },
    dieA: { n: 40, dur: 1.5, f: die(1) },
    dieB: { n: 40, dur: 1.5, f: die(-1) },
  };
}

const N = 72, O = new Object3D(), q = new Quaternion(), v = new Vector3(), NEG_Z = new Vector3(0, 0, -1);
/** What the marksmen throw. A quill flies flat, stops in what it meets, and stands there a while. */
export class Quills {
  constructor() {
    const g = new ConeGeometry(0.036, 0.95, 5, 1).rotateX(-PI / 2);
    this.m = new InstancedMesh(g, stdMat({ color: 0x5a4a36, roughness: 0.42, emissive: 0x6a2c08, emissiveIntensity: 0.5 }, { key: 'quill' }), N);
    this.m.instanceMatrix.setUsage(DynamicDrawUsage);
    this.m.frustumCulled = false;
    this.a = [];
  }
  throw(from, to, speed = 34, by = null) {
    const T = max(0.12, from.distanceTo(to) / speed), G = 7;
    if (this.a.length >= N) this.a.shift();
    this.a.push({ p: from.clone(), v: new Vector3((to.x - from.x) / T, (to.y - from.y) / T + 0.5 * G * T, (to.z - from.z) / T), life: 3, set: 0, by });
  }
  clear() { this.a.length = 0; }
  /** meets(p, quill) answers what it has run into, if anything: it is held there, or gone when the answer is 2 */
  update(dt, meets) {
    for (let i = this.a.length - 1; i >= 0; i--) {
      const s = this.a[i];
      s.life -= dt;
      if (!s.set) {
        s.v.y -= 7 * dt;
        const n = 1 + ((s.v.length() * dt) / 0.6 | 0);
        for (let k = 0; k < n && !s.set; k++) {
          s.p.addScaledVector(s.v, dt / n);
          const r = meets(s.p, s);
          if (r) { s.set = 1; s.life = r === 2 ? 0 : 4; }
        }
      }
      if (s.life <= 0) this.a.splice(i, 1);
    }
    this.a.forEach((s, i) => {
      O.position.copy(s.p);
      O.quaternion.copy(q.setFromUnitVectors(NEG_Z, v.copy(s.v).normalize()));
      O.scale.setScalar(s.set ? min(1, s.life * 2) : 1);
      O.updateMatrix();
      this.m.setMatrixAt(i, O.matrix);
    });
    this.m.count = this.a.length;
    this.m.instanceMatrix.needsUpdate = true;
  }
}
