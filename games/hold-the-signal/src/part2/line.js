/** A line from his pack into someone who is still on their feet: they go on fighting, and he keeps them going from behind.
 *  It lies on the ground between the two, runs with their pulse, and comes out when it is pulled. */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, Vector3 } from 'three';
import { stdMat } from '../render.js';
import { attract, panOf, player, radio, scene, snd, squad, tipDone, world } from '../game.js';
import { cine } from '../cine.js';
import { H, pulse } from './people.js';

const { cos, exp, hypot, max, min, random: rand, sin } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const N = 26, RIM = 6, R = 0.0125, FAR = 9.6, FULL = 190;
/** e: whom it holds; off: seconds since it came out; beats: where each push of the fluid has got to, 0 at the pack, 1 at them */
export const tie = { e: null, off: 9, t: 0, beats: [], P: Array.from({ length: N }, () => new Vector3()), Q: Array.from({ length: N }, () => new Vector3()), a: new Vector3(), b: new Vector3() };
let mesh;

const fit = (e) => e.hp > 0 && !e.w && !e.lost && !e.seat && !e.called && !(e.woke > 0) && !e.thrown;
/** the one it would go into: whoever stands nearest and needs it most */
export function vein(r = 3) {
  let best = null, s = 1e9;
  for (const e of squad) { if (!fit(e) || e === tie.e || e.hp > 165) continue; const d = hypot(e.x - player.p.x, e.z - player.p.z); if (d < r && d + e.hp * 0.02 < s) { s = d + e.hp * 0.02; best = e; } }
  return best;
}
const ends = () => {
  const y = player.yaw, s = sin(y), c = cos(y), e = tie.e;
  tie.a.set(player.p.x - c * 0.3 + s * 0.05, player.p.y + 0.98, player.p.z + s * 0.3 + c * 0.05);
  if (e) { const k = sin(e.yaw), q = cos(e.yaw); tie.b.set(e.x + k * 0.34 - q * 0.17, e.y + 1.22, e.z + q * 0.34 + k * 0.17); }
};
export function join(e) {
  if (tie.e) part(1);
  tie.e = e;
  tie.t = 0;
  tie.off = 0;
  tie.beats = [];
  e.line = 1;
  ends();
  for (let i = 0; i < N; i++) { const k = i / (N - 1); tie.P[i].lerpVectors(tie.a, tie.b, k); tie.P[i].y -= sin(k * 3.14) * 0.3; tie.Q[i].copy(tie.P[i]); }
  tipDone('#bo');
  snd.tape.play('ready', { g: 0.5, body: 1 });
  snd.n({ type: 'bandpass', f: 700, f2: 1500, q: 1.4, d: 0.11, g: 0.16, body: 1 });
  if (!attract && !H.lined) { H.lined = 1; radio.say('l1', { urgent: 1, keep: 4 }); }
}
export function part(quiet) {
  const e = tie.e;
  if (!e) return;
  e.line = 0;
  tie.e = null;
  tie.off = 0;
  if (!quiet) { snd.n({ type: 'bandpass', f: 1500, f2: 500, q: 1.2, d: 0.12, g: 0.24, body: 1 }); snd.click(520); }
}
export function stepLine(dt) {
  tie.off += dt;
  const e = tie.e;
  if (e) {
    const d = hypot(e.x - player.p.x, e.z - player.p.z);
    if (!fit(e) || d > FAR || player.dead || H.carry) part();
    else {
      tie.t += dt;
      const was = e.hp;
      e.hp = min(FULL, e.hp + dt * 17);
      e.stim = max(e.stim || 0, 0.15);
      if (e.hp > was) H.tank = max(0, H.tank - dt * 0.034);
      if (H.tank <= 0.01) part();
      // one push of the fluid for each beat of the heart it goes to
      const b = pulse(e) / 60, k = (tie.hb || 0) + dt * b;
      if (Math.floor(k) !== Math.floor(tie.hb || 0)) { tie.beats.push(0); const p = panOf(e.x, e.z); snd.tape.play('flow', { g: 0.26 * clamp(1.1 - d / 16), p: p.p, rate: 0.94 + rand() * 0.1, body: 1, gap: 0.2 }); }
      tie.hb = k;
    }
  }
  if (!tie.e && tie.off > 1.1) return;
  tie.beats = tie.beats.map((k) => k + dt * 1.9).filter((k) => k < 1.15);
  ends();
  const { P, Q, a, b } = tie, held = !!tie.e, D = a.distanceTo(b), seg = (held ? clamp(D * 1.3 + 0.5, 2.8, 10.3) : 6) / (N - 1), f = min(dt, 0.033), g = 9.8 * f * f;
  if (!f) return;
  for (let i = 0; i < N; i++) {
    const p = P[i], q = Q[i], x = p.x, y = p.y, z = p.z, k = exp(-f * 2.4);
    p.x += (x - q.x) * k;
    p.y += (y - q.y) * k - g;
    p.z += (z - q.z) * k;
    q.set(x, y, z);
  }
  for (let n = 0; n < 7; n++) {
    P[0].copy(a);
    if (held) P[N - 1].copy(b);
    for (let i = 1; i < N; i++) {
      const p = P[i - 1], q = P[i], x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, l = Math.sqrt(x * x + y * y + z * z) + 1e-6, m = ((l - seg) / l) * 0.5;
      const u = i === 1 ? 0 : 1, w = i === N - 1 && held ? 0 : 1, t = u + w || 1, ku = (m * 2 * u) / t, kw = (m * 2 * w) / t;
      p.x += x * ku; p.y += y * ku; p.z += z * ku;
      q.x -= x * kw; q.y -= y * kw; q.z -= z * kw;
    }
    // it bends, and does not fold
    for (let i = 2; i < N; i++) {
      const p = P[i - 2], q = P[i], x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, l = Math.sqrt(x * x + y * y + z * z) + 1e-6, far = seg * 1.86;
      if (l > far) continue;
      const m = ((far - l) / l) * 0.3;
      if (i > 2) { p.x -= x * m; p.y -= y * m; p.z -= z * m; }
      if (i < N - 1 || !held) { q.x += x * m; q.y += y * m; q.z += z * m; }
    }
  }
  for (let i = 1; i < N; i++) {
    const p = P[i], h = world.ground(p.x, p.z) + 0.02;
    // on the ground it drags
    if (p.y < h) { p.y = h; Q[i].x += (p.x - Q[i].x) * 0.6; Q[i].z += (p.z - Q[i].z) * 0.6; }
  }
}
export function clearLine() { if (tie.e) tie.e.line = 0; tie.e = null; tie.off = 9; if (mesh) mesh.visible = false; }
export function bootLine() {
  const g = new BufferGeometry(), n = N * RIM, idx = [];
  for (const [k, s] of [['position', 3], ['normal', 3], ['aP', 1]]) { const a = new BufferAttribute(new Float32Array(n * s), s); a.setUsage(DynamicDrawUsage); g.setAttribute(k, a); }
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < RIM; j++) { const a = i * RIM + j, b = i * RIM + ((j + 1) % RIM); idx.push(a, a + RIM, b, b, a + RIM, b + RIM); }
  g.setIndex(idx);
  mesh = new Mesh(g, stdMat({ color: 0xa9c4b8, roughness: 0.18, metalness: 0 }, { key: 'line', vPars: 'attribute float aP; varying float vQ;', vEnd: ' vQ=aP;', fPars: 'varying float vQ;', emissive: 'totalEmissiveRadiance+=vec3(.26,1.25,.82)*(.05+vQ*1.5);' }));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.visible = false;
  scene.add(mesh);
}
const S = Array.from({ length: N }, () => new Vector3()), T = new Vector3(), U1 = new Vector3(), V1 = new Vector3(), UP = new Vector3(0.05, 1, 0.03).normalize();
export function drawLine() {
  if (!mesh) return;
  mesh.visible = !cine.on && (!!tie.e || tie.off < 1.1);
  if (!mesh.visible) return;
  S.forEach((v, i) => (i && i < N - 1 ? v.copy(tie.P[i]).multiplyScalar(2).add(tie.P[i - 1]).add(tie.P[i + 1]).multiplyScalar(0.25) : v.copy(tie.P[i])));
  const P = S, p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal, a = mesh.geometry.attributes.aP, slim = tie.e ? 1 : clamp((1.1 - tie.off) * 3);
  for (let i = 0; i < N; i++) {
    T.subVectors(P[min(N - 1, i + 1)], P[max(0, i - 1)]).normalize();
    U1.crossVectors(T, UP).normalize();
    V1.crossVectors(U1, T);
    let q = 0;
    for (const k of tie.beats) { const d = (i / (N - 1) - k) / 0.055; q += exp(-d * d); }
    const r = R * slim * (1 + min(1, q) * 0.45);
    for (let j = 0; j < RIM; j++) {
      const w = (j / RIM) * 6.2832, c = cos(w), s = sin(w), o = i * RIM + j, x = U1.x * c + V1.x * s, y = U1.y * c + V1.y * s, z = U1.z * c + V1.z * s;
      p.setXYZ(o, P[i].x + x * r, P[i].y + y * r, P[i].z + z * r);
      n.setXYZ(o, x, y, z);
      a.setX(o, min(1.4, q));
    }
  }
  p.needsUpdate = n.needsUpdate = a.needsUpdate = true;
}
