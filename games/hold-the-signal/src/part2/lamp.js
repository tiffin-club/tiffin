/** The camera every medic carries: a picture of each wound before it is touched. Doha's lamp is turned up until it blinds.
 *  One press: the arm comes up, the light goes, the arm goes down, and what the light saw is kept: on the eye for a second,
 *  and on paper. */
import { Group, Mesh, MeshBasicMaterial, PointLight, SphereGeometry, CircleGeometry, Vector3 } from 'three';
import { loadBin } from '../crowd.js';
import { boneGeo, loadCNO, ormMat } from '../world.js';
import { U } from '../render.js';
import { cine } from '../cine.js';
import { later } from '../gear.js';
import { attract, cam, crowds, foes, foesNear, fx, gfx, goSlow, gunScene, hurtFoe, kinds, panOf, player, qsel, radio, scene, setClip, snd, squad, tipDone, world } from '../game.js';
import { H, folk } from './people.js';
import { W } from './watch.js';

const { abs, atan, atan2, cos, exp, hypot, max, min, PI, random: rand, sin, tan } = Math;
const range = (a, b) => a + (b - a) * rand(), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)), wrap = (a) => ((((a + PI) % (PI * 2)) + PI * 2) % (PI * 2)) - PI;
const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), A = v3(), D = v3();
export const WAIT = 9, REACH = 17;
const UP = 0.09, DOWN = 0.36, AWAY = 0.68, WHITE = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0.2 : 0.6;
/** t: since the press, or -1. lit: the light, 1 as it goes. eye: since the light, for what is left on the retina */
export const L = { t: -1, wait: 0, lit: 0, eye: 9, snap: 0, keep: 0, at: v3(), prints: [], said: 0 };

