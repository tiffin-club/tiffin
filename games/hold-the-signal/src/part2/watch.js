/** Someone looks on. Doha plays by himself, the picture is taken from outside or through his eyes, and whoever watches
 *  can say whom he should go to, or take his hands. Nothing here touches the play: it only moves the camera of a frame. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { cine } from '../cine.js';
import { KIT, cam, crowds, foes, gunScene, input, maskOf, player, world } from '../game.js';
import { H, chest } from './people.js';
import { L } from './lamp.js';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin } = Math;
const wrap = (a) => ((((a + PI) % (PI * 2)) + PI * 2) % (PI * 2)) - PI, ease = (x) => ((x = min(1, max(0, x))), x * x * (3 - 2 * x));
const v3 = () => new Vector3();
/** `k` is how far out of his head the picture is: 0 is his own eyes, 1 is outside */
export const W = { on: false, k: 0, kind: 'head', t: 0, asked: 0, yaw: 0, head: { p: v3(), yaw: 0 }, p: v3(), at: v3(), to: v3(), look: v3(), base: v3(), off: v3(), aim: v3(), eye: new Matrix4(), body: { clip: 'idle', t: 0, bl: 0, row: 0, rB: 0 } };

/** how far a camera can stand back from here along a line, before a wall or a post */
function room(x, z, dx, dz, far) {
  const q = { x, y: 0, z };
  let d = 0;
  while (d < far) {
    const n = min(far, d + 0.3), nx = x + dx * n, nz = z + dz * n;
    q.x = nx; q.z = nz;
    world.clamp(q);
    if (hypot(q.x - nx, q.z - nz) > 0.04 || world.circles.some((c) => c[2] >= 0.55 && c[2] < 1 && hypot(nx - c[0], nz - c[1]) < c[2] + 0.12)) break;
    d = n;
  }
  return d;
}
const busyNear = () => { let n = 0; for (const e of foes) if (!e.dead && !e.ice && !(e.wait > 0) && e.st !== 'bur' && hypot(e.x - player.p.x, e.z - player.p.z) < 8) n++; return n; };

