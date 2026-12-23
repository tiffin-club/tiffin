import { DataUtils, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { Rig, pivot } from './anim.js';
import { Crowd, loadBin } from './crowd.js';
import { Gait, Leg } from './legs.js';
import { inside, warn } from './hazards.js';
import { loadCNO } from './world.js';
import { U } from './render.js';
import { crowds, fx, gfx, goSlow, hurtMate, hurtPlayer, kinds, now, player, radio, scene, snd, squad, wave, world } from './game.js';
import { foesLeft, ghost } from './chapters.js';
import { ride, wreckRide } from './gear.js';

/** Nera. She walks on four stilts, listens with a horn, receives with two masts, and what is lit inside her is a beacon that is not hers. */
const { abs, atan2, cos, exp, hypot, max, min, PI, random: rand, sin } = Math;
const range = (a, b) => a + (b - a) * rand(), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)), v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), V = (a) => v3(...a);
const E = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'));
const AX = v3(0, 0.12, -0.9927), PETAL = [0, 1, 2].map((k) => { const a = PI / 2 + (k * 2 * PI) / 3; return v3(cos(a), -0.9927 * sin(a), -0.12 * sin(a)); });
export const nera = { on: 0, sil: 0 };
export let boss = null;
export const clearBoss = () => ((boss = null), (nera.on = nera.sil = 0));
let rig, legs, L = new Matrix4(), I = new Matrix4();
const still = () => ({ x: 0, y: 0, z: 0, yaw: PI, s: 1, vx: 0, vz: 0, crouch: 0, kneel: 0, lean: 0, roll: 0, roof: 0, calm: 1, jerk: 0, fl: 0, core: null, tw: 0, ly: 0, lp: 0, open: 0.1, cast: 0, out: 0, ext: 0, lift: 0, crack: 0, shells: 1, wh: [1, 1], mask: 0, hit: [], gait: null, look: null });