/* ---- what it does to them ---- */
const LONG = { skitter: 5.2, spitter: 5.6, sac: 4.4, flyer: 4, brute: 4.6, lurk: 0 };
/** seen full in the face it lasts; out of the corner of an eye it is a start and no more */
function dazzle(e, d, ex, ez) {
  if (e.type === 'lurk') { if (e.st !== 'bur') { e.up = 0; e.cd = 3; } return 0; }
  const face = (-sin(e.yaw) * -ex - cos(e.yaw) * -ez), k = face > 0.1 ? 1 : 0.28;
  e.blind = max(e.blind || 0, LONG[e.type] * k * range(0.86, 1.12) * (1 - 0.35 * smooth(9, REACH, d)));
  e.fl = 1;
  e.tk = 0;
  e.wh = e.yaw + range(-1, 1);
  e.wt = 0;
  e.wv = 0;
  e.raid = 0;
  if (e.type === 'brute' && e.ch > 0) {
    // it goes on as it was going, and not to where they are
    const a = (rand() < 0.5 ? -1 : 1) * range(0.55, 0.95), x = e.gx, z = e.gz;
    e.gx = x * cos(a) - z * sin(a);
    e.gz = x * sin(a) + z * cos(a);
    e.wild = 1;
  } else if (e.st === 'roll') { e.wh = e.yaw + (rand() < 0.5 ? -1 : 1) * range(0.6, 1.2); }
  else if (e.type === 'flyer') { e.dv = 0; e.vy = 1; setClip(e, 'dieA'); }
  else if (e.st !== 'leap' && e.st !== 'emerge' && !e.fuse) { e.ch = e.rr = 0; e.vol = 0; e.st = 'reel'; setClip(e, 'stagger', 0.001); }
  return k === 1 ? 1 : 0;
}
/** without its eyes: it holds its head, goes the wrong way, and strikes at whatever touches it. True while it is lost */
export function lost(e, dt) {
  if (!(e.blind > 0)) return false;
  e.blind -= dt;
  if (e.fuse || e.st === 'leap' || e.st === 'emerge') return false;
  if (e.type === 'brute' && e.ch > 0) return false;
  const T = e.T, clips = kinds[e.type].clips, c = clips[e.clip], g = world.ground(e.x, e.z);
  // the light still burns where its eyes are
  if (rand() < dt * 9) { const r = 0.62 * e.s * (e.type === 'brute' ? 2.6 : 1); fx.p({ x: e.x - sin(e.yaw) * r + range(-0.08, 0.08), y: e.y + (e.type === 'brute' ? 2 : e.type === 'flyer' ? 0.1 : 0.8) * e.s, z: e.z - cos(e.yaw) * r, vy: range(0.1, 0.5), size: range(0.03, 0.07), life: 0.28, cell: 15, col: [2.2, 3, 3.4], add: 1, a: 1 }); }
  if (e.type === 'flyer') {
    e.t += dt / c.dur;
    if (e.y > g + 0.2) { e.vy = (e.vy || 0) - 15 * dt; e.y = max(g + 0.2, e.y + e.vy * dt); e.vx *= exp(-dt * 0.8); e.vz *= exp(-dt * 0.8); if (e.y <= g + 0.2) { fx.dust(e.x, g, e.z, 1.4, world.dust); hurtFoe(e, 12, null, 0, 0, { pl: 1 }); if (e.dead) return true; setClip(e, 'attack'); } }
    else { e.vx *= exp(-dt * 5); e.vz *= exp(-dt * 5); e.yaw += sin(e.t * 9 + e.sd * 9) * dt * 3; }
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    if (e.blind <= 0) { e.cd = range(1, 2); setClip(e, 'run'); }
    return true;
  }
  e.t += (dt / c.dur) * (c.speed ? clamp(hypot(e.vx, e.vz) / c.speed, 0.35, 1.7) : 1);
  let v = 0;
  if (e.st === 'roll') {
    v = 10;
    e.roll -= dt;
    foesNear(e.x, e.z, 2, (f) => { if (f !== e && !f.dead && !e.fuse) { e.fuse = 0.15; setClip(e, 'swell', 0.001, 0.05); } });
    if (e.roll < 0) { e.st = 'open'; setClip(e, 'open', 0.001); }
  } else if (e.st === 'reel') { if (e.t >= 1) { e.st = 'blind'; setClip(e, clips.blind ? 'blind' : 'idle'); } }
  else if (e.st === 'lash') {
    if (!e.hitd && e.t >= (c.hit || 0.4)) {
      e.hitd = 1;
      const r = e.type === 'brute' ? 3 : 1.3, x = e.x - sin(e.yaw) * r, z = e.z - cos(e.yaw) * r;
      foesNear(x, z, r * 0.95, (f) => { if (f !== e && !f.dead && !f.ice) { hurtFoe(f, e.type === 'brute' ? 90 : 15, null, -sin(e.yaw), -cos(e.yaw), { pl: 1 }); fx.blood(f.x, f.y + 0.8, f.z, -sin(e.yaw), 0.4, -cos(e.yaw), 0.7, f.type === 'spitter' ? [0.24, 0.13, 0.03] : undefined); } });
      if (e.type === 'brute') { fx.dust(x, g, z, 3, world.dust); player.shake = max(player.shake, 0.25 * panOf(x, z).k); snd.boom(0.25 * panOf(x, z).k, panOf(x, z).p); }
    }
    if (e.t >= 1) { e.st = 'blind'; setClip(e, clips.blind ? 'blind' : 'idle'); }
  } else {
    if (e.st !== 'blind') { e.st = 'blind'; setClip(e, clips.blind ? 'blind' : 'idle'); }
    if ((e.wt -= dt) < 0) {
      e.wt = range(0.4, 1);
      e.wh += range(-1.7, 1.7);
      e.wv = rand() < 0.4 ? 0 : range(1.1, 2.9) * (e.type === 'brute' ? 0.7 : 1);
      if (clips.attack && e.type !== 'spitter' && e.type !== 'sac') {
        let near = null;
        foesNear(e.x, e.z, e.type === 'brute' ? 4.4 : 2, (f) => { if (f !== e && !f.dead && f.st !== 'bur') near = f; });
        if (near && rand() < 0.7) { e.wh = atan2(e.x - near.x, e.z - near.z); e.yaw = e.wh + wrap(e.yaw - e.wh) * 0.4; e.wv = 0; e.st = 'lash'; e.hitd = 0; setClip(e, 'attack', 0.001); }
      }
    }
    v = e.wv;
  }
  e.yaw += wrap(e.wh - e.yaw) * min(1, dt * 4.5);
  e.vx += (-sin(e.yaw) * v - e.vx) * min(1, dt * 5);
  e.vz += (-cos(e.yaw) * v - e.vz) * min(1, dt * 5);
  e.x += e.vx * dt;
  e.z += e.vz * dt;
  foesNear(e.x, e.z, T.r + 0.5, (f) => { if (f === e || f.dead) return; const a = e.x - f.x, b = e.z - f.z, d = hypot(a, b) + 0.01, r = (T.r + f.T.r) * 0.95; if (d < r) { e.x += (a / d) * (r - d) * min(1, dt * 6); e.z += (b / d) * (r - d) * min(1, dt * 6); } });
  for (const o of world.circles) { const a = e.x - o[0], b = e.z - o[1], d = hypot(a, b), r = o[2] + T.r * 0.7; if (d < r && d > 0.01) { e.x = o[0] + (a / d) * r; e.z = o[1] + (b / d) * r; } }
  if (world.half) { const m = world.cx(e.z), h = world.half(e.z) + 1; e.x = clamp(e.x, m - h, m + h); }
  e.lift = max(0, (e.lift || 0) - dt * 2.6);
  e.y = world.ground(e.x, e.z) + e.lift;
  if (e.blind <= 0) { e.blind = 0; e.wild = 0; if (e.st !== 'open') { e.st = 'go'; e.cd = range(0.5, 1.1); setClip(e, 'run'); } }
  return true;
}