/** where each kind of picture is taken from; false when there is no room for it here */
const SHOT = {
  // behind the shoulder
  back(o) {
    const y = W.yaw, tall = cam.aspect < 1, n = busyNear(), far = (tall ? 2.9 : 3.2) + min(1.1, n * 0.16), side = tall ? 0.5 : 0.95;
    const bx = sin(y) * far + cos(y) * side, bz = cos(y) * far - sin(y) * side, L = hypot(bx, bz), d = room(player.p.x, player.p.z, bx / L, bz / L, L);
    if (d < 1.5) return false;
    o.p.set(player.p.x + (bx / L) * d, player.p.y + 1.72 + 0.1 * d, player.p.z + (bz / L) * d);
    o.at.set(player.p.x - sin(y) * 2.6, player.p.y + (tall ? 1.12 : 1.25), player.p.z - cos(y) * 2.6);
    return true;
  },
  // from ahead and to one side as he hauls someone: both of them, and what follows them behind
  haul(o) {
    const e = H.carry;
    if (!e) return false;
    const c = chest(e, 0.3), q = cam.aspect < 1 ? 0.72 : 0.6, mx = player.p.x * q + c[0] * (1 - q), mz = player.p.z * q + c[2] * (1 - q), y = atan2(player.p.x - c[0], player.p.z - c[2]), far = cam.aspect < 1 ? 4.2 : 3.1;
    let best = 0, ba = 0;
    for (const k of W.side ? [W.side] : [0.85, -0.85, 1.3, -1.3, 2, -2]) { const d = room(mx, mz, sin(y + k), cos(y + k), far); if (d > best + 0.25) { best = d; ba = y + k; W.pick = k; } }
    W.side = best < 1.9 ? 0 : W.pick;
    if (best < 1.9) return false;
    o.p.set(mx + sin(ba) * best, player.p.y + 1.05, mz + cos(ba) * best);
    o.at.set(mx, player.p.y + 0.82, mz);
    return true;
  },
  // low, across the one on the ground, going slowly round
  low(o) {
    const e = H.mode && H.mode.e;
    if (!e || !e.w) return false;
    const c = chest(e, 0.3), base = atan2(player.p.x - c[0], player.p.z - c[2]);
    let best = 0, ba = base + 2.2;
    for (const k of W.side ? [W.side] : [2.2, -2.2, 1.5, -1.5]) { const a = base + k, d = room(c[0], c[2], sin(a), cos(a), 2.3); if (d > best + 0.2) { best = d; ba = a; W.pick = k; } }
    W.side = W.pick;
    if (best < 1.2) return false;
    const a = ba + sin(W.t * 0.16) * 0.35;
    o.p.set(c[0] + sin(a) * best, c[1] + 0.62, c[2] + cos(a) * best);
    o.at.set((c[0] + player.p.x) / 2, c[1] + 0.34, (c[2] + player.p.z) / 2);
    return true;
  },
  head: () => true,
};
/** the picture that suits what he is doing */
function wanted() {
  if (H.mode) return 'low';
  if (H.ear > 0.3 || input.ads) return 'head';
  if (H.carry) return 'haul';
  if (H.spray > 0 && H.hit && (H.hit.k === 'who' || H.hit.k === 'spot' || H.hit.k === 'ask')) return 'head';
  return 'back';
}
function cut(kind) {
  if (kind !== W.kind) { W.kind = kind; W.fresh = 1; W.side = 0; }
  W.t = 0;
}
/** the watcher asked for the other picture: theirs holds for a while */
export function turn() { W.asked = 12; cut(W.kind === 'head' ? (H.mode ? 'low' : 'back') : 'head'); }
export function watch(on) {
  W.on = on;
  W.asked = 0;
  W.yaw = player.yaw;
  if (on) { W.kind = wanted(); W.fresh = 1; W.t = 0; }
}
const o = { p: v3(), at: v3() }, was = { p: v3(), q: new Quaternion(), fov: 0 };
/** put the camera where the watcher stands, for one frame; gives back what returns it */
export function stand(dt) {
  W.eye.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  if (cine.on || player.dead) { if (cine.on) W.k = W.on ? 1 : 0; W.fresh = 1; return null; }
  W.t += dt;
  W.asked = max(0, W.asked - dt);
  W.yaw += wrap(player.yaw - W.yaw) * (1 - exp(-dt * 2.6));
  if (W.on && !W.asked) {
    const w = wanted();
    // a picture stays long enough to be read; one that suits everything does not stay for ever
    if (w !== W.kind && (W.t > (W.kind === 'head' ? 2.6 : 3.8) || (w === 'low' && W.t > 0.6))) cut(w);
    else if (W.kind === 'back' && W.t > 15 && !busyNear()) { cut('head'); W.asked = 4; }
  }
  W.k = W.on && W.kind !== 'head' ? 1 : W.on ? 0 : max(0, W.k - dt / 0.42);
  if (W.k <= 0) return null;
  W.head.p.copy(cam.position);
  W.head.yaw = player.yaw;
  if (W.on || W.k > 0.98) {
    if (!SHOT[W.kind](o)) { cut('head'); W.asked = 2.4; W.k = 0; return null; }
    const f = W.fresh ? 1 : 1 - exp(-dt * (W.kind === 'back' ? 7 : 3.4));
    W.fresh = 0;
    // it goes along with him, and only what is left of the move is eased: else he walks out of the picture
    W.base.lerp(player.p, f === 1 ? 1 : 1 - exp(-dt * 14));
    W.off.lerp(o.p.sub(player.p), f);
    W.aim.lerp(o.at.sub(player.p), f);
    W.to.copy(W.base).add(W.off);
    W.look.copy(W.base).add(W.aim);
  }
  was.p.copy(cam.position); was.q.copy(cam.quaternion); was.fov = cam.fov;
  const k = ease(W.k), g = gunScene.visible, h = max(world.ground(W.to.x, W.to.z) + 0.3, W.to.y);
  W.p.set(W.to.x, h, W.to.z);
  cam.position.copy(W.p);
  cam.lookAt(W.look);
  if (k < 1) { cam.position.lerpVectors(was.p, W.p, k); cam.quaternion.slerp(was.q, 1 - k); }
  cam.fov = was.fov + ((cam.aspect < 1 ? 70 : 52) - was.fov) * k;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  gunScene.visible = false;
  W.eye.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  step(dt);
  return () => {
    cam.position.copy(was.p); cam.quaternion.copy(was.q); cam.fov = was.fov;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    gunScene.visible = g;
  };
}
/** what his body is doing */
function step(dt) {
  const b = W.body, v = hypot(player.v.x, player.v.z), fwd = -(player.v.x * sin(player.yaw) + player.v.z * cos(player.yaw));
  const clip = L.t >= 0 && !H.mode ? 'flash' : H.mode ? 'kneel' : H.carry ? 'haul' : v > 5.2 && H.spray <= 0 ? 'run' : v > 0.7 ? 'runfire' : H.spray > 0 ? 'aim' : 'idle', c = crowds.soldier.clips[clip];
  if (clip !== b.clip) { b.rB = b.row; b.bl = 1; b.clip = clip; if (!c.loop) b.t = 0; }
  b.bl = max(0, b.bl - dt / 0.2);
  if (H.mode && H.mode.k === 'cpr') b.t = 0.5 * min(1, H.mode.down || 0);
  else if (clip === 'flash') b.t = min(0.999, L.t / 0.6);
  else if (H.mode) b.t = 0.5 + 0.5 * (H.mode.e.w ? H.mode.e.w.pull : 1);
  else b.t = (b.t + (dt / c.dur) * (c.speed ? min(1.6, max(0.35, v / c.speed)) * (fwd < -0.5 ? -1 : 1) : 1) + 1) % 1;
  b.row = crowds.soldier.row(b.clip, b.t);
}
/** Doha himself, when the picture is not through his eyes */
export function drawSelf() {
  if (W.k < 0.35 || H.shoot || cine.on || player.dead) return;
  const b = W.body, s = crowds.soldier, y = player.yaw;
  s.add(player.p.x, player.p.y, player.p.z, y, 0, 0, 1, b.row, b.rB, b.bl, 0, maskOf(KIT.medic), -1, 0, 0.4);
}
/** where his free hand is, for the strap */
export const hand = (v) => v.set(player.p.x + sin(player.yaw) * 0.34 - cos(player.yaw) * 0.18, player.p.y + 0.86, player.p.z + cos(player.yaw) * 0.34 + sin(player.yaw) * 0.18);
