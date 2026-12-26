import { AdditiveBlending, CylinderGeometry, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Sphere, Vector3 } from 'three';
import { soldierClips } from '../anim.js';
import { loadBin } from '../crowd.js';
import { boneGeo, loadCNO, ormMat } from '../world.js';
import { cine } from '../cine.js';
import { later } from '../gear.js';
import { U } from '../render.js';
import { attract, beat, beatT, cam, chapter, crowds, foes, foesNear, fx, gfx, gun, gunCam, gunHand, gunPoint, gunScene, hurtFoe, input, makeSquad, panOf, player, qsel, quality, radio, raycast, scene, setClip, simming, snd, spawn, squad, tip, tipDone, TOUCH, world } from '../game.js';
import { KIT } from '../game.js';
import { NAMES } from './lines.js';
import { pick, text } from './text.js';
import { FOLK, NAMED, alive, rank, RANK, setStory, story } from './story.js';
import { folk as folkPoses, more } from './poses.js';
import { beginFoam, bootFoam, burst, clearFoam, endFoam, flecks, foamGlow, lay, lump, lumpAt, stepFoam, walls } from './foam.js';
import { H, bleed, bleeding, chest, clearFolk, dress, drawFolk, folk, freeCot, nextName, now2, patients, pulse, putOn, saved, stepFolk, suffer, wound } from './people.js';
import { W, drawSelf, hand, stand, turn, watch } from './watch.js';
import { L as lamp, bootLamp, clearLamp, drawLamp, flash, lost, photo, burn, poseLamp, stepLamp, WAIT } from './lamp.js';
import { bootLine, clearLine, drawLine, join, stepLine, tie, vein } from './line.js';
import { called as gone, lure, walkOut } from './call.js';
import { deep, loadWard, prop, propGeo, quay, shelter } from './worlds.js';
import { auto as way, people, shipAt } from './chapters.js';
import { loadChapter } from '../game.js';

/** Doha, medic. No gun: a sprayer in one hand, whoever needs the other. */
const { abs, atan2, ceil, cos, exp, hypot, max, min, PI, random: rand, sin } = Math, T = PI * 2;
const range = (a, b) => a + (b - a) * rand(), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)), wrap = (a) => ((((a + PI) % T) + T) % T) - PI;
const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), O = v3(), D = v3(), A = v3(), B = v3();
const up = (k) => player.up[k];
// how much foam, in seconds of the jet, sets one of them hard
const SETS = { skitter: 0.75, spitter: 1.2, sac: 0.8, flyer: 0.6, lurk: 2.8, brute: 5.5 }, GIRTH = { skitter: 0.62, spitter: 0.8, sac: 0.6, flyer: 0.6, lurk: 1.2, brute: 1.9 };
const NOZZLE = [0, 0.04, -0.68], BEAT = 0.545, PRESSES = 14;