/* ---- the press ---- */
export function flash() {
  if (L.t >= 0 || L.wait > 0) return void snd.click(260);
  L.t = 0;
  L.done = 0;
  tipDone('#bl');
  snd.tape.play('shut', { g: 0.8, body: 1 });
}
function fire() {
  L.done = 1;
  L.lit = 1;
  L.eye = 0;
  L.wait = WAIT;
  L.ready = 0;
  L.snap = L.keep = 1;
  const s = sin(player.yaw), c = cos(player.yaw), p = player.p;
  let n = 0;
  const seen = (e, far, least) => { const x = e.x - p.x, z = e.z - p.z, d = hypot(x, z) + 0.01; return d < far && (-x * s - z * c) / d > (d < 2 ? 0.2 : least) ? [d, x / d, z / d] : null; };
  for (const e of foes) if (!e.dead && !e.ice && !(e.wait > 0) && e.st !== 'bur') { const q = seen(e, REACH, 0.74); if (q) { n += dazzle(e, ...q); } }
  L.hit = n;
  L.shots = (L.shots || 0) + 1;
  // was the one who is not there in front of him?
  L.hollow = folk.some((e) => e.hollow && !e.hidden && seen(e, 12, 0.86));
  for (const e of squad.concat(folk)) if (e.called && !e.lost) { const q = seen(e, 7.5, 0.8); if (q) { wake(e); } }
  U.uFlash.value = max(U.uFlash.value, 0.3);
  player.shake = max(player.shake, 0.14);
  goSlow(n > 2 ? 0.1 : 0.06);
  snd.tape.play('flash', { g: 1, body: 1 }) || snd.n({ type: 'highpass', f: 900, f2: 300, d: 0.35, g: 0.5, body: 1 });
  snd.n({ f: 130, f2: 50, d: 0.12, g: 0.4, body: 1 });
  if (n) snd.screech(0.5, range(-0.4, 0.4));
  if (attract) return;
  if (!L.said) { L.said = 1; radio.say('f1', { urgent: 1, keep: 2 }); }
  if (n > 3 && (L.many = (L.many || 0) + 1) % 3 === 1) radio.say('f2', { wait: 0.7, keep: 3 });
  else if (L.said === 1) { const b = squad.find((e) => e.id === 'ban' && e.hp > 0 && seen(e, 7, 0.75)); if (b) { L.said = 2; radio.say('f3', { wait: 1.6, keep: 4 }); } }
}
/** the light in the face of someone who is being called: they come back to themselves */
function wake(e) {
  const f = e.called;
  e.called = null;
  e.woke = 1.7;
  e.bpm = 128;
  if (f.woke) f.woke(e);
}
export function stepLamp(dt) {
  L.lit = L.lit > 0.004 ? L.lit * exp(-dt * 15) : 0;
  L.eye += dt;
  if (L.t >= 0) {
    L.t += dt;
    if (!L.done && L.t >= UP) fire();
    if (L.t > AWAY) L.t = -1;
  }
  if (L.wait > 0 && (L.wait -= dt) <= 0) { L.wait = 0; snd.tape.play('ready', { g: 0.45, body: 1 }); }
  const u = gfx.u.after.value, t = L.eye, own = W.k > 0.35 ? 0 : 1;
  if (t > 3.2) return void u.set(0, 0, 0);
  // the lit thing itself for a moment, then white, then what was bright goes on burning, then the same shapes darker than what is behind them
  u.set(own * exp(-t * 5), own * smooth(0.12, 0.4, t) * exp(-max(0, t - 0.4) * 1.7), (own ? WHITE : WHITE * 0.45) * (0.15 + 0.85 * smooth(0.015, 0.06, t)) * exp(-max(0, t - 0.06) * 9));
}
export function clearLamp() { L.t = -1; L.wait = L.lit = 0; L.eye = 9; L.snap = L.keep = 0; if (gfx.u.after) gfx.u.after.value.set(0, 0, 0); }

