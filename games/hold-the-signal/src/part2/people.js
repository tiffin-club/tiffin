import { FOLK, story } from './story.js';
import { attract, beatT, chapter, crowds, foes, foesNear, fx, getUp, lose, panOf, player, quality, radio, snd, squad, world } from '../game.js';
import { cine } from '../cine.js';
import { isKO } from './text.js';
import { walkOut } from './call.js';

/** Everyone who can be hurt here and everyone who can be brought back. A wound is the same thing on a soldier and on a child:
 *  what it is, how long there is, and what has been done about it so far. */
const { abs, atan2, cos, hypot, max, min, PI, random: rand, sin } = Math;
const range = (a, b) => a + (b - a) * rand(), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;

/** what Doha's two hands are doing */
export const H = { tank: 1, carry: null, mode: null, ear: 0, call: 0, shove: 0, kneel: 0, spray: 0, count: 0, cots: [], racks: [], spots: [], cans: [], next: [], roost: [], cot: 14, exit: null, line: 0, far: -1e9 };
export let folk = [];
const CALLED = [['서진', 'Seojin'], ['다온', 'Daon'], ['무영', 'Muyeong'], ['연두', 'Yeondu'], ['태오', 'Taeo'], ['수아', 'Sua'], ['경호', 'Gyeongho'], ['미루', 'Miru'], ['정임', 'Jeongim'], ['상우', 'Sangu'], ['나래', 'Narae'], ['도윤', 'Doyun'], ['은재', 'Eunjae'], ['필두', 'Pildu'], ['가온', 'Gaon'], ['선희', 'Seonhui'], ['우진', 'Ujin'], ['해랑', 'Haerang'], ['만식', 'Mansik'], ['채린', 'Chaerin'], ['주호', 'Juho'], ['보라', 'Bora'], ['영석', 'Yeongseok'], ['지안', 'Jian']];
let nth = 0;
/** a name nobody lost has had */
export const nextName = () => { let n; do n = CALLED[nth++ % CALLED.length][isKO ? 0 : 1]; while (story.tags.includes(n) && nth < 99); return n; };
export const resetNames = (n = 0) => (nth = n);

// what each of them wears, of what the model has: 14 cape, 15 pack, 16 vest, 17 apron, 18 blanket, 22 hood, 23 cap, 24 hard hat, 25 bun, 26 short hair, 27 skirt, 28 belly
const WEAR = [14, 15, 16, 17, 18, 22, 23, 24, 25, 26, 27, 28];
export const LOOKS = { rain: [14, 22, 27], pack: [15, 23], vest: [16, 26], cook: [17, 25], dock: [24, 16], ina: [18, 25, 28], cold: [18, 23], coat: [14, 26, 27], child: [14, 22], plain: [26, 27] };
const hide = (k) => WEAR.filter((b) => !LOOKS[k].includes(b)).reduce((m, b) => m | (1 << b), 0);
const NOW = { cut: 2, grave: 2.4, quill: 1.5, heart: 0 }, TIME = { cut: 40, grave: 36, quill: 60, heart: 18 };

export function person(o) {
  const e = { x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, hp: 100, home: 'idle', look: 'plain', t: rand(), row: 0, rB: 0, bl: 0, fl: 0, sd: rand() * 0.93, s: 1, bpm: 78 + rand() * 18, hb: rand(), lure: 0.8, r: 0.35, down: 0, chew: hurtFolk, ...o };
  e.name = e.name || nextName();
  e.mask = hide(e.look);
  e.clip = e.home;
  e.y = world.ground(e.x, e.z);
  folk.push(e);
  return e;
}
export const clearFolk = () => (folk = []);
export const find = (id) => folk.find((e) => e.id === id) || squad.find((e) => e.id === id);
export function setPose(e, clip, t = 0, k = 1) {
  if (e.clip === clip) return;
  e.rB = e.row;
  e.bl = k;
  e.clip = clip;
  e.t = t;
}
export function wound(e, k, o = {}) {
  // where there is no cot to carry anyone to, foam is enough
  if (k === 'grave' && !H.cots.length) k = 'cut';
  e.w = { k, t: TIME[k] / min(1, player.assist), foam: 0, need: NOW[k], pull: 0, press: 0, rest: 0, ...o };
  e.w.max = o.t || e.w.t;
  e.hp = 0;
  e.go = null;
  return e.w;
}
/** Doha looks at them all as one list */
export const patients = () => squad.filter((e) => e.w && !e.lost).concat(folk.filter((e) => e.w && !e.lost));
/** where the middle of someone lying down is: the head lies ahead of where they stood */
export const chest = (e, up = 0.3) => [e.x + sin(e.yaw) * 0.98, e.y + up, e.z + cos(e.yaw) * 0.98];
/** blood that wells up and runs, not a hit */
export function bleed(c, n = 3, v = 1) {
  for (let i = 0; i < n; i++) fx.p({ x: c[0] + range(-0.05, 0.05), y: c[1], z: c[2] + range(-0.05, 0.05), vx: range(-0.7, 0.7) * v, vy: range(0.5, 1.7) * v, vz: range(-0.7, 0.7) * v, size: range(0.015, 0.045), life: range(0.3, 0.6), cell: 15, col: [0.26, 0.012, 0.012], a: 1, g: 9, stretch: 1 });
}
export const bleeding = (w) => w.foam < 1 && (w.k === 'cut' || w.k === 'grave' || (w.k === 'quill' && w.pull >= 1));