/* ---- the jet ---- */
/** what the jet would meet: someone bleeding first, then a hole to be shut, then one of them, then the ground */
function aimAt() {
  cam.getWorldDirection(D);
  O.copy(cam.position);
  let best = null, score = 1e9;
  const test = (x, y, z, r, far, k, o, bias) => {
    const a = x - O.x, b = y - O.y, c = z - O.z, t = a * D.x + b * D.y + c * D.z;
    if (t < 0.2 || t > far) return;
    const d = hypot(a - D.x * t, b - D.y * t, c - D.z * t);
    if (d > r + 0.05 * t || t - bias > score) return;
    score = t - bias;
    best = { k, o, t, x: x - D.x * r * 0.6, y, z: z - D.z * r * 0.6 };
  };
  for (const e of patients()) if (e.w.foam < 1 && e.w.k !== 'heart') test(...chest(e, 0.35), 0.6, 6.8, 'who', e, 2);
  if (H.asked) for (const e of H.asked) if (!e.w && !e.lost) test(e.x, e.y + (e.clip === 'hang' ? 1.25 : 0.75), e.z, 0.5, 6.5, 'ask', e, 1.6);
  for (const s of H.spots) if (s.v < s.need) test(s.x, s.y, s.z, s.r || 0.6, 8.5, 'spot', s, 1.5);
  for (const e of foes) if (!e.dead && !(e.wait > 0) && e.st !== 'bur' && !e.ice) test(e.x, e.y + (e.type === 'flyer' ? 0 : e.type === 'brute' || e.type === 'lurk' ? 1.6 : 0.7) * e.s, e.z, GIRTH[e.type], 7.6, 'foe', e, 0);
  if (best) return best;
  const t = D.y < -0.05 ? min(7.5, (O.y - world.ground(O.x, O.z) - 0.15) / -D.y) : 7.5, x = O.x + D.x * t, z = O.z + D.z * t;
  return { k: 'floor', t, x, y: world.ground(x, z) + 0.15, z };
}
function sprayOn(dt) {
  const one = H.carry ? 0.6 : 1, q = dt * one * (up('wide') ? 1.4 : 1) * (up('cold') ? 1.15 : 1), h = aimAt();
  H.tank = max(0, H.tank - (dt * one * 0.082) / (up('tank') ? 1.6 : 1));
  if (H.tank <= 0) { H.dry = 1; snd.click(300); if (!attract) radio.say('em', { keep: 2 }); }
  H.spray = 0.12;
  H.hit = h;
  if (h.k === 'who') dress(h.o, q);
  else if (h.k === 'ask') { const e = h.o; e.ask = (e.ask || 0) + q; if (e.ask > 0.9) { e.ask = -1.4; H.judge(e); } }
  else if (h.k === 'spot') { const s = h.o; s.v = min(s.need, s.v + q); if (s.v >= s.need) { snd.ui(1); if (s.done) s.done(); } }
  else if (h.k === 'foe') coat(h.o, q);
  else if (!H.noWall) lay(h.x, h.z, q * 1.15);
  if (h.k !== 'who') foesNear(h.x, h.z, up('wide') ? 1.9 : 1.2, (e) => { if (e !== h.o && !e.dead && !e.ice && !(e.wait > 0) && e.st !== 'bur') coat(e, q * 0.55); });
  // the jet itself
  gunPoint(A, NOZZLE);
  const v = 15, life = max(0.05, hypot(h.x - A.x, h.y - A.y, h.z - A.z) / v), n = 2.6 * quality.part;
  for (let i = 0; i < n; i++) {
    const s = range(0.86, 1.1), w = up('wide') ? 0.6 : 0.32;
    fx.p({ x: A.x, y: A.y, z: A.z, vx: ((h.x - A.x) / life) * s + range(-w, w) * 2, vy: ((h.y - A.y) / life) * s + 3 * life + range(-w, w) * 2, vz: ((h.z - A.z) / life) * s + range(-w, w) * 2, size: range(0.025, 0.06), grow: 1.5, life: life * range(0.9, 1.15), cell: (rand() * 4) | 0, col: [0.86, 1, 0.95], a: 0.78, g: 6 });
  }
  if (rand() < dt * 30) fx.p({ x: h.x + range(-0.3, 0.3), y: h.y + range(-0.1, 0.3), z: h.z + range(-0.3, 0.3), vx: range(-0.8, 0.8), vy: range(0.3, 1.6), vz: range(-0.8, 0.8), size: range(0.08, 0.2), grow: 0.8, life: 0.5, cell: (rand() * 4) | 0, col: [0.82, 0.98, 0.92], a: 0.55, g: 3, drag: 1 });
  if ((H.hiss = (H.hiss || 0) - dt) < 0) { H.hiss = 0.09; snd.n({ type: 'bandpass', f: 2500 + rand() * 500, f2: 1700, q: 0.5, d: 0.16, a: 0.03, g: 0.13 * one }); if (rand() < 0.4) snd.t({ f: 380 + rand() * 200, f2: 620, d: 0.06, g: 0.025 }); }
}
function coat(e, q) {
  e.goo = (e.goo || 0) + q / SETS[e.type];
  if (e.goo >= 1) freeze(e);
}
export function freeze(e, t = 6) {
  if (e.dead || e.ice) return;
  e.goo = 1;
  e.ice = (e.type === 'brute' ? 4 : t) * (up('cold') ? 1.5 : 1);
  e.tk = 0;
  e.ch = e.rr = 0;
  const p = panOf(e.x, e.z);
  snd.n({ type: 'highpass', f: 2600, f2: 4200, d: 0.12, g: 0.16 * p.k, p: p.p });
  snd.t({ f: 1500, f2: 2300, d: 0.05, g: 0.05 * p.k, p: p.p });
}
function shatter(e, x, z, n = 0) {
  if (e.dead || !e.ice) return;
  const big = e.type === 'brute' || e.type === 'lurk';
  flecks(e.x, e.y + 0.8, e.z, big ? 30 : 12, 5);
  const p = panOf(e.x, e.z);
  snd.n({ type: 'highpass', f: 1800, f2: 5200, d: 0.16, g: 0.34 * p.k, p: p.p });
  snd.t({ f: 2100, f2: 900, d: 0.09, g: 0.09 * p.k, w: 'triangle', p: p.p });
  hurtFoe(e, big ? 260 : 900, null, x, z, { pl: 1, gib: !big });
  if (!e.dead) { e.ice = 0; e.goo = 0.2; }
  // one goes, and those stuck to it go with it
  if (n < 5) foesNear(e.x, e.z, 2.7, (f) => { if (f !== e && f.ice && !f.dead) later(0.06 + rand() * 0.07, () => shatter(f, f.x - e.x > 0 ? 0.7 : -0.7, z, n + 1)); });
}
function shove(dt) {
  if ((H.shove -= dt) <= 0) return;
  const s = sin(player.yaw), c = cos(player.yaw);
  for (const e of foes)
    if (!e.dead && e.st !== 'bur' && !(e.wait > 0)) {
      const dx = e.x - player.p.x, dz = e.z - player.p.z, d = hypot(dx, dz), f = (-dx * s - dz * c) / (d + 0.01);
      if (d > 1.7 + (e.T.r || 0.5) || f < 0.15 || H.shoved.has(e)) continue;
      H.shoved.add(e);
      if (e.ice) { shatter(e, -s, -c); player.shake = max(player.shake, 0.3); }
      else if (e.type !== 'brute' && e.type !== 'lurk') { e.vx = -s * 10; e.vz = -c * 10; e.st = e.type === 'flyer' ? e.st : 'stag'; if (e.type !== 'flyer') setClip(e, 'stagger', 0.001); hurtFoe(e, 9, null, -s, -c, { pl: 1 }); snd.hit(0.7); }
    }
  for (const w of walls().slice()) if (hypot(w.x - player.p.x + s * 1.1, w.z - player.p.z + c * 1.1) < 1) burst(w);
}
/* ---- the hand ---- */
const reach = () => {
  let best = null, r = 2.5;
  for (const e of patients()) { if (e.w.cot && e.w.k !== 'heart') continue; const c = chest(e), d = hypot(c[0] - player.p.x, c[2] - player.p.z); if (d < r) (r = d), (best = e); }
  return best;
};
/** what the hand would do now */
function offer() {
  if (H.mode) return H.mode.k;
  if (H.carry) return 'drop';
  const e = reach();
  return e ? (e.w.k === 'quill' && e.w.pull < 1 ? 'quill' : e.w.k === 'heart' ? 'cpr' : e.pinned ? null : 'grab') : H.tank > 0.05 && vein() ? 'line' : null;
}
function use() {
  const o = offer();
  if (!o) return snd.click(260);
  tipDone('#bo');
  if (o === 'line') return join(vein());
  if (o === 'drop') { const e = H.carry; H.carry = null; snd.click(700); if (e.put) e.put(); return; }
  const e = reach();
  if (o === 'grab') { H.carry = e; snd.n({ f: 500, f2: 900, d: 0.1, g: 0.2 }); snd.click(620); if (!H.taughtDrop) H.taughtDrop = 1; return; }
  H.mode = { k: o, e, t: 0, ph: 0, v: 0, bad: 0, last: -9, fresh: 1 };
  player.v.set(0, 0, 0);
  snd.n({ f: 320, f2: 150, d: 0.18, g: 0.26 });
}
function leave() { H.mode = null; snd.click(500); }
/** kneeling: the quill comes out slowly or it tears, a heart is pressed on the beat */
function kneelAt(dt) {
  const m = H.mode, e = m.e, w = e.w, c = chest(e), I = input;
  if (!w) return void (H.mode = null);
  m.t += dt;
  // the eyes stay on what the hands do
  const dx = c[0] - player.p.x, dz = c[2] - player.p.z, d = hypot(dx, dz) + 0.01;
  player.yaw += wrap(atan2(-dx, -dz) - player.yaw) * min(1, dt * 9);
  player.pitch += (-0.7 - player.pitch) * min(1, dt * 9);
  // down beside them, on whichever side is nearer, never at the head
  const sx = cos(e.yaw), sz = -sin(e.yaw), side = m.side || (m.side = -(dx * sx + dz * sz) >= 0 ? 1 : -1), gx = c[0] + sx * side * 0.72 - sin(e.yaw) * 0.04, gz = c[2] + sz * side * 0.72 - cos(e.yaw) * 0.04, gd = hypot(gx - player.p.x, gz - player.p.z);
  if (gd > 0.02) { const k = min(1, (dt * 3.4) / gd); player.p.x += (gx - player.p.x) * k; player.p.z += (gz - player.p.z) * k; }
  const dy = I.ly, press = I.stim || I.jump || (I.fire && !m.held);
  m.held = I.fire;
  I.lx = I.ly = I.jump = 0;
  const away = m.k === 'quill' ? I.mz < -0.6 || abs(I.mx) > 0.75 : hypot(I.mx, I.mz) > 0.75;
  if (I.dash || (away && m.t > 0.6 && (m.off = (m.off || 0) + dt) > 0.3)) { I.dash = 0; return leave(); }
  if (!away) m.off = 0;
  if (m.k === 'quill') {
    // down with the finger or the mouse; S or the trigger draws it at a pace that never tears
    const safe = I.fire || I.mz > 0.4 ? 0.36 : 0, v = max(0, dy) / dt * 0.95;
    m.v += ((v > 0 ? v : safe) - m.v) * min(1, dt * 12);
    w.pull = clamp(w.pull + min(m.v, 1.6) * dt);
    const fast = m.v > 0.95;
    if (fast) { m.bad += dt; w.t -= dt * 9; player.shake = max(player.shake, 0.2); if (m.bad > 0.12) { m.bad = -0.25; e.fl = 1; snd.n({ type: 'bandpass', f: 700, f2: 260, q: 2, d: 0.2, g: 0.3 }); bleed(chest(e), 10, 1.5); } }
    else if (m.v > 0.05 && rand() < dt * 9) snd.n({ type: 'bandpass', f: 260 + 300 * w.pull, q: 6, d: 0.06, g: 0.16 });
    m.fast = fast;
    if (w.pull >= 1) {
      bleed(chest(e), 16, 1.6);
      snd.n({ type: 'bandpass', f: 1200, f2: 300, d: 0.14, g: 0.4 });
      w.t = max(w.t, 16);
      H.quill = 1;
      H.mode = null;
      if (e.pulled) e.pulled();
    }
    return;
  }
  // compressions: a ring closes on the beat
  m.ph += dt / BEAT;
  m.down = max(0, (m.down || 0) - dt * 6);
  m.good = max(0, (m.good || 0) - dt * 3);
  if (press && (!m.fresh || m.t > 0.35) && m.t - m.last > 0.26) {
    m.last = m.t;
    const off = abs(m.ph - Math.round(m.ph)) * BEAT, k = off < 0.12 ? 1 : off < 0.19 ? 0.5 : 0.12;
    w.press += k / PRESSES;
    m.down = 1;
    m.good = k;
    if (k < 0.2) w.t -= 0.4;
    snd.n({ f: 190, f2: 90, d: 0.1, g: 0.42 * (0.6 + 0.4 * k), body: 1 });
    if (k === 1) snd.t({ f: 760, d: 0.05, g: 0.06, body: 1 });
    player.shake = max(player.shake, 0.1);
    m.trace = 1;
  }
  m.fresh = 0;
  if (w.press >= 1) {
    H.mode = null;
    snd.heart(1.3);
    later(0.5, () => snd.heart(1));
    if (e.back) e.back();
    saved(e);
  }
}
/* ---- the others ---- */
function call() {
  if (H.call > 0 || !squad.some((e) => e.hp > 0)) return snd.click(260);
  cam.getWorldDirection(D);
  const r = raycast(cam.position, D, 60), t = clamp(r.t, 5, 34), x = cam.position.x + D.x * t, z = cam.position.z + D.z * t;
  H.call = 24;
  tipDone('#bs');
  squad.filter((e) => e.hp > 0).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)).slice(0, 4).forEach((e, i) => { e.post = [x + (i - 1.5) * 1.9, z + (i % 2) * 1.3]; e.rush = 9; e.stim = 9; e.hp = min(190, e.hp + 40); });
  const who = ['rin', 'ban'].find((k) => squad.some((e) => e.id === k && e.rush > 0));
  if (who && !attract) radio.say(who === 'rin' ? 'cv1' : 'cv2', { urgent: 1, keep: 3 });
  snd.ui(1);
}
function toss() {
  if (player.gr < 1 || H.tank < 0.12) return snd.click(260);
  player.gr = 0;
  H.tank = max(0.02, H.tank - 0.18);
  tipDone('#bg');
  D.set(0, 0.18, -1).normalize().applyQuaternion(cam.quaternion);
  const m = new Mesh(propGeo('can'), canMat.m);
  scene.add(m);
  H.cans.push({ m, p: cam.position.clone().addScaledVector(D, 0.6), v: D.clone().multiplyScalar(15).add(player.v), t: 0 });
  snd.n({ type: 'bandpass', f: 300, f2: 900, d: 0.15, g: 0.3 });
}
const canMat = {};
function stepCans(dt) {
  for (let i = H.cans.length - 1; i >= 0; i--) {
    const c = H.cans[i], g = world.ground(c.p.x, c.p.z);
    c.t += dt;
    c.v.y -= 16 * dt;
    c.p.addScaledVector(c.v, dt);
    c.m.position.copy(c.p);
    c.m.rotation.x += dt * 11;
    fx.p({ x: c.p.x, y: c.p.y, z: c.p.z, size: 0.1, grow: 0.8, life: 0.4, cell: (rand() * 4) | 0, col: [0.8, 0.96, 0.9], a: 0.5 });
    let hit = c.p.y < g + 0.15 || c.t > 2.4;
    foesNear(c.p.x, c.p.z, 1.2, (e) => { if (!e.dead && abs(e.y + 1 - c.p.y) < 1.5) hit = true; });
    if (!hit) continue;
    H.cans.splice(i, 1);
    scene.remove(c.m);
    const { x, z } = c.p, p = panOf(x, z);
    flecks(x, g + 0.6, z, 46, 7);
    snd.n({ f: 900, f2: 160, d: 0.35, g: 0.6 * p.k, p: p.p });
    snd.n({ type: 'highpass', f: 2400, d: 0.7, g: 0.2 * p.k, p: p.p });
    if (!H.noWall) for (let k = 0; k < 9; k++) { const a = (k / 9) * T; lay(x + cos(a) * 1.75, z + sin(a) * 1.75, range(0.75, 1.05)); }
    foesNear(x, z, 3.5, (e) => { if (!e.dead && !(e.wait > 0) && e.st !== 'bur') e.type === 'brute' ? coat(e, 3) : freeze(e, 7); });
    for (const e of patients()) { const q = chest(e); if (hypot(q[0] - x, q[2] - z) < 2.6) dress(e, 1.2); }
    for (const s of H.spots) if (hypot(s.x - x, s.z - z) < 2.6 && s.v < s.need) { s.v = min(s.need, s.v + 1.8); if (s.v >= s.need && s.done) s.done(); }
  }
}
/* ---- seen ---- */
let rig, foreHand, strapHand, press, fluid, strap, stuck, hearts, coil;
const DYE = 'if(gO.b>.02){ float h=fract(vI.y*3.71); vec3 d=h<.2?vec3(.50,.35,.08):h<.36?vec3(.30,.075,.055):h<.54?vec3(.06,.18,.22):h<.70?vec3(.16,.19,.24):h<.85?vec3(.17,.20,.09):vec3(.40,.36,.29); diffuseColor.rgb=mix(diffuseColor.rgb,d*(.35+1.9*dot(sdc.rgb,vec3(.33)))*(.84+.16*gO.r),gO.b*.96); }';
async function boot(t) {
  Object.assign(window.__g, { H, lamp, tie, lure, spawn, bot, patients, folk: () => folk, wound, walls });
  await t('folk', (J) => soldierClips({ ...J, wear: { 14: 1, 15: 1, 16: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 2, 23: 2, 24: 2, 25: 2, 26: 2, 27: 0, 28: 1 } }, folkPoses), 29, () => Array.from({ length: 29 }, () => v3(0, 0.8, 0)), { max: 26, r: 1.7, cy: 1, glow: 0, rim: 0.26, d0: 8, attach: null, skin2: 1, key: 'folk', tint: DYE });
  bootFoam();
  await loadWard();
  await bootLamp();
  bootLine();
  canMat.m = prop('can', 0, 0, 0, 0, null).material;
  const u = await loadBin('foamfp'), o = await loadCNO('foamfp'), hard = ormMat(o, { metal: 0.4, glow: 3 }), skin = ormMat(o, { metal: 0.1, glow: 2 }), k = quality.lodBias ? 1 : 0;
  rig = new Group();
  rig.add(new Mesh(boneGeo(u, k, [0]), hard), new Mesh(boneGeo(u, k, [2]), skin));
  foreHand = new Mesh(boneGeo(u, k, [1]), skin);
  rig.add(foreHand);
  // the glass on top: what is left
  const glass = new Mesh(new CylinderGeometry(0.019, 0.019, 0.2, 20).rotateX(PI / 2), new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.2, clearcoat: 1 }));
  glass.position.set(0, 0.112, -0.025);
  fluid = new Mesh(new CylinderGeometry(0.0155, 0.0155, 0.19, 16).rotateX(PI / 2).translate(0, 0, -0.095), new MeshStandardMaterial({ color: 0x9fe8cf, emissive: 0x6fd8b4, emissiveIntensity: 0.9, roughness: 0.4 }));
  fluid.position.set(0, 0.112, 0.07);
  rig.add(glass, fluid);
  gun.add(rig);
  strapHand = new Group();
  strapHand.add(new Mesh(boneGeo(u, k, [3]), skin));
  strapHand.visible = false;
  gunScene.add(strapHand);
  const pg = boneGeo(u, k, [4]), pp = pg.attributes.position;
  // the sleeves go on up past the edge of the glass
  for (let i = 0; i < pp.count; i++) {
    A.fromBufferAttribute(pp, i);
    const side = A.x < 0 ? -1 : 1, t = A.x * side * 0.36 + A.y * 0.46 + A.z * 0.81 - 0.3;
    if (t > 0) pp.setXYZ(i, A.x + side * 0.36 * t * 2.2, A.y + 0.46 * t * 2.2, A.z + 0.81 * t * 2.2);
  }
  press = new Mesh(pg, skin);
  press.visible = false;
  scene.add(press);
  strap = new Mesh(new CylinderGeometry(0.018, 0.018, 1, 6).translate(0, 0.5, 0), new MeshStandardMaterial({ color: 0x3a3424, roughness: 0.9 }));
  strap.visible = false;
  scene.add(strap);
  stuck = Array.from({ length: 4 }, () => { const m = prop('quill', 0, 0, 0, 0, scene); m.visible = false; return m; });
  // hearts, through walls
  const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1);
  g.setAttribute('position', q.attributes.position);
  g.setIndex(q.index);
  hearts = { a: new InstancedBufferAttribute(new Float32Array(48 * 4), 4), b: new InstancedBufferAttribute(new Float32Array(48 * 4), 4), n: 0 };
  hearts.a.setUsage(DynamicDrawUsage);
  hearts.b.setUsage(DynamicDrawUsage);
  g.setAttribute('i0', hearts.a);
  g.setAttribute('i1', hearts.b);
  g.boundingSphere = new Sphere(v3(), 1e6);
  g.instanceCount = 0;
  hearts.g = g;
  hearts.m = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, uniforms: { k: { value: 0 } },
    vertexShader: 'attribute vec4 i0,i1; varying vec2 u; varying vec4 c; void main(){ u=position.xy*2.; c=i1; vec4 p=viewMatrix*vec4(i0.xyz,1.); float s=i0.w*(1.+.085*max(0.,-p.z-4.)); p.xy+=position.xy*s; gl_Position=projectionMatrix*p; }',
    fragmentShader: 'varying vec2 u; varying vec4 c; uniform float k; void main(){ float r=length(u),f=c.w; float ring=smoothstep(.05,.0,abs(r-(.18+.78*f)))*(1.-f); float core=smoothstep(.17,.11,r)*(.35+.9*exp(-f*7.)); gl_FragColor=vec4(c.rgb*(ring*1.3+core)*k,1.); }',
  }));
  hearts.m.frustumCulled = false;
  hearts.m.renderOrder = 60;
  scene.add(hearts.m);
}
/** behind the title: the hall from the street, lit, in the rain */
function outside() {
  const t = now2() * 0.05, tall = cam.aspect < 1;
  cam.position.set(tall ? 1.5 + sin(t) * 0.9 : -6.4 + sin(t) * 1.6, tall ? 2.1 : 2.5, tall ? -13.5 : -14.5);
  cam.lookAt(tall ? -1.2 : -1.6, tall ? 1.1 : 1.9, 9);
  cam.fov = tall ? 62 : 44;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  rig.visible = foreHand.visible = strapHand.visible = strap.visible = press.visible = gunHand.visible = false;
}
const rest = (k) => { rig.position.x += k * 0.05; rig.position.y -= k * 0.05; rig.rotation.z -= k * 0.16; };
function pose(dt) {
  if (attract && chapter === 1) return outside();
  const L = H.carry ? 1 : 0, m = H.mode;
  H.low = (H.low || 0) + ((m ? 1 : 0) - (H.low || 0)) * min(1, dt * 9);
  H.hold = (H.hold || 0) + (L - (H.hold || 0)) * min(1, dt * 9);
  if (cine.on) H.low = 0;
  cam.position.y -= H.low * 0.82;
  if (H.carry) cam.position.y -= H.hold * 0.16;
  cam.updateMatrixWorld();
  gunHand.visible = false;
  rig.visible = H.low < 0.6;
  // one hand for the lamp: the other lets the nozzle hang
  const up = poseLamp(dt);
  foreHand.visible = H.hold < 0.5 && up < 0.04;
  const s = H.spray > 0 ? 1 : 0, w = now2();
  rig.position.set(0.02 + H.hold * 0.05, -H.low * 0.4 - H.hold * 0.05 + s * range(-0.0012, 0.0012), 0.05 + s * 0.008);
  rig.rotation.set(H.low * 0.7 - H.hold * 0.05, 0.05, H.hold * 0.12);
  rest(up);
  fluid.scale.z = max(0.02, H.tank);
  strapHand.visible = H.hold > 0.05 && up < 0.04;
  strapHand.position.set(-0.2, -0.36 - (1 - H.hold) * 0.3 + sin(player.bob * PI) * 0.012, -0.36);
  strapHand.rotation.set(-0.5, 0.35, 0.15);
  strap.visible = !!H.carry && !cine.on;
  if (H.carry) {
    const e = H.carry, y = e.yaw;
    if (W.on && W.kind !== 'head') hand(A);
    else A.set(-0.24, -0.42, -0.5).applyQuaternion(cam.quaternion).add(cam.position);
    B.set(e.x + sin(y) * 1.36, e.y + 0.34, e.z + cos(y) * 1.36).sub(A);
    strap.position.copy(A);
    strap.scale.y = B.length();
    strap.quaternion.setFromUnitVectors(D.set(0, 1, 0), B.normalize());
  }
  press.visible = !!m && H.low > 0.35 && !cine.on;
  if (m) {
    const e = m.e, c = chest(e, 0.36 + (e.w && e.w.cot ? 0 : 0));
    if (m.k === 'cpr') { press.position.set(c[0], c[1] - 0.055 * smooth(0, 1, m.down || 0) + 0.03, c[2]); press.rotation.set(0.38, player.yaw, 0, 'YXZ'); }
    else { const p = e.w ? e.w.pull : 1; press.position.set(c[0] + sin(player.yaw) * 0.06, c[1] + 0.2 + p * 0.3, c[2] + cos(player.yaw) * 0.06); press.rotation.set(0.45 - 0.2 * p, player.yaw, 0, 'YXZ'); }
  }
}
function drawHearts() {
  const list = [], k = H.ear;
  hearts.m.material.uniforms.k.value = k;
  hearts.m.visible = k > 0.02;
  if (k <= 0.02) return;
  const put = (x, y, z, s, c, f) => list.length < 48 && list.push([x, y, z, s, ...c, f]);
  for (const e of folk.concat(squad)) {
    if (e.lost || e.hollow || e.hidden) continue;
    const c = e.w ? chest(e, 0.35) : [e.x, e.y + 1.35 * (e.s || 1), e.z], b = pulse(e), near = e.w && e.w.t / e.w.max < 0.4;
    if (!b) { put(...c, 0.5, [0.5, 0.05, 0.03], 0.99); continue; }
    put(...c, e.w ? 1.1 : 0.72, e.w && !e.w.cot ? (near ? [3, 0.22, 0.05] : [2.6, 0.85, 0.1]) : [0.12, 1.5, 0.95], (e.hb || 0) % 1);
    if (e.two) put(c[0] - sin(e.yaw) * 0.2, c[1] - 0.36, c[2] - cos(e.yaw) * 0.2, 0.42, [0.12, 1.5, 0.95], ((e.hb || 0) * 1.75) % 1);
  }
  for (const e of foes) if (!e.dead && e.st === 'bur') put(e.x, world.ground(e.x, e.z) - 0.6, e.z, 2.6, [2, 0.4, 0.05], (now2() * 0.5 + e.sd) % 1);
  for (const r of H.roost) put(r.x, r.y - 0.2, r.z, 1.5, [2.4, 0.3, 0.04], (now2() * 2.1 + r.sd) % 1);
  list.forEach((p, i) => { hearts.a.setXYZW(i, p[0], p[1], p[2], p[3]); hearts.b.setXYZW(i, p[4], p[5], p[6], p[7]); });
  hearts.g.instanceCount = list.length;
  hearts.a.needsUpdate = hearts.b.needsUpdate = true;
}
let eye = 1;
const HEAD = new Euler();
/** the eye closes on what is near and lit, and opens again into the dark */
function adapt(dt) {
  const p = player.p, x0 = -sin(player.yaw), z0 = -cos(player.yaw);
  let d = 12;
  for (const l of [walls(), foes]) for (const c of l) { if (c.dead || c.hidden) continue; const x = c.x - p.x, z = c.z - p.z, r = hypot(x, z); if (r < d && (x * x0 + z * z0) / (r + 0.01) > 0.8) d = r; }
  eye += (clamp((d - 0.4) / 7, 0.14, 1) - eye) * min(1, dt * 7);
}
function draw() {
  if (world.dark) {
    // the lamp sits on the shoulder, so what stands ahead throws its shadow aside
    const s = world.sun, q = cam;
    const out = W.k > 0, at = out ? W.head.p : q.position, turned = out ? HEAD.set(player.pitch, player.yaw, 0, 'YXZ') : q.rotation;
    A.set(0.34, 0.12, 0.1).applyEuler(turned);
    s.position.copy(at).add(A);
    D.set(-0.02, -0.03, -1).applyEuler(turned);
    s.target.position.copy(at).addScaledVector(D, 9);
    s.target.updateMatrixWorld();
    s.intensity = 74 * eye * (1 - H.ear * 0.5) * (world.lampK ?? 1) * (H.shoot ? 0.9 : 1 + lamp.lit * 9);
  }
  if (H.low > 0.03 && !cine.on && H.mode) {
    // their own lamp, on what the hands are doing
    const c = chest(H.mode.e, 0.3);
    U.uFillC.value.setRGB(1, 0.92, 0.8);
    U.uFill.value.set(c[0] + sin(player.yaw) * 0.5, c[1] + 0.8, c[2] + cos(player.yaw) * 0.5, (H.mode.e.role ? 3 : 1.7) * H.low);
  }
  drawLamp();
  drawLine();
  drawSelf();
  press.visible = press.visible && W.k < 0.35;
  beginFoam();
  for (const e of foes)
    if (e.goo > 0.06 && !(e.dead && e.dt > 1.5)) {
      const r = GIRTH[e.type] * (e.s || 1), g = min(1, e.goo), n = e.ice ? 4 : ceil(g * 3), y = e.y + (e.type === 'flyer' ? -0.2 : 0.35 * r);
      for (let i = 0; i < n; i++) { const a = e.sd * 20 + i * 2.3, d = r * (i ? 0.62 : 0.1), k = r * (0.34 + 0.34 * g) * (e.ice ? 1.12 : 0.9); lump(e.x + cos(a) * d, y + (i % 2) * r * 0.4, e.z + sin(a) * d, k, k * 0.95, k, a); }
    }
  let q = 0;
  for (const m of stuck) m.visible = false;
  for (const e of patients()) {
    const w = e.w, c = chest(e, 0.2), s = e.s || 1;
    if (w.foam > 0.02) { const k = 0.15 + 0.17 * w.foam; lump(c[0], c[1], c[2], k * s, k * 0.55 * s, k * 1.1 * s, e.sd * 9, 1, (1 - w.foam) * 0.8); lump(c[0] + cos(e.yaw) * 0.1, c[1] - 0.02, c[2] - sin(e.yaw) * 0.1, k * 0.7 * s, k * 0.4 * s, k * 0.7 * s, 2, 1, 0.3); }
    if (w.k === 'quill' && w.pull < 1 && q < stuck.length) {
      const m = stuck[q++], held = H.mode && H.mode.e === e;
      m.visible = true;
      m.position.set(c[0], c[1] - 0.02 + w.pull * 0.3 + (held ? sin(now2() * 40) * 0.004 * (H.mode.v || 0) : 0), c[2]);
      m.rotation.set(0.16 * (1 - w.pull), e.yaw + 0.6, 0.1);
    }
  }
  for (const s of H.spots) if (s.v > 0.02 && s.lump) s.lump(s, clamp(s.v / s.need), lump);
  // on the ceiling, head down, until they let go
  for (const r of H.roost) { const c = crowds.skitter, a = r.t < 1.2 ? sin(now2() * 30) * 0.06 : 0; c.add(r.x + a, r.y + 0.22, r.z, r.yaw, PI, 0, 1, c.row('idle', (now2() * 0.4 + r.sd) % 1), 0, 0, 0, 0, -1, clamp(r.v / r.need) * 0.9, r.sd); }
  endFoam();
  drawFolk();
  drawHearts();
}
/* ---- on the glass ---- */
const ICON = {
  drop: 'M14 7.500c2.600 3.600 4 5.600 4 7.700a4 4 0 0 1-8 0c0-2.100 1.400-4.100 4-7.700z',
  quill: 'M19.500 8.500l-9 9M10.500 13.500v4h4M16 8.500h3.500V12',
  heart: 'M7.500 14.500h3.500l1.500-4 2.500 7 1.500-3h4',
  strap: 'M8.500 18.500h6M12 15.500l7-7M19 12.500v-4h-4',
  line: 'M7.500 18.500c4.500 0 2.500-8 7-8 3.200 0 2 5.500 6 5.500M18.500 13.500l2.500 2.500-2.500 2.500',
  lamp: 'M8 12h2.700l1.100-1.800h4.400L17.300 12H20v7.500H8zM14 13.800a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800',
  cot: 'M8 11v7M8 15.500h12v2.500M20 15.500v-1.500a2 2 0 0 0-2-2h-5v3.500',
}, HAND = {
  line: 'M9 24.500c7 0 3.500-12.500 10.500-12.500 5 0 2.500 8.500 7 8.500M23.500 17l3.500 3.500-3.500 3.500',
  grab: 'M9.500 25.500h8M13.500 21.500l11-11M24.500 16.500v-6h-6', drop: 'M9.500 25.500h17M18 9.500v11M13.500 16l4.500 4.500 4.500-4.500', quill: 'M25 11L13 23M12 17.500V24h6.500M20.500 11H25v4.500', cpr: 'M8.500 18.500h5l2.500-7 4 13 2.500-6h5', idle: 'M13 19v-6.500a1.500 1.500 0 0 1 3 0V17v-6.500a1.500 1.500 0 0 1 3 0V17v-5a1.500 1.500 0 0 1 3 0v8.500c0 3.500-2 5.500-5 5.500-2.500 0-3.700-1-5-3.500l-2-4c-.6-1.300 1-2.300 2-1z',
};
let marks = [], pips = '', handAs = '';
function place2(el, x, y, z) {
  A.set(x, y, z);
  const far = A.distanceTo(player.p);
  A.project(cam);
  let n = A.x, s = A.y;
  if (A.z > 1) (n = -n), (s = -1);
  if (TOUCH && s < -0.1) s = max(s, -0.1 * max(1, abs(n)));
  if (TOUCH && innerHeight > innerWidth) s = min(s, 0.56);
  if (!TOUCH && s < -0.5 && n > 0.05) s = -0.5;
  const r = max(abs(n) / 0.88, abs(s) / 0.7, 1);
  el.at = [((n / r) * 0.5 + 0.5) * innerWidth, ((-s / r) * 0.5 + 0.5) * innerHeight];
  el.style.transform = `translate(${el.at[0]}px,${el.at[1]}px)`;
  return far;
}
export const called = (e) => (e.id && NAMES[e.id] ? pick(NAMES[e.id]) : e.name);
function hud() {
  const $ = qsel, quiet = attract || cine.on, m = H.mode;
  $('#am span').style.transform = `scaleX(${H.tank})`;
  $('#am span').className = H.tank < 0.14 ? 'over' : '';
  $('#hud').classList.toggle('kneel', !!m);
  const o = offer() || 'idle';
  if (o !== handAs) { handAs = o; document.querySelectorAll('#bo path,#tip .bo path').forEach((x) => x.setAttribute('d', HAND[o])); }
  $('#bo').className = 'ab' + (o === 'idle' ? ' low' : o === 'drop' || o === 'line' ? ' foam' : ' rdy');
  $('#bo circle').style.strokeDashoffset = 0;
  $('#bs').className = 'ab' + (H.squadless ? ' none' : H.call > 0 ? '' : ' rdy');
  $('#bs circle').style.strokeDashoffset = 100 - 100 * clamp(1 - H.call / 24);
  $('#bl').className = 'ab' + (lamp.wait > 0 ? '' : m ? ' low' : ' rdy');
  $('#bl circle').style.strokeDashoffset = 100 * clamp(lamp.wait / WAIT);
  $('#ba').classList.toggle('rdy', !!input.tog || H.ear > 0.5);
  if (!marks.length) marks = Array.from({ length: 7 }, () => { const d = document.createElement('div'); d.className = 'mate'; d.innerHTML = '<svg viewBox="0 0 28 28"><circle pathLength="100" cx="14" cy="14" r="12"/><path/></svg><b></b>'; $('#hud').insertBefore(d, $('#sub')); return d; });
  // first whoever is walking out, then the one on the line, then the fallen
  const near = quiet || m || H.carry ? null : vein(), up = quiet ? [] : gone().concat(tie.e || [], near || []);
  const list = quiet ? [] : up.concat(patients().filter((e) => !(m && m.e === e) && !e.secret).sort((a, b) => (a.w.cot ? 99 : a.w.t) - (b.w.cot ? 99 : b.w.t)));
  marks.forEach((el, i) => {
    const e = list[i];
    el.e = e;
    if (!e || H.ear > 0.6) return void (el.style.opacity = 0);
    if (!e.w) {
      const out = !!e.called, far = place2(el, e.x, e.y + 2.05 * (e.s || 1), e.z), icon = out ? 'lamp' : 'line';
      if (el.k !== icon) { el.k = icon; el.querySelector('path').setAttribute('d', ICON[icon]); }
      el.className = 'mate ' + icon + (out ? ' down' : e === tie.e ? ' help' : ' hurt') + (W.on && (out || e === bot.vein) ? ' go' : '');
      el.querySelector('circle').style.strokeDashoffset = 100 - 100 * clamp(out ? hypot(e.x - e.called.to[0], e.z - e.called.to[1]) / e.called.from : e.hp / 190);
      el.style.opacity = 1;
      el.lastElementChild.textContent = out && far < 14 ? called(e) : '';
      return;
    }
    const w = e.w, c = chest(e, 1.05), far = place2(el, ...c), wet = now2() < (w.foamed || 0), icon = w.cot ? 'cot' : w.k === 'heart' ? 'heart' : w.k === 'quill' && w.pull < 1 ? 'quill' : w.foam >= 1 ? 'strap' : 'drop';
    if (el.k !== icon) { el.k = icon; el.querySelector('path').setAttribute('d', ICON[icon]); }
    el.className = 'mate ' + icon + (w.cot || wet ? ' help' : w.t / w.max < 0.35 ? ' down' : ' hurt') + (W.on && e === (H.carry || bot.who) ? ' go' : '');
    el.querySelector('circle').style.strokeDashoffset = 100 - 100 * clamp(wet ? w.foam : w.cot ? 1 - w.rest / H.cot : w.wait ? 1 : w.t / w.max);
    el.style.opacity = H.carry === e ? 0.0 : w.cot && far > 6 ? 0.35 : 1;
    el.lastElementChild.textContent = far < 9 ? called(e) : '';
  });
  // everyone who is still to be counted, one stroke each
  const all = squad.concat(folk).filter((e) => !e.secret && !e.hollow), row = all.map((e) => (e.lost ? 'x' : e.w ? (e.w.cot ? 'c' : 'd') : 'o')).join('');
  if (row !== pips) { pips = row; const el = $('#pips'); while (el.children.length < row.length) el.appendChild(document.createElement('i')); [...el.children].forEach((c, i) => (c.className = row[i] || 'n')); }
  $('#beat').className = m && m.k === 'cpr' ? 'on' : '';
  $('#pull').className = m && m.k === 'quill' ? (m.fast ? 'on fast' : 'on') : '';
  if (m && m.k === 'cpr') {
    const f = m.ph - Math.floor(m.ph);
    $('#beat i').style.transform = `scale(${2.5 - 1.5 * f})`;
    $('#beat i').style.opacity = 0.15 + 0.85 * f;
    $('#beat u').style.transform = `scale(${1 - 0.16 * (m.down || 0)})`;
    $('#beat circle').style.strokeDashoffset = 100 - 100 * clamp(m.e.w ? m.e.w.press : 1);
    $('#beat').style.color = m.good > 0.4 ? 'var(--foam)' : 'var(--ink)';
    ecg(m);
  }
  if (m && m.k === 'quill' && m.e.w) $('#pull i').style.transform = `scaleY(${m.e.w.pull})`;
}
function ecg(m) {
  const c = qsel('#ecg'), g = c.getContext('2d'), W = c.width, Hh = c.height;
  if (!coil) coil = { d: new Float32Array(W).fill(0), x: 0 };
  // a flat line, and a kick each time the chest is pressed; near the end it starts to kick by itself
  const n = 3, own = m.e.w ? m.e.w.press : 1;
  for (let i = 0; i < n; i++) {
    const t = m.t - m.last - (i * 0.016) / n, beatOwn = own > 0.7 ? sin(m.t * 11) > 0.93 ? (own - 0.7) * 2 : 0 : 0;
    coil.d[coil.x = (coil.x + 1) % W] = (t < 0.14 ? sin(t * 45) * exp(-t * 9) : 0) + beatOwn * 0.5 + range(-0.012, 0.012);
  }
  g.clearRect(0, 0, W, Hh);
  g.lineWidth = 3;
  g.strokeStyle = own > 0.7 ? '#a9f0d5' : '#eef0f2';
  g.beginPath();
  for (let x = 0; x < W; x += 2) { const y = Hh * 0.6 - coil.d[(coil.x + 1 + x) % W] * Hh * 0.5; x ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
}
/* ---- played by itself: behind the title, and in the checks ---- */
const bot = { t: 0, side: 1, x: 0, z: 0, n: 0, vy: 0, vp: 0, wx: 0, wz: 0, gx: 0, gz: 0, mood: 0 };
const walk = (x, z, k = 1) => {
  let dx = x - player.p.x, dz = z - player.p.z, d = hypot(dx, dz) + 1e-3;
  dx /= d; dz /= d;
  if (bot.jam > 0) { const a = dx; dx = dx * 0.2 - dz * bot.side; dz = dz * 0.2 + a * bot.side; }
  bot.gx = dx * k;
  bot.gz = dz * k;
  input.sprint = d > 6 && !H.carry ? 1 : 0;
  return d;
};
/** a gaze gathers speed, arrives and settles; `k` is how much it matters */
const look = (x, y, z, dt, k = 9) => {
  const dx = x - cam.position.x, dy = y - cam.position.y, dz = z - cam.position.z;
  const a = wrap(atan2(-dx, -dz) - player.yaw), b = atan2(dy, hypot(dx, dz)) - player.pitch, w = min(9, 2.6 + k * 0.42), top = k > 11 ? 4.4 : 1.4 + k * 0.2;
  bot.vy = clamp(bot.vy + (a * w * w - 2 * w * bot.vy) * dt, -top, top);
  bot.vp = clamp(bot.vp + (b * w * w - 2 * w * bot.vp) * dt, -2.4, 2.4);
  bot.eyed = 1;
  return abs(a) + abs(b);
};
const heard = () => radio.now && radio.now.who && squad.concat(folk).find((e) => e.id === radio.now.who && !e.lost && !e.hidden && !e.secret);
/** nothing to be done this moment: he looks at whoever speaks, then at the others, and goes over to them */
function idle(dt, c, r) {
  const said = heard();
  if (said && said !== bot.see) { bot.see = said; bot.wait = 3; bot.spot = null; }
  if ((bot.wait = (bot.wait || 0) - dt) < 0 || !bot.see || bot.see.lost || bot.see.hidden) {
    const near = squad.concat(folk).filter((e) => e !== bot.see && !e.lost && !e.hidden && !e.secret && hypot(e.x - player.p.x, e.z - player.p.z) < 12);
    bot.see = near.length ? near[(rand() * near.length) | 0] : null;
    bot.wait = range(2, 3.8);
    const a = rand() * T, e = bot.see;
    bot.spot = c ? { x: c.x + cos(a) * r * 0.7, z: c.z + sin(a) * r * 0.7 } : e ? { x: e.x + cos(a) * 1.9, z: e.z + sin(a) * 1.9 } : { x: player.p.x + cos(a) * 2, z: player.p.z + sin(a) * 2 };
  }
  const e = bot.see;
  if (e) { const q = e.w ? chest(e, 0.4) : [e.x, e.y + 1.4 * (e.s || 1), e.z]; look(...q, dt, 1.4); }
  if (bot.spot && hypot(bot.spot.x - player.p.x, bot.spot.z - player.p.z) > 0.5) walk(bot.spot.x, bot.spot.z, 0.36);
}
function auto(dt) {
  const I = input;
  Object.assign(I, { mx: 0, mz: 0, fire: 0, ads: 0, stim: 0, gren: 0, strike: 0, flash: 0, dash: 0, jump: 0, sprint: 0 });
  if (cine.on || attract) { bot.vy = bot.vp = bot.wx = bot.wz = 0; return; }
  bot.gx = bot.gz = bot.eyed = 0;
  think(dt);
  if (!bot.eyed) { bot.vy *= exp(-dt * 7); bot.vp *= exp(-dt * 7); }
  if (H.mode) { bot.vy = bot.vp = bot.wx = bot.wz = 0; return; }
  player.yaw += bot.vy * dt;
  player.pitch = clamp(player.pitch + bot.vp * dt, -1.35, 1.35);
  // feet take a moment to turn as well
  const f = 1 - exp(-dt * 7), s = sin(player.yaw), c = cos(player.yaw);
  bot.wx += (bot.gx - bot.wx) * f;
  bot.wz += (bot.gz - bot.wz) * f;
  I.mx = bot.wx * c - bot.wz * s;
  I.mz = bot.wx * s + bot.wz * c;
}
/** whom he goes to first: it is not the same man twice. 0 the one with least time, 1 the nearest, 2 his own squad */
const turnOf = (e) => e.w.t + hypot(e.x - player.p.x, e.z - player.p.z) * (bot.mood === 1 ? 1.8 : 0.5) - (bot.mood === 2 && e.role ? 12 : 0) - (e === bot.who ? 7 : 0) - (e === bot.told ? 1e3 : 0);
function think(dt) {
  const I = input;
  bot.t += dt;
  // stuck behind something: go round it
  if ((bot.n -= dt) < 0) {
    bot.n = 0.7;
    if (bot.go && hypot(player.p.x - bot.x, player.p.z - bot.z) < 0.5) {
      // his own foam in the way is broken, not gone round
      const x = player.p.x + bot.wx, z = player.p.z + bot.wz, c = walls().slice().sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z))[0];
      if (c && !H.carry && !H.mode && hypot(c.x - x, c.z - z) < 1.3) { bot.brk = c; bot.brkT = 1; }
      else { bot.jam = 0.7; bot.side *= -1; if (!H.carry) I.dash = 1; }
    }
    bot.x = player.p.x;
    bot.z = player.p.z;
  }
  if ((bot.brkT = (bot.brkT || 0) - dt) > 0 && walls().includes(bot.brk)) {
    const a = look(bot.brk.x, 0.9, bot.brk.z, dt, 30);
    walk(bot.brk.x, bot.brk.z);
    if (player.dcd <= 0 && abs(wrap(atan2(player.p.x - bot.brk.x, player.p.z - bot.brk.z) - player.yaw)) < 0.5 && a < 1.2) { I.dash = 1; bot.brkT = 0.15; }
    return;
  }
  bot.jam = (bot.jam || 0) - dt;
  bot.go = 0;
  const m = H.mode;
  if (m) { if (m.k === 'quill') I.fire = 1; else { const f = m.ph - Math.floor(m.ph); if ((f > 0.93 || f < 0.06) && m.t - m.last > 0.3 && m.t > 0.4) I.stim = 1; } return; }
  const want = H.want && H.want();
  // with a leak to shut in front of him he only turns for what is upon him
  let foe = null, r = want && want.fire && H.spots.some((s) => s.v < s.need) && hypot(want.x - player.p.x, want.z - player.p.z) < (want.r ?? 2) + 1.5 ? 2.7 : 6.2, iced = null;
  for (const e of foes) if (!e.dead && !(e.wait > 0) && e.st !== 'bur') { const d = hypot(e.x - player.p.x, e.z - player.p.z); if (e.ice) { if (d < 2.1) iced = e; } else { const q = d * (e === bot.foe ? 0.6 : 1) - (e === bot.prey ? 30 : 0); if (q < r) (r = q), (foe = e); } }
  bot.foe = foe;
  if (foe) r = hypot(foe.x - player.p.x, foe.z - player.p.z);
  if (iced && player.dcd <= 0) { look(iced.x, iced.y + 0.8, iced.z, dt, 30); I.dash = 1; return; }
  if (foe && H.tank > 0.06 && (r < 4.4 || !H.carry)) { look(foe.x, foe.y + (foe.type === 'flyer' ? 0 : 0.7), foe.z, dt, 14); I.fire = 1; if (foesHere() > 5 && player.gr >= 1) I.gren = 1; walk(foe.x, foe.z, -0.5); if (r < 3) return; }
  if (foesHere() > 7 && H.call <= 0) I.strike = 1;
  if (lamp.t < 0 && lamp.wait <= 0) {
    // enough of them before him, and none with its back turned to the light for nothing
    let n = 0;
    const s = sin(player.yaw), c = cos(player.yaw);
    for (const e of foes) if (!e.dead && !e.ice && !(e.wait > 0) && !(e.blind > 0) && e.st !== 'bur') { const x = e.x - player.p.x, z = e.z - player.p.z, d = hypot(x, z) + 0.01; if (d < 12 && (-x * s - z * c) / d > 0.78) n += e.type === 'brute' ? 3 : e.raid > 0 ? 1.5 : 1; }
    if (n >= 3) I.flash = 1;
  }
  const out = gone().sort((a, b) => hypot(a.x - player.p.x, a.z - player.p.z) - hypot(b.x - player.p.x, b.z - player.p.z))[0];
  if (out) {
    const d = hypot(out.x - player.p.x, out.z - player.p.z), a = look(out.x, out.y + 1.5 * (out.s || 1), out.z, dt, 9);
    if (d > 4.4) { bot.go = 1; walk(out.x, out.z); }
    if (d < 6.4 && a < 0.2 && lamp.wait <= 0) I.flash = 1;
    return;
  }
  if (H.carry) {
    const e = H.carry, c = H.exit || freeCot(player.p.x, player.p.z);
    if (bleeding(e.w)) { I.stim = 1; return; }
    if (!c) { I.stim = 1; return; }
    if (!foe) look(c.x, 1, c.z, dt, 4);
    bot.go = 1;
    walk(c.x, c.z);
    return;
  }
  if (bot.told && !bot.told.w) bot.told = null;
  const w = patients().filter((e) => !e.w.cot || bleeding(e.w)).sort((a, b) => turnOf(a) - turnOf(b))[0];
  if (H.tank < 0.16 || (H.fill && H.tank < 0.9)) {
    const k = H.racks.filter((e) => e.z > H.far).sort((a, b) => hypot(a.x - player.p.x, a.z - player.p.z) - hypot(b.x - player.p.x, b.z - player.p.z))[0];
    if (k) { H.fill = H.tank < 0.9 ? 1 : 0; if (!foe) look(k.x, 1.2, k.z, dt, 5); bot.go = hypot(k.x - player.p.x, k.z - player.p.z) > 2; if (bot.go) walk(k.x, k.z); return; }
  }
  H.fill = 0;
  bot.who = w && !(want && want.first) ? w : null;
  if (w && !(want && want.first)) {
    const c = chest(w, 0.35), d = hypot(c[0] - player.p.x, c[2] - player.p.z), foam = bleeding(w.w);
    if (!foe || r > 4) { const a = look(c[0], c[1], c[2], dt); if (foam && d < 5.6 && a < 0.16) I.fire = 1; }
    if (d > (foam ? 3.6 : 1.5)) { bot.go = 1; walk(c[0], c[2]); }
    else if (!foam && d < 2.3) I.stim = 1;
    return;
  }
  // the one who holds on and is not down yet
  const v = H.tank > 0.3 && !(want && want.first) && !H.asked ? vein(12) : null;
  bot.vein = v && v.hp < 135 && (!tie.e || (tie.e.hp > 175 && v.hp < 100)) ? v : null;
  if (bot.vein) {
    const d = hypot(v.x - player.p.x, v.z - player.p.z);
    if (!foe || r > 4) look(v.x, v.y + 1.2, v.z, dt, 6);
    if (d > 2.4) { bot.go = 1; walk(v.x + sin(v.yaw) * 1.6, v.z + cos(v.yaw) * 1.6); }
    else if (offer() === 'line') I.stim = 1;
    return;
  }
  if (!want && !H.asked) {
    let n = null, q = 15;
    for (const e of foes) if (!e.dead && !(e.wait > 0) && e.st !== 'bur') { const d = hypot(e.x - player.p.x, e.z - player.p.z); if (d < q) (q = d), (n = e); }
    if (n && world.dark) { look(n.x, n.y + 0.8, n.z, dt, 9); bot.go = 1; walk(n.x, n.z); for (const c of walls()) if (hypot(c.x - player.p.x, c.z - player.p.z) < 1.7) I.dash = 1; }
    else if (!foe) idle(dt);
    return;
  }
  if (want) {
    const d = hypot(want.x - player.p.x, want.z - player.p.z);
    if (want.ear) I.ads = 1;
    if (!foe && d <= (want.r ?? 2) + 0.4 && !want.fire && !want.ear) return idle(dt, want, want.r ?? 2);
    if (!foe) { const a = look(want.lookx ?? want.x, want.y ?? 1.4, want.lookz ?? want.z, dt, 5); if (want.fire && d < 6.5 && a < 0.2) I.fire = 1; if (want.flash && a < 0.3 && lamp.wait <= 0) I.flash = 1; }
    if (d > (want.r ?? 2)) { bot.go = 1; walk(want.x, want.z); }
  }
}
/** someone looking on points at a person, a leak or a beast: he goes there next. False when there was nothing there */
function tell(x, y) {
  let r = 52, o = null, k = '';
  const near = (sx, sy, e, kind, w = 1) => { const d = hypot(sx - x, sy - y) * w; if (d < r) (r = d), (o = e), (k = kind); };
  const test = (px, py, pz, e, kind, w) => { A.set(px, py, pz).applyMatrix4(W.eye); if (A.z < 1 && A.z > -1) near((A.x * 0.5 + 0.5) * innerWidth, (-A.y * 0.5 + 0.5) * innerHeight, e, kind, w); };
  for (const el of marks) if (el.e && el.at && el.style.opacity !== '0') near(...el.at, el.e, 'who', 0.7);
  for (const e of patients()) if (!e.secret) test(...chest(e, 0.3), e, 'who', 0.8);
  for (const s of H.spots) if (s.v < s.need) test(s.x, s.y, s.z, s, 'spot', 0.8);
  for (const e of foes) if (!e.dead && !e.ice && !(e.wait > 0) && e.st !== 'bur') test(e.x, e.y + 0.6, e.z, e, 'foe');
  for (const e of squad.concat(folk)) if (!e.w && !e.lost && !e.hidden && !e.secret) test(e.x, e.y + 1, e.z, e, 'see', 1.2);
  if (!o) return false;
  if (k === 'who') { bot.told = o; if (o.w.k === 'heart') way.choice = 'heart'; }
  else if (k === 'spot') { bot.told = null; way.choice = 'ship'; }
  else if (k === 'foe') bot.prey = o;
  else { bot.see = o; bot.wait = 4; bot.spot = { x: o.x + (player.p.x - o.x) * 0.3, z: o.z + (player.p.z - o.z) * 0.3 }; }
  return true;
}
const foesHere = () => { let n = 0; foesNear(player.p.x, player.p.z, 11, (e) => { if (!e.dead && !e.ice && !(e.wait > 0)) n++; }); return n; };