/* ---- the light and the thing itself ---- */
let hold, thing, bulb, ready, near, body;
export async function bootLamp(skin) {
  const u = await loadBin('recorder'), o = await loadCNO('recorder'), hard = ormMat(o, { metal: 0.6, glow: 3 }), soft = ormMat(o, { metal: 0.08, glow: 2 });
  const lens = () => { const m = new Mesh(new CircleGeometry(0.05, 28).rotateY(PI), new MeshBasicMaterial({ color: 0xffffff, transparent: true })); m.position.set(0, 0.212, -0.043); return m; };
  hold = new Group();
  hold.add(new Mesh(boneGeo(u, 0, [0]), hard), new Mesh(boneGeo(u, 0, [1]), soft), (bulb = lens()));
  ready = new Mesh(new SphereGeometry(0.0042, 12, 8), new MeshBasicMaterial({ color: 0x9fffd8 }));
  ready.position.set(0.012, 0.098, 0.028);
  near = new PointLight(0xe8f4ff, 0, 2, 1.6);
  near.position.set(0.02, 0.25, -0.1);
  hold.add(ready, near);
  hold.visible = false;
  gunScene.add(hold);
  // the same, held by the man seen from outside
  thing = new Group();
  thing.add(new Mesh(boneGeo(u, 0, [0]), hard), (body = lens()));
  thing.visible = false;
  scene.add(thing);
}
const HOT = [16, 18, 19];
/** `k` 0 down at his side, 1 before the eye */
export function poseLamp(dt) {
  if (!hold) return 0;
  const t = L.t, k = t < 0 ? 0 : t < DOWN ? smooth(0, UP, t) : 1 - smooth(DOWN, AWAY, t), tall = cam.aspect < 1, kick = L.lit;
  hold.visible = k > 0.01 && !cine.on;
  hold.position.set((tall ? -0.088 : -0.2) - (1 - k) * 0.16, -0.25 - (1 - k) * 0.36 + kick * 0.006 + sin(player.bob * PI) * 0.006, -0.62 + (1 - k) * 0.12 + kick * 0.03);
  hold.rotation.set(-0.7 * (1 - k) + kick * 0.09, 0.05 + 0.5 * (1 - k), 0.12 + 0.35 * (1 - k));
  bulb.material.color.setRGB(...HOT.map((v) => v * min(1, L.lit * 1.4)));
  bulb.visible = L.lit > 0.02;
  near.intensity = 3.4 * L.lit;
  ready.material.color.setRGB(...(L.done || L.t < 0 ? [0.03, 0.05, 0.045] : [1.2, 4, 2.8]));
  return k;
}
/** in the frame: the light lies a little behind him, so that it reaches into the depth and not only what is under his nose */
export function drawLamp() {
  if (!thing) return;
  const s = sin(player.yaw), c = cos(player.yaw), out = W.k > 0.35 && L.t >= 0;
  thing.visible = out && !cine.on && !H.shoot;
  if (out) {
    const k = L.t < DOWN ? smooth(0, UP, L.t) : 1 - smooth(DOWN, AWAY, L.t);
    thing.position.set(player.p.x - s * 0.5 * k - c * 0.24, player.p.y + 0.95 + 0.56 * k, player.p.z - c * 0.5 * k + s * 0.24);
    thing.rotation.set(-0.8 * (1 - k), player.yaw, 0, 'YXZ');
    body.material.color.setRGB(...HOT.map((v) => v * min(1, L.lit * 1.4)));
    body.visible = L.lit > 0.02;
  }
  if (L.lit <= 0.01) return;
  U.uFillC.value.setRGB(0.88, 0.96, 1);
  U.uFill.value.set(player.p.x + s * 2.2 - c * 0.3, player.p.y + 2.1, player.p.z + c * 2.2 + s * 0.3, (H.shoot ? -90 : 74) * L.lit);
}