function hurtFolk(n) {
  if (this.hp <= 0 || this.safe || this.called || cine.on || attract) return;
  this.hp -= n * 0.55;
  this.fl = 1;
  if (this.hp > 0) return;
  bleed([this.x, this.y + 1.2, this.z], 14, 2);
  wound(this, rand() < 0.6 ? 'cut' : 'grave');
  setPose(this, 'fall');
}
/** brought back: a soldier goes to the line, anyone else sits up and breathes */
export function saved(e) {
  story.saved++;
  H.count++;
  e.w = null;
  if (H.carry === e) H.carry = null;
  if (H.mode && H.mode.e === e) H.mode = null;
  if (e.role) { getUp(e); e.hp = 190; }
  else {
    e.hp = 100;
    e.fine = 1;
    setPose(e, e.after || 'sit');
    if (e.saved) e.saved();
  }
  snd.ui(1);
  if (!e.quiet && !(e.role && e.id) && (H.said = (H.said || 0) + 1) % 2 === 1) radio.say('sv' + (1 + ((H.said >> 1) % 3)), { keep: 3 });
}
export function gone(e) {
  if (e.lost || attract) return;
  if (e.keep) { e.w.t = 1; return; }
  if (H.carry === e) H.carry = null;
  if (H.mode && H.mode.e === e) H.mode = null;
  if (e.role && e.id) lose(e);
  else {
    e.lost = 1;
    if (e.id && FOLK.includes(e.id)) story.lost[e.id] = 1;
    // a line that does not come up again
    snd.t({ f: 880, d: 1.6, g: 0.05, body: 1 });
  }
  if (!story.tags.includes(e.name)) story.tags.push(e.name);
  if (e.died) e.died();
}
/** lying there: the clock, the blood, the strap; true while it goes on. Soldiers and the others alike */
export function suffer(e, dt) {
  const w = e.w, held = H.mode && H.mode.e === e, soldier = !!e.role;
  if (w.cot) {
    const c = w.cot;
    e.x = c.x - sin(c.yaw) * 0.98;
    e.z = c.z - cos(c.yaw) * 0.98;
    e.yaw = c.yaw;
    e.y = c.y + 0.33;
    setPose(e, 'lie');
    if (w.foam >= 1 && (w.rest += dt) > H.cot) { w.cot.who = null; e.y = world.ground(e.x, e.z); e.x += cos(c.yaw) * 0.9; e.z -= sin(c.yaw) * 0.9; saved(e); }
  } else e.y = world.ground(e.x, e.z);
  if (H.carry === e) {
    const dx = player.p.x - e.x, dz = player.p.z - e.z, d = hypot(dx, dz), L = 2.25;
    e.yaw += wrap(atan2(dx, dz) - e.yaw) * min(1, dt * 7);
    if (d > L) { e.x += (dx / d) * (d - L); e.z += (dz / d) * (d - L); e.t += (d - L) * 0.5; }
    setPose(e, 'drag');
    if (rand() < dt * 7 && bleeding(w)) fx.decal(...chest(e).filter((_, i) => i !== 1), range(0.4, 0.8), 12, [0.12, 0.008, 0.008]);
  } else if (!w.cot && (e.t >= 1 || !['dieA', 'dieB', 'fall'].includes(e.clip))) setPose(e, 'lie', rand(), e.clip === 'dieB' ? 1 : 0.6);
  if (cine.on || attract) return;
  if (bleeding(w) && rand() < dt * 1.3) bleed(chest(e), 3);
  if (w.wait) return;
  // foam stops the blood; a cot stops the clock
  const slow = w.cot ? 0 : w.k === 'grave' && w.foam >= 1 ? 0.2 : held ? 0.35 : H.carry === e ? 0.7 : now2() < (w.foamed || 0) ? 0.3 : 1;
  if ((w.t -= dt * slow) <= 0) { w.t = 0; gone(e); }
}
let clock = 0;
export const now2 = () => clock;
/** foam on a wound; true when it did something */
export function dress(e, q) {
  const w = e.w;
  if (!w || !bleeding(w)) return false;
  w.foam = min(1, w.foam + q / w.need);
  w.foamed = clock + 0.5;
  if (w.foam < 1) return true;
  snd.t({ f: 520, f2: 780, d: 0.12, g: 0.1, body: 1 });
  if (w.k === 'grave') { w.t = max(w.t, w.max * 0.5); e.dressed && e.dressed(); return true; }
  saved(e);
  return true;
}
export const freeCot = (x, z, r = 1e9) => H.cots.filter((c) => !c.who && hypot(c.x - x, c.z - z) < r).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z))[0];
export function putOn(e, c) {
  e.w.cot = c;
  c.who = e;
  if (H.carry === e) H.carry = null;
  snd.n({ f: 700, f2: 260, d: 0.16, g: 0.24 });
  snd.click(900);
  if (e.laid) e.laid();
}
export function stepFolk(dt) {
  clock += dt;
  const clips = crowds.folk.clips;
  let n = 0;
  for (const e of folk) {
    const c = clips[e.clip];
    e.bl = max(0, e.bl - dt * 4);
    e.fl = max(0, e.fl - dt * 3);
    if (e.clip === 'fall') e.t = min(1, e.t + dt / c.dur);
    else if (e.clip !== 'drag') e.t += (dt / c.dur) * (c.speed ? clamp(hypot(e.vx, e.vz) / c.speed, 0.5, 1.5) : 1);
    if (e.lost) continue;
    if (e.w) { suffer(e, dt); continue; }
    if ((e.called || e.woke > 0) && walkOut(e, dt)) continue;
    if (e.fixed) { if (e.clip !== e.home) setPose(e, e.home); continue; }
    let to = e.go;
    if (e.follow) { const a = n++ * 1.9 + 0.7, r = 1.9 + n * 0.45, x = player.p.x + sin(player.yaw + a) * r, z = player.p.z + cos(player.yaw + a) * r; to = hypot(x - e.x, z - e.z) > (e.mv ? 0.8 : 2.4) ? [x, z] : null; e.mv = !!to; }
    let sp = 0, dx = 0, dz = 0;
    if (to) {
      dx = to[0] - e.x;
      dz = to[1] - e.z;
      const d = hypot(dx, dz);
      sp = min(e.pace || 4.6, e.follow ? d * 2 : 9);
      dx /= d + 0.01;
      dz /= d + 0.01;
      if (d < 0.6 && !e.follow) { e.go = e.path && e.path.length ? e.path.shift() : null; if (!e.go && e.there) { const f = e.there; e.there = null; f(e); } }
    }
    e.vx += (dx * sp - e.vx) * min(1, dt * 7);
    e.vz += (dz * sp - e.vz) * min(1, dt * 7);
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    if (sp > 0.2)
      for (const o of world.circles) { const a = e.x - o[0], b = e.z - o[1], q = hypot(a, b), r = o[2] + 0.35; if (q < r && q > 0.01) { e.x = o[0] + (a / q) * r; e.z = o[1] + (b / q) * r; } }
    if (!e.free) world.clamp(e);
    e.y = e.on ? e.on(e) : world.ground(e.x, e.z);
    const v = hypot(e.vx, e.vz);
    if (v > 0.5) { e.yaw += wrap(atan2(-e.vx, -e.vz) - e.yaw) * min(1, dt * 8); setPose(e, v > 2.6 ? 'run' : 'walk'); }
    else {
      if ((e.look2 = (e.look2 || 0) - dt) < 0) { e.look2 = 0.4; e.fear = 0; foesNear(e.x, e.z, 9, (f) => { if (!f.dead && !f.ice) e.fear = 1; }); }
      if (e.face) e.yaw += wrap(atan2(e.x - e.face[0], e.z - e.face[1]) - e.yaw) * min(1, dt * 5);
      setPose(e, e.fear || (H.shell > 0 && !e.calm) ? 'duck' : e.home);
    }
    e.bpm += ((e.fear ? 138 : v > 2 ? 118 : 82) - e.bpm) * min(1, dt * 0.6);
  }
}
export function drawFolk() {
  for (const e of folk) {
    // the camera sees what is there, and she is not
    if (e.hidden || (H.shoot && e.hollow)) continue;
    e.row = crowds.folk.row(e.clip, e.t);
    crowds.folk.add(e.x, e.y, e.z, e.yaw, 0, 0, e.s, e.row, e.rB, e.bl, e.fl * 0.4, e.mask, -1, 0, e.sd);
  }
}
/** how fast the heart of someone goes; 0 when there is none */
export const pulse = (e) => (e.hollow || e.lost ? 0 : e.called ? 38 : e.w ? (e.w.k === 'heart' ? 0 : e.w.cot ? 74 : 150 - 95 * (1 - e.w.t / e.w.max)) : e.role ? 92 + e.sd * 22 : e.bpm);