export async function loadQueen() {
  try {
    const i = await loadBin('nera'), t = await loadCNO('nera'), J = i.J;
    kinds.qJ = J;
    rig = new Rig(35);
    legs = ['L', 'R'].map((s) => new Leg(J['th' + s], J['sh' + s], J['fo' + s], J['toe' + s])).concat(['L', 'R'].map((s) => new Leg(...J['w2' + s])));
    const c = (crowds.queen = new Crowd(i, t, { idle: { n: 1, dur: 1, f: () => {} } }, { nb: 35, piv: Array.from({ length: 35 }, () => V(J.hips)), max: 1, r: 9, cy: 4, skin2: 1, dist: [46, 90], glow: 4.5, rim: 0.7, key: 'q', shLod: 1 }));
    scene.add(c.group);
  } catch (e) {
    console.error('nera', e);
  }
}
/** her bones for this frame, and where she can be hit */
export function poseQueen(q, dt) {
  const J = kinds.qJ, e = rig, n = now, G = e.G, s = q.s, br = sin(n * 1.5);
  L.makeRotationY(q.yaw).scale(v3(s, s, s)).setPosition(q.x, q.y, q.z);
  I.copy(L).invert();
  if (!q.gait || q.gait.for !== s) {
    q.gait = new Gait(legs.map((l) => l.f.clone().multiplyScalar(s).toArray()), {
      stride: 1.15 * s, lift: 0.75 * s, time: 0.2 * s ** 0.5,
      land: (p) => { if (q.quiet) return; fx.dust(p.x, p.y - 0.4 * s, p.z, 0.8 * s, world.dust); const d = hypot(p.x - player.p.x, p.z - player.p.z); snd.n({ f: 170, d: 0.12, g: 0.3 * clamp(1.1 - d / 34) }); player.shake = max(player.shake, 0.09 * clamp(1.1 - d / 20)); },
    });
    q.gait.for = s;
  }
  if (q.y > 0.05 && !q.sil) {
    // off the ground: the feet come with her, drawn up
    q.gait.f.forEach((f, i) => { q.gait.want(f.p, i, q, () => q.y); f.p.y += 0.5; f.t = -1; });
  } else q.gait.update(dt, q, q.roof ? () => q.roof : world.ground);
  // the look: a head that snaps from one sound to the next
  if (q.look) {
    const a = atan2(-(q.look.x - q.x), -(q.look.z - q.z)), up = atan2(q.look.y + 1.4 - (q.y + 5.2 * s), hypot(q.look.x - q.x, q.look.z - q.z));
    q.ly += (clamp(wrap(a - q.yaw), -1.3, 1.3) - q.ly) * min(1, dt * 9);
    q.lp += (clamp(up, -0.8, 0.6) - q.lp) * min(1, dt * 9);
  }
  const tick = (((sin(((n * 1.7) | 0) * 91.7) * 4375.5) % 1) * 0.34) * (1 - q.kneel) * (q.calm ?? 1);
  q.jerk = (q.jerk || 0) + (tick - (q.jerk || 0)) * min(1, dt * 22);
  const hip = V(J.hips);
  G[0].copy(pivot(E(q.lean + q.kneel * 0.2, 0, q.roll), hip, hip.clone().add(v3(0, br * 0.05 - q.crouch * 1.05 - q.kneel * 1.7, 0))));
  e.fk(1, G[0], E(-0.03 + br * 0.02 - q.crouch * 0.25 - q.kneel * 0.35, q.tw * 0.4, 0), V(J.spine));
  e.fk(2, G[1], E(-0.03 - br * 0.02 - q.lean * 0.6 - q.kneel * 0.35 + q.cast * 0.12, q.tw * 0.6, 0), V(J.chest));
  e.fk(3, G[2], E(q.lp * 0.45 - q.kneel * 0.4, q.ly * 0.45, q.jerk * 0.3), V(J.neck));
  e.fk(4, G[3], E(q.lp * 0.55 + sin(n * 0.8) * 0.04 - q.kneel * 0.3, q.ly * 0.55 + q.jerk * 0.2, q.jerk), V(J.head));
  const head = V(J.head);
  PETAL.forEach((d, k) => {
    const f = sin(n * 5.3 + k * 2) * 0.03 + q.open * sin(n * 31 + k) * 0.03;
    e.fk(7 + k, G[4], new Quaternion().setFromAxisAngle(v3().crossVectors(AX, d).normalize(), -0.44 + q.open * 0.62 + f), head);
  });
  for (const g of [-1, 1]) {
    const S = g < 0 ? 'L' : 'R', o = g < 0 ? 0 : 1;
    e.fk(5 + o, G[2], E(0, -g * (0.02 + br * 0.015 + q.open * 0.07 + q.crack * 0.5), g * q.crack * 0.12), v3(g * 0.6, 4.1, 0.12));
    const m = J['w0' + S], b = 17 + o * 3, z = q.cast * sin(n * 37 + g) * 0.02;
    e.fk(b, G[2], E(-0.06 - q.lean * 0.8 + sin(n * 1.1 + g) * 0.03 - q.kneel * 0.5, 0, -g * (q.cast * 0.42 + sin(n * 0.9) * 0.03 + q.kneel * 0.5) + z), V(m[0]));
    e.fk(b + 1, G[b], E(sin(n * 1.6 + g) * 0.05 + z, 0, -g * q.cast * 0.16), V(m[1]));
    e.fk(b + 2, G[b + 1], E(sin(n * 2.1 + g) * 0.08 - z, 0, -g * q.cast * 0.12), V(m[2]));
    const a = J['w1' + S], h = 23 + o * 3, w = sin(n * 1.3 + g * 1.4) * 0.05;
    // both blades go one way in a sweep, the far one a beat behind
    const out = q.out * (q.side === g || !q.side ? 1 : 0.55);
    e.fk(h, G[2], E(w + q.lift * 0.35 - q.kneel * 0.7, -g * out * (q.side ? g * q.side : 1), g * (q.lift * 0.4 - q.kneel * 0.35)), V(a[0]));
    e.fk(h + 1, G[h], E(-w + q.ext * 0.25, -g * out * 0.25, g * q.lift * 0.2), V(a[1]));
    e.fk(h + 2, G[h + 1], E(w * 1.4 + q.ext * 0.85 - q.lift * 0.5, 0, 0), V(a[2]));
  }
  e.fk(10, G[2], E(sin(n * 1.1) * 0.08, 0, sin(n * 1.4) * 0.08), V(J.core));
  legs.forEach((l, i) => l.solve(G, [11, 14, 29, 32][i], G[0], I, q.gait.f[i].p));
  const h = crowds.queen.b.tex.image, f = h.data, u = h.width, d = DataUtils.toHalfFloat;
  for (let g = 0; g < h.height; g++)
    for (let p = 0; p < 35; p++) {
      const y = G[p].elements, _ = (g * u + p * 3) * 4;
      for (let M = 0; M < 3; M++) for (let c = 0; c < 4; c++) f[_ + M * 4 + c] = d(y[c * 4 + M]);
    }
  crowds.queen.b.tex.needsUpdate = true;
  q.hit = [];
  const x = (g, p, r, m, wi) => q.hit.push({ p: p.applyMatrix4(G[g]).applyMatrix4(L), r: r * s, m, wi });
  x(4, head.clone().addScaledVector(AX, 0.6), 0.64, q.open > 0.5 ? 2.2 : 0.7);
  if (q.shells) x(2, v3(0, 4.1, 0), 0.76, 0.3);
  else {
    x(10, V(J.core), 0.36, 2.2);
    x(2, v3(0, 4.72, 0.3), 0.34, 0.6);
    x(2, v3(0, 3.5, 0.34), 0.34, 0.6);
  }
  x(0, V(J.hips), 0.5, 0.6);
  ['L', 'R'].forEach((S, o) => {
    if (q.wh[o] > 0) {
      x(18 + o * 3, V(J['w0' + S][1]), 0.36, 1.5, o);
      x(19 + o * 3, V(J['w0' + S][2]), 0.34, 1.5, o);
    }
    x(24 + o * 3, V(J['w1' + S][1]), 0.36, 0.8);
  });
  q.core = V(J.core).applyMatrix4(G[10]).applyMatrix4(L);
  q.horn = q.hit[0].p;
}
const shown = () => (crowds.queen ? (boss && boss.on ? boss : nera.sil ? nera : null) : null);
export function stepQueen(dt) {
  const q = shown();
  if (!q) return;
  poseQueen(q, dt);
  if (world.key) {
    // the light she carries is the only one that moves
    world.key.position.copy(q.core);
    world.key.color.setRGB(0.4, 0.9, 1);
    world.key.intensity = q.hide ? 0 : (q.shells ? 30 : 74) * (q.kneel > 0.5 ? 0.15 : 1) * (0.85 + 0.15 * sin(now * 13));
  }
}
export function drawQueen() {
  const q = shown();
  if (q && !q.hide && q.core) crowds.queen.add(q.x, q.y, q.z, q.yaw, 0, 0, q.s, 0, 0, 0, q.fl * 0.4 + (q.warn ? 0.35 : 0), q.mask, -1, 0, 0.3, 1200);
}
/** standing somewhere, far off: a shape with a light in it */
export function showNera(o) {
  Object.assign(nera, still(), { on: 0, sil: 1, quiet: 1, open: 0.1 }, o);
  return nera;
}
export const hideNera = () => (nera.sil = 0);