/* ---- the seams ---- */
export const hero = {
  poses: (J) => soldierClips(J, more),
  boot,
  world: async (i, g, n) => (await (i === 1 ? shelter : i === 2 ? deep : quay)(g, n)),
  amb: (i) => (i === 2 ? 3 : 2),
  // rain on the city, then her own from far off, then the drop turned round: a ship going up
  tune: { 1: 2, 2: 3, 3: 1 },
  stills: [['still_h.webp', 0.462], ['still_m.webp', 0.69], ['still_w.webp', 1.6]],
  ship: (i, make) => shipAt(i, make),
  load(i) {
    H.tank = 1;
    i === 2 ? foamGlow(0.3, 0.5) : foamGlow(0.05);
    H.noWall = 0;
    H.squadless = i === 2;
    people(i, 0);
  },
  clear(gone) {
    clearLamp();
    clearLine();
    bot.vein = null;
    H.carry = H.mode = H.want = null;
    H.far = -1e9;
    H.spots = [];
    H.shell = H.call = H.shove = 0;
    for (const c of H.cans) scene.remove(c.m);
    H.cans = [];
    for (const c of H.cots) c.who = null;
    clearFolk();
    clearFoam();
    H.asked = null;
    H.next = [];
    H.roost = [];
    if (world) world.lampK = 1;
    if (gone) H.kept = null;
    pips = '-';
  },
  respawn() {
    if (H.kept) { story.saved = H.kept.saved; story.tags = [...H.kept.tags]; }
    H.tank = 1;
    people(chapter, beat);
  },
  cast: (s) => {
    const o = [{ id: 'rin', role: 'grunt', ox: -2.6, oz: -1 }, { id: 'ban', role: 'heavy', ox: 2.4, oz: -2 }, { id: 'sori', role: 'grunt', ox: 5, oz: 1.6 }, { id: 'sera', role: 'spotter', ox: -5.6, oz: 3 }][s];
    return { bpm: 90, hb: rand(), ...(o && alive(o.id) ? o : { name: nextName() }) };
  },
  act(dt) {
    const I = input;
    player.up.foam = 1;
    player.ammo = 0;
    H.ear = clamp(H.ear + (I.ads && !cine.on && !player.dead ? dt * 4.5 : -dt * 6));
    I.ads = 0;
    H.spray = max(0, H.spray - dt);
    H.call = max(0, H.call - dt);
    if (H.mode) kneelAt(dt);
    else if (!cine.on) {
      if (I.stim) use();
      if (I.gren) toss();
      if (I.flash) flash();
      if (I.strike && !H.squadless) call();
      if (I.dash && player.dcd <= 0) { H.shove = 0.24; H.shoved = new Set(); }
      if (H.dry && H.tank > 0.08) H.dry = 0;
      if (I.fire && H.tank > 0 && !H.dry) sprayOn(dt);
    }
    I.stim = I.gren = I.strike = I.rel = I.flash = 0;
    stepLamp(dt);
    stepLine(dt);
    shove(dt);
    H.tank = min(1, H.tank + (H.spray > 0 ? 0 : dt * 0.022));
    for (const r of H.racks)
      if (hypot(r.x - player.p.x, r.z - player.p.z) < 2.3 && H.tank < 1) {
        H.tank = min(1, H.tank + dt * 0.55);
        if ((H.gulp = (H.gulp || 0) - dt) < 0) { H.gulp = 0.14; snd.n({ type: 'bandpass', f: 500 + 900 * H.tank, q: 3, d: 0.13, g: 0.16 }); }
        if (H.tank >= 1) snd.ui(1);
      }
    if (H.carry && !H.carry.w.cot) {
      const e = H.carry, c = freeCot(e.x + sin(e.yaw), e.z + cos(e.yaw), 2.1);
      if (c && !H.exit) putOn(e, c);
      else if (H.exit && H.exit.has(e)) { H.carry = null; H.exit.take(e); }
    }
  },
  speed: () => (H.mode ? 0 : H.carry ? (up('grip') ? 0.84 : 0.62) : 1) * (world.water ? 0.72 : 1) * (H.ear > 0.5 ? 0.6 : 1) * (H.spray > 0 ? 0.86 : 1),
  pose,
  hud,
  /** true when it is held fast and has nothing to do this step */
  foe(e, dt) {
    if (world.dark && e.type !== 'flyer') world.clamp(e);
    if (e.goo > 0 && !e.ice) e.goo = max(0, e.goo - dt * 0.09);
    if (e.raid) e.raid = max(0, e.raid - dt);
    if (!(e.ice > 0)) return lost(e, dt);
    e.ice -= dt;
    e.vx *= exp(-dt * 8);
    e.vz *= exp(-dt * 8);
    const g = world.ground(e.x, e.z);
    if (e.y > g) { e.y = max(g, e.y - (e.fallV = (e.fallV || 0) + 14 * dt) * dt); if (e.y <= g && (e.type === 'flyer' || e.fell)) shatter(e, 0, 0); }
    if (e.ice <= 0) { e.ice = 0; e.goo = 0.4; flecks(e.x, e.y + 0.6, e.z, 6); }
    return !e.dead;
  },
  prey: () => walls().concat(folk.filter((e) => e.hp > 0 && !e.w && !e.called && !e.lost && !e.safe && !e.hidden && !e.hollow)),
  post(e, d) {
    if (e.rush > 0) d.set(e.post[0], 0, e.post[1]);
    else if (e.stay) d.set(e.stay[0], 0, e.stay[1]);
  },
  fallen(e, dt) {
    e.rush = (e.rush || 0) - dt;
    if (e.lost) { e.y = world.ground(e.x, e.z); return true; }
    if (e.hp > 0 && !e.w && (e.called || e.woke > 0) && walkOut(e, dt)) return true;
    if (e.hp > 0 && !e.w) return false;
    if (!e.w) wound(e, (H.next && H.next.shift()) || (rand() < 0.62 ? 'cut' : 'grave'));
    suffer(e, dt);
    return true;
  },
  step(dt) {
    if (H.at !== beat) { H.at = beat; H.kept = { saved: story.saved, tags: [...story.tags] }; }
    stepFolk(dt);
    stepFoam(dt);
    stepCans(dt);
    H.shell = max(0, (H.shell || 0) - dt);
    // hearts: each keeps its own time, and is heard when everything else is shut out
    for (const e of folk.concat(squad)) {
      const b = pulse(e), was = e.hb || 0;
      e.hb = was + (dt * b) / 60;
      if (H.ear > 0.45 && Math.floor(e.hb) !== Math.floor(was)) { const p = panOf(e.x, e.z), d = hypot(e.x - player.p.x, e.z - player.p.z), k = clamp(1.15 - d / 24) * (e.w ? 1 : 0.5); if (k > 0.05) { snd.t({ f: 66, f2: 38, d: 0.12, g: 0.55 * k * H.ear, p: p.p, body: 1 }); snd.t({ f: 56, f2: 34, d: 0.14, g: 0.36 * k * H.ear, p: p.p, body: 1, at: 0.15 }); } }
    }
    if (world.dark) adapt(dt);
    const u = gfx.u, k = smooth(0, 1, H.ear), g = world.grade;
    u.sat.value = g.sat * (1 - 0.5 * k);
    u.exp_.value = g.exp * (1 - 0.42 * k);
    u.vig.value = g.vig + 0.5 * k;
    if (snd.on && snd.ear && abs(k - (H.earWas ?? 0)) > 0.02) { H.earWas = k; snd.ear.frequency.setTargetAtTime(20000 * (1 - k) ** 3 + 380, snd.c.currentTime, 0.05); }
    if (world.water && !player.dead) {
      const v = hypot(player.v.x, player.v.z);
      if ((world.splash -= dt * (0.3 + v)) < 0 && v > 0.6) { world.splash = 1.5; world.ring(player.p.x, player.p.z); snd.n({ type: 'bandpass', f: 700, f2: 1500, q: 0.7, d: 0.22, a: 0.05, g: 0.17, r: 0.8 }); }
      if (rand() < dt * 1.4) { const e = foes[(rand() * foes.length) | 0] || folk[(rand() * folk.length) | 0]; if (e && hypot(e.vx || 0, e.vz || 0) > 0.5) world.ring(e.x, e.z); }
      if (rand() < dt * 0.5) snd.t({ f: range(1100, 2200), f2: 700, d: 0.05, g: 0.025, p: range(-0.7, 0.7), r: 1.6 });
    }
  },
  draw,
  photo,
  burn,
  W,
  stand,
  tell,
  turn,
  /** nobody has decided for him yet, so each run is its own */
  watch(on) { if (on) { bot.mood = (rand() * 3) | 0; way.choice = rand() < 0.5 ? 'ship' : 'heart'; } bot.told = bot.prey = null; watch(on); },
  get out() { return W.k > 0.35; },
  /** the frame being drawn is the camera's own, and not what he sees through his visor */
  get shoot() { return !!H.shoot; },
  assist(dt, firing) {
    if (!TOUCH || attract) return;
    const h = aimAt(), who = h.k === 'who' && bleeding(h.o.w), spot = h.k === 'spot';
    player.stick = who || spot || h.k === 'foe';
    input.fire = firing || (!H.mode && (who || spot)) ? 1 : 0;
  },
  auto,
  end(good) {
    const $ = qsel, all = [...NAMED, ...FOLK].map((n) => (alive(n) ? `<em>${pick(NAMES[n])}</em>` : `<s>${pick(NAMES[n])}</s>`)).join('');
    const rest = story.tags.filter((n) => typeof n === 'string').map((n) => `<s>${n}</s>`).join('');
    $('#card').innerHTML = `<h2>${text(good ? 'endA' : 'endB')}</h2><p>${all}</p>${rest ? `<p>${rest}</p>` : ''}<ul><li><span>${pick(RANK[rank()])}</span><b>${story.saved}</b></li></ul><div id=roll></div><button id=ag>${text('again')}</button>`;
    // what he took on the way, as it was taken
    $('#roll').style.setProperty('--n', max(3, lamp.prints.length));
    lamp.prints.forEach((c, i) => { c.style.transform = `rotate(${[-2.5, 1.5, -1, 2.5, -1.5, 1][i % 6]}deg)`; $('#roll').append(c); });
    $('#card').className = 'on end';
    $('#hud').classList.add('done');
    if (document.exitPointerLock) document.exitPointerLock();
    $('#ag').onclick = (e) => { e.stopPropagation(); $('#card').className = ''; $('#hud').classList.remove('done'); lamp.prints.length = 0; setStory(); loadChapter(1); };
  },
};