/* ---- on paper ---- */
/** taken from where he stands, whoever is looking on and from wherever; `draw` puts one frame on the canvas */
export function photo(draw) {
  if (!L.snap) return;
  L.snap = 0;
  if (attract || cine.on || L.eye > 0.15) return;
  const g = gunScene.visible, f = cam.fov, u = gfx.u, was = [u.sat.value, u.contrast.value, u.vig.value, u.bloom.value, u.after.value.clone()], b = gfx.r.domElement;
  const half = tan((18 * PI) / 180);
  cam.fov = (2 * atan(cam.aspect < 1 ? half / cam.aspect : half * 0.75) * 180) / PI;
  cam.updateProjectionMatrix();
  // what is on his visor is not on the paper
  const own = ['dmgV', 'hurtA', 'mist', 'pulse', 'tired', 'shake'].map((n) => [n, player[n]]);
  for (const [n] of own) player[n] = 0;
  gunScene.visible = false;
  H.shoot = 1;
  u.after.value.set(0, 0, 0);
  u.sat.value *= 0.62;
  u.contrast.value = 1.2;
  u.vig.value = 0.95;
  u.bloom.value *= 0.3;
  draw();
  const w = b.width, h = b.height, sw = min(w, (h * 4) / 3), sh = (sw * 3) / 4, el = qsel('#shot'), c = el.firstElementChild;
  c.getContext('2d').drawImage(b, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  H.shoot = 0;
  for (const [n, v] of own) player[n] = v;
  [u.sat.value, u.contrast.value, u.vig.value, u.bloom.value] = was;
  u.after.value.copy(was[4]);
  cam.fov = f;
  cam.updateProjectionMatrix();
  gunScene.visible = g;
  const p = document.createElement('canvas');
  p.width = 160;
  p.height = 120;
  p.getContext('2d').drawImage(c, 0, 0, 160, 120);
  L.prints.push(p);
  // the roll is short: what is kept is the first of it and the last
  if (L.prints.length > 6) L.prints.splice(1 + ((rand() * 4) | 0), 1);
  el.className = '';
  void el.offsetWidth;
  el.className = 'on';
  later(0.5, () => snd.tape.play('wind', { g: 0.4, body: 1 }));
  if (L.shown) L.shown();
}
/** the frame he saw, kept for the eye */
export function burn() {
  if (!L.keep) return;
  L.keep = 0;
  gfx.keep();
}