export function summonQueen() {
  boss = Object.assign(nera, still(), { on: 1, sil: 0, quiet: 0, z: -41, hp: 20000, max: 20000, wh: [1500, 1500], st: 'enter', t: 0, ph: 1, n: 0, end: 0, did: 0, dir: 1, seen: 0 });
}
export function hurtQueen(dmg, h) {
  const q = boss;
  if (!q || !q.on || q.end || q.hide || q.st === 'enter' || q.st === 'phase') return 0;
  if (q.st === 'stag') dmg *= 1.6;
  q.hp -= dmg;
  q.fl = 1;
  if (h && h.wi !== undefined && q.wh[h.wi] > 0 && (q.wh[h.wi] -= dmg) <= 0) {
    // a mast comes down: she is deaf on that side for a while, and calls down less
    const b = 17 + h.wi * 3;
    q.mask |= (1 << (b + 1)) | (1 << (b + 2));
    fx.bolt(h.p, v3(h.p.x, 0, h.p.z), { w: 0.1, br: 3, col: [1, 3, 3.8] });
    for (let k = 0; k < 7; k++) fx.gib('scythe', h.p.x, h.p.y, h.p.z, range(-6, 6), range(2, 7), range(-6, 6), range(0.7, 1.3));
    go('stag');
    snd.roar(1, 1);
    goSlow(0.09);
    player.shake = 0.5;
  }
  const ph = q.hp < q.max * 0.34 ? 3 : q.hp < q.max * 0.67 ? 2 : 1;
  if (ph > q.ph) {
    q.ph = ph;
    q.hp = max(q.hp, q.max * (ph === 2 ? 0.64 : 0.31));
    go('phase');
  }
  if (q.hp <= q.max * 0.015) {
    q.hp = q.max * 0.015;
    q.end = 1;
    go('kneel');
  }
  return dmg;
}
const go = (st) => { boss.st = st; boss.t = 0; boss.did = 0; boss.warn = 0; };
const ORDER = [0, ['sweep', 'scream', 'storm', 'leap', 'call'], ['tele', 'storm', 'leap', 'sweep', 'scream', 'call'], ['leap', 'tele', 'sweep', 'storm', 'tele', 'scream', 'call']];
const near = () => hypot(player.p.x - boss.x, player.p.z - boss.z);
const reach = (h, dmg, push = 9) => {
  if (inside(h, player.p.x, player.p.z, 0.2)) {
    const d = near() + 0.1;
    hurtPlayer(dmg, boss.x, boss.z);
    player.dv.set(((player.p.x - boss.x) / d) * push, 0, ((player.p.z - boss.z) / d) * push);
  }
  for (const s of squad) if (s.hp > 0 && inside(h, s.x, s.z, 0.2)) { hurtMate(s, dmg * 0.9); throwMate(s, push); }
};
const throwMate = (s, k) => {
  const d = hypot(s.x - boss.x, s.z - boss.z) + 0.1;
  Object.assign(s, { thrown: 1, vx: ((s.x - boss.x) / d) * k, vz: ((s.z - boss.z) / d) * k, vy: 5, clip: 'float' });
};
function crackle(a, b, n = 2) {
  for (let i = 0; i < n; i++) fx.bolt(a, b, { w: 0.06, br: 1, col: [0.7, 2.6, 3.2] });
}
export function updateQueen(dt) {
  const q = boss;
  if (!q || !q.on) return;
  snd.tape.far = 1;
  snd.tape.hold('drone', 0.22);
  q.t += dt;
  q.fl = max(0, q.fl - dt * 8);
  q.look = player.p;
  const P = player.p, dx = P.x - q.x, dz = P.z - q.z, d = hypot(dx, dz) + 0.01, face = atan2(-dx, -dz), t = q.t, st = q.st;
  const w = { open: 0.12, cast: 0, out: 0, ext: 0, lift: 0, crouch: 0, kneel: 0, lean: 0 };
  let wx = 0, wz = 0, acc = 26, turn = 5, rate = 9;
  const run = (x, z, sp) => { const a = x - q.x, b = z - q.z, l = hypot(a, b) + 0.01, v = min(sp, l * 3); wx = (a / l) * v; wz = (b / l) * v; };
  if (st === 'enter') {
    // slow: the light first, then the blades, then the rest of her
    world.open = smooth(0.4, 3, t);
    q.calm = 0.5;
    w.open = t > 5 ? 1 : 0.05;
    if (t < 4.6) run(0, -19, 5.2);
    w.lean = t < 4 ? -0.12 : 0;
    w.cast = smooth(4.6, 5.4, t);
    if (t > 0.05 && !q.did) { q.did = 1; snd.boom(0.7); }
    if (t > 5 && q.did < 2) { q.did = 2; snd.wail(1, 0, 0.6); snd.roar(1, 1); player.shake = 0.6; gfx.u.shock.value = 0.8; }
    if (t > 6.4) { q.calm = 1; radio.say('c6'); radio.say('c7', { wait: 1.5 }); go('stalk'); }
  } else if (st === 'stalk') {
    // circles at a run, faster than anyone in boots
    if (!q.did) { q.did = 1; if (rand() < 0.45) q.dir *= -1; q.R = range(8.5, 11.5); }
    const a = atan2(q.x - P.x, q.z - P.z) + q.dir * 0.75;
    let X = P.x + sin(a) * q.R, Z = P.z + cos(a) * q.R;
    if (abs(X) > 16 || Z > 13 || Z < -27) q.dir *= -1;
    run(clamp(X, -16, 16), clamp(Z, -27, 13), [0, 10, 12.5, 14.5][q.ph]);
    w.lean = -0.08;
    if (t > [0, 2.2, 1.5, 1.05][q.ph]) {
      const o = ORDER[q.ph];
      let a = o[q.n++ % o.length];
      if (a === 'storm' && q.wh[0] <= 0 && q.wh[1] <= 0) a = 'leap';
      if (a === 'call' && foesLeft() > 14) a = 'scream';
      go(a === 'sweep' ? 'rush' : a);
    }
  } else if (st === 'rush') {
    run(P.x, P.z, 15.5);
    w.lean = -0.2;
    w.out = 0.5;
    acc = 40;
    if (d < 6.4 || t > 1.3) go('sweep');
  } else if (st === 'sweep') {
    // wide, low and drawn first: back out of it, or jump it
    const T = q.ph === 1 ? 0.85 : 0.66, twice = q.ph > 1;
    if (!q.did) { q.did = 1; q.side = rand() < 0.5 ? -1 : 1; q.fy = face; q.h = warn(q.x, q.z, 8.6, T, { kind: 1, arc: 1.75, yaw: face }); snd.t({ f: 180, f2: 420, d: T, g: 0.12, w: 'sawtooth' }); }
    turn = 0;
    q.yaw += wrap(q.fy - q.yaw) * min(1, dt * 9);
    q.warn = t < T;
    const k = t < T ? 0 : smooth(T, T + 0.2, t) * (1 - smooth(T + 0.5, T + 0.8, t));
    w.out = t < T ? 1.25 * smooth(0, T * 0.7, t) : t < T + 0.5 ? -1.5 : 0;
    w.ext = t < T ? 0.5 : k;
    w.lift = t < T ? 0.6 : -0.1;
    w.crouch = 0.35 + 0.25 * k;
    q.tw += ((t < T ? -0.5 : t < T + 0.5 ? 0.7 : 0) * -q.side - q.tw) * min(1, dt * (t < T ? 6 : 20));
    rate = t < T ? 7 : 24;
    if (t >= T && q.did === 1) {
      q.did = 2;
      snd.n({ type: 'bandpass', f: 2600, f2: 500, d: 0.24, g: 0.7 });
      snd.tape.play('stab', { g: 0.8, rate: 0.95 + rand() * 0.15 });
      player.shake = max(player.shake, 0.35);
      if (P.y < 0.9 || ride) reach(q.h, 54, 12);
      for (let i = 0; i < 9; i++) { const a = q.yaw + range(-1.6, 1.6), r = range(4, 8.4); fx.sparks(q.x - sin(a) * r, 0.2, q.z - cos(a) * r, -sin(a), 1, -cos(a), 5); }
    }
    if (t > T + 0.62) { q.side = 0; if (twice && !q.again) { q.again = 1; go('sweep'); } else { q.again = 0; go('stalk'); } }
  } else if (st === 'leap') {
    const T = 0.55, A = 0.75;
    if (!q.did) { q.did = 1; q.h = warn(P.x, P.z, 5, T + A, { follow: (h) => { if (h.t > A) { h.x = clamp(P.x + player.v.x * 0.35, -16, 16); h.z = clamp(P.z + player.v.z * 0.35, -26, 13); } } }); snd.wail(0.8, 0, 1.3); }
    w.crouch = t < T ? 1 : 0;
    w.out = t < T ? 0.4 : 0.9;
    w.lift = t > T ? 0.9 : 0;
    w.ext = t > T ? 0.7 : 0;
    if (t >= T && q.did === 1) { q.did = 2; q.ax = q.x; q.az = q.z; snd.n({ f: 400, f2: 1400, type: 'bandpass', d: 0.4, g: 0.5 }); for (let i = 0; i < 4; i++) fx.dust(q.x, 0, q.z, 2.4, world.dust); }
    if (q.did === 2) {
      const k = clamp((t - T) / A);
      q.x = q.ax + (q.h.x - q.ax) * k;
      q.z = q.az + (q.h.z - q.az) * k;
      q.y = 4 * 5.4 * k * (1 - k);
      q.vx = q.vz = 0;
      if (k >= 1) {
        q.did = 3;
        q.y = 0;
        q.gait.set = false;
        warn(q.x, q.z, 1, 1.3, { kind: 3, dmg: 30 });
        reach(q.h, 58, 14);
        gfx.u.shock.value = 0.9;
        snd.boom(1);
        snd.tape.play('quake', { g: 0.8 });
        player.shake = 0.8;
        for (let i = 0; i < 10; i++) fx.dust(q.x + sin(i) * 3, 0, q.z + cos(i) * 3, 3, world.dust);
      }
      acc = 0;
    }
    if (q.did === 3) { w.crouch = 1 - smooth(T + A, T + A + 0.5, t); if (t > T + A + (q.ph === 3 ? 0.35 : 0.8)) go('stalk'); }
  } else if (st === 'tele') {
    // gone in static, back behind you with the blades already up
    q.cast = 1;
    if (!q.did) { q.did = 1; snd.zap(0.9); snd.t({ f: 900, f2: 60, d: 0.4, g: 0.2, w: 'square' }); }
    if (t < 0.4 && rand() < dt * 40) crackle(v3(q.x + range(-2, 2), 7, q.z + range(-2, 2)), v3(q.x + range(-2, 2), 0, q.z + range(-2, 2)), 1);
    if (t > 0.4 && q.did === 1) {
      q.did = 2;
      q.hide = 1;
      U.uFlash.value = max(U.uFlash.value, 0.6);
      const y = player.yaw + range(-0.6, 0.6);
      q.x = clamp(P.x + sin(y) * 6, -16, 16);
      q.z = clamp(P.z + cos(y) * 6, -26, 13);
      warn(q.x, q.z, 1.6, 0.5, { col: [0.35, 1.7, 2.1] });
    }
    if (t > 0.85) {
      q.hide = 0;
      q.yaw = atan2(-(P.x - q.x), -(P.z - q.z));
      q.gait.set = false;
      for (let i = 0; i < 5; i++) crackle(v3(q.x + range(-2, 2), 8, q.z + range(-2, 2)), v3(q.x + range(-1, 1), 0, q.z + range(-1, 1)), 1);
      snd.zap(1);
      go('sweep');
    }
  } else if (st === 'storm') {
    const up = (q.wh[0] > 0) + (q.wh[1] > 0), n = [0, 7, 10, 14][q.ph] * (up > 1 ? 1 : 0.6);
    w.cast = 1;
    w.crouch = -0.15;
    if (!q.did) {
      q.did = 1;
      for (let i = 0; i < n; i++) {
        const lead = i < 3;
        warn(clamp(P.x + (lead ? player.v.x * 0.35 * i : range(-11, 11)), -18, 18), clamp(P.z + (lead ? player.v.z * 0.35 * i : range(-11, 11)), -28, 16), 2.4, 1.05 + i * 0.13, { bolt: 1 });
      }
      snd.t({ f: 90, f2: 520, d: 1.1, g: 0.2, w: 'sawtooth' });
    }
    if (rand() < dt * 12) crackle(v3(q.x + range(-1, 1), 7.6, q.z), v3(q.x + range(-6, 6), 12.5, q.z + range(-6, 6)), 1);
    if (t > 1.2 + n * 0.13) go('stalk');
  } else if (st === 'scream') {
    // the horn opens: a lane of sound, and the one time its throat can be hit
    const T = 1.25;
    if (!q.did) { q.did = 1; q.h = warn(q.x, q.z, 30, T, { kind: 2, w: 2.3, yaw: face, follow: (h) => { h.x = q.x; h.z = q.z; if (h.t > 0.4) h.yaw = q.yaw; } }); snd.t({ f: 70, f2: 900, d: T, g: 0.22, w: 'sawtooth', fm: 31, fa: 60 }); if (rand() < 0.6) radio.say('c8', { voice: ghost(), urgent: 0, keep: 3 }); }
    w.open = 1;
    w.lean = t < T ? 0.14 : -0.2;
    w.crouch = 0.3;
    turn = t < T - 0.4 ? 6 : 0;
    if (t >= T && q.did === 1) {
      q.did = 2;
      snd.roar(1, 1);
      snd.boom(0.7);
      gfx.u.shock.value = 0.7;
      player.shake = 0.6;
      reach(q.h, 46, 15);
      for (let i = 0; i < 14; i++) { const r = i * 2 + 2; fx.p({ x: q.x - sin(q.h.yaw) * r, y: 1.6, z: q.z - cos(q.h.yaw) * r, vx: -sin(q.h.yaw) * 22, vz: -cos(q.h.yaw) * 22, size: 1.4, grow: 9, life: 0.4, cell: (rand() * 4) | 0, col: [0.5, 0.56, 0.6], a: 0.35, drag: 2 }); }
    }
    if (t > T + 1) go('stalk');
  } else if (st === 'call') {
    w.cast = 0.8;
    w.open = 0.8;
    if (!q.did) { q.did = 1; snd.wail(1, 0, 0.7); wave([0, 14, 18, 20][q.ph], { over: 2.6, at: () => [range(-4, 4), -34 - range(0, 5)] }); }
    if (t > 1.5) go('stalk');
  } else if (st === 'phase') {
    w.open = 1;
    w.cast = 1;
    if (!q.did) {
      q.did = 1;
      q.hide = 0;
      snd.roar(1, 1);
      gfx.u.shock.value = 1;
      player.shake = 0.8;
      goSlow(0.14);
      U.uFlash.value = 1;
      if (q.ph === 2) {
        // the shells come off and there is nobody in there
        q.crack = 1;
        radio.say('c9', { wait: 1.2 });
      } else if (ride) { q.did = 3; q.ax = q.x; q.az = q.z; }
      world.phase(q.ph);
    }
    if (q.ph === 2 && t > 0.5 && q.shells) {
      q.shells = 0;
      q.mask |= (1 << 5) | (1 << 6);
      const c = q.core;
      for (let k = 0; k < 16; k++) fx.gib(k % 2 ? 'abd' : 'scythe', c.x, c.y, c.z, range(-9, 9), range(1, 7), range(-9, 9), range(1.4, 2.6));
      fx.p({ x: c.x, y: c.y, z: c.z, size: 3, grow: 8, life: 0.3, cell: 8, col: [0.8, 3, 3.6], add: 1 });
      snd.boom(0.9);
    }
    if (q.did === 3) {
      // onto the walker, and through it
      const k = clamp((t - 0.7) / 0.7);
      w.crouch = t < 0.7 ? 1 : 0;
      q.x = q.ax + (P.x - q.ax) * k * 0.86;
      q.z = q.az + (P.z - q.az) * k * 0.86;
      q.y = 4 * 4.6 * k * (1 - k);
      acc = 0;
      if (k >= 1) { q.did = 4; q.y = 0; q.gait.set = false; snd.boom(1); player.shake = 1; radio.say('c10', { urgent: 1 }); wreckRide(q.x, q.z); }
    }
    if (t > 2.2) { q.y = 0; go(q.ph === 3 ? 'storm' : 'call'); }
  } else if (st === 'stag') {
    w.crouch = 0.9;
    w.lean = 0.12;
    w.open = 0.9;
    turn = 0;
    q.roll += ((q.wh[0] <= 0 ? 0.16 : -0.16) * (1 - smooth(2, 2.8, t)) - q.roll) * min(1, dt * 8);
    if (t > 2.8) { q.roll = 0; go('stalk'); }
  } else if (st === 'kneel') {
    w.kneel = smooth(0, 1.2, t);
    w.open = 0.05;
    turn = 0;
    q.y = 0;
    q.calm = 0;
    q.look = null;
  }
  if (turn) q.yaw += wrap(face - q.yaw) * min(1, dt * turn);
  q.vx += clamp(wx - q.vx, -acc * dt, acc * dt);
  q.vz += clamp(wz - q.vz, -acc * dt, acc * dt);
  if (acc) { q.x += q.vx * dt; q.z += q.vz * dt; }
  for (const c of world.circles) { const a = q.x - c[0], b = q.z - c[1], l = hypot(a, b) + 0.01, r = c[2] + 1.1; if (l < r && q.y < 0.1) { q.x = c[0] + (a / l) * r; q.z = c[1] + (b / l) * r; } }
  for (const k in w) q[k] += (w[k] - q[k]) * (1 - exp(-dt * rate));
}
