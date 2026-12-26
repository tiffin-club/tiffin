import { Vector3 } from 'three';
import { FOLK, alive, goodEnd, story } from './story.js';
import { cine, film } from '../cine.js';
import { later } from '../gear.js';
import { U } from '../render.js';
import { attract, beatKills, beatT, clearQueue, dropHorde, explodeAt, foes, foesNear, fx, gfx, holdThe, hurtMate, makeSquad, objective, player, quality, queue, radio, resetBeatT, setClip, setGoal, setGoals, ship, showEnd, snd, spawn, squad, tip, wave, world } from '../game.js';
import { H, bleeding, chest, find, folk, freeCot, patients, person, pulse, putOn, resetNames, setPose, wound } from './people.js';
import { hears, lure } from './call.js';
import { L as lamp } from './lamp.js';
import { PROP, prop } from './worlds.js';
import { amount, burst, flecks, lay as foamAt, walls } from './foam.js';

/** Doha's three chapters, beat by beat. */
const { abs, atan2, ceil, cos, exp, hypot, max, min, PI, random: rand, sin } = Math;
const range = (a, b) => a + (b - a) * rand(), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)), mix = (a, b, k) => a + (b - a) * k;
const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const TAGS = {}, hall = { ph: 1 };
export const ghost = () => 'sori';
export const foesLeft = () => { let n = 0; for (const t of foes) if (!t.dead) n++; return n + queue.length; };
const K = (n) => n * quality.crowd;
const near = (p, r) => hypot(player.p.x - p.x, player.p.z - p.z) < r;
const shoot = (list, end) => { if (attract) { if (end) end(); return false; } film(list, end); return true; };
const street = (a, b) => () => [range(-15, 15), range(a, b)];
const busyHands = () => patients().some((e) => !e.w.cot || bleeding(e.w));
const mark = (e, up = 0.6) => { const c = chest(e, up); return v3(...c); };
/** each at the place they are to hold */
const inLine = () => { for (const s of squad) { s.x = s.ox * 1.35; s.z = world.hold + abs(s.oz) * 0.8; } };
/** one of the line goes down where they stand, hurt in the way that is asked */
function fell(k, side) {
  const e = squad.filter((s) => s.hp > 0 && !s.w && !s.id && abs(s.x) < 13).sort((a, b) => (a.x - b.x) * side)[0] || squad.find((s) => s.hp > 0 && !s.w);
  if (!e) return null;
  H.next.push(k);
  e.hp = 1;
  hurtMate(e, 99);
  return e;
}
/** some get past the line, or come through the roof, and for a while only Doha has seen them */
function raid(n, roof) {
  snd.howl(0.5, range(-0.6, 0.6));
  for (let i = 0; i < n; i++) later(i * 0.3, () => {
    const s = rand() < 0.5 ? -1 : 1, x = roof ? range(-9, 9) : s * range(13, 16), z = roof ? range(10, 21) : range(-9, -5), e = spawn('skitter', x, z);
    if (!e) return;
    e.raid = 12;
    if (roof) fallFrom(e, 4.6);
  });
}
function fallFrom(e, y) { Object.assign(e, { st: 'leap', y, vy: 0, air: 0.001 }); setClip(e, 'leap'); fx.dust(e.x, y, e.z, 1.2); }
/** while it goes on somebody falls every so often, never more at once than can be chosen between */
function toll(b, dt, every, most = 2) {
  if ((b.toll = (b.toll ?? every * 0.7) - dt) > 0) return;
  b.toll = every / player.assist;
  if (patients().filter((e) => !e.w.cot && !e.w.wait).length < most) fell(rand() < 0.62 ? 'cut' : 'grave', rand() < 0.5 ? -1 : 1);
}
/** she calls one of the line, and they walk out into the street */
const beckon = (o) => { const e = hears(); return e && lure(e, [clamp(e.x * 0.6 + range(-3, 3), -9, 9), e.z - 23], { woke: (q) => { if (q.id === 'sori') radio.say('n4', { wait: 0.7, keep: 5 }); else radio.say('n3', { wait: 0.4, keep: 4 }); }, ...o }); };
const lampOn = (x, y, z, k) => { U.uFillC.value.setRGB(1, 0.72, 0.5); U.uFill.value.set(x, y, z, k); };

/* ---- who is where when a stand begins ---- */
const SEATS = [['pack', -3, 18.4, 0, 'sit'], ['coat', 3.2, 17.8, PI, 'sit'], ['cold', -2.6, 21, PI, 'sit'], ['vest', 2.6, 21.8, 0, 'sit'], ['rain', -8.4, 23.2, 0.7, 'huddle'], ['plain', 8.9, 23.4, -0.7, 'huddle'], ['pack', 9.8, 23, -1, 'idle'], ['child', -7.6, 23.8, 0.3, 'huddle']];
export function people(ch, b) {
  resetNames();
  H.shell = 0;
  if (ch === 1) {
    makeSquad(9, 0, -5);
    holdThe(-6);
    inLine();
    player.p.set(0, 0, b ? 12 : 16.4);
    player.yaw = 0;
    SEATS.forEach(([look, x, z, yaw, home]) => person({ look, x, z, yaw, home, fixed: home !== 'idle', s: look === 'child' ? 0.72 : range(0.95, 1.03) }));
    person({ id: 'bongim', look: 'cook', x: 5.4, z: 11, yaw: 0.6, home: 'hold' });
    person({ id: 'deoksu', look: 'dock', x: 6.2, z: 18.6, yaw: 0.9, home: 'idle' });
    person({ id: 'haru', look: 'child', x: -0.9, z: 22.6, yaw: 0.2, home: 'huddle', s: 0.72, fixed: 1 });
    // two who were brought in before this began
    for (const [x, z] of [[-10.9, 22], [10.9, 20]]) { const c = H.cots.find((q) => hypot(q.x - x, q.z - z) < 0.5), e = person({ look: 'plain', x, z, home: 'lie', fixed: 1, quiet: 1 }); c.who = e; e.x = c.x - sin(c.yaw) * 0.98; e.z = c.z - cos(c.yaw) * 0.98; e.yaw = c.yaw; e.on = () => 0.33; e.clip = 'lie'; e.y = 0.33; }
    const s = find('sori');
    if (s && !b) { Object.assign(s, { x: -2.3, z: 11.6, yaw: 0.5, y: 0, down: 1, hp: 0, clip: 'lie' }); wound(s, 'quill', { wait: 1 }); }
    if (b > 3) shut(1);
    else if (world.shutter) world.shutter.visible = b < 3;
  }
  if (ch === 2) {
    makeSquad(0, 0, 0);
    const at = [0, -14, -23, -56, -84][b] ?? 0;
    player.p.set(world.cx(at), 0, at);
    player.yaw = 0;
    const h = person({ id: 'haru', look: 'child', x: world.cx(-20) - 2.6, z: -20.4, yaw: 1.1, home: b ? 'idle' : 'lie', s: 0.72, bpm: 104, free: 0 });
    if (b < 2) { h.home = 'lie'; h.clip = 'lie'; h.fixed = 1; h.secret = 1; h.on = () => 0.18; slab(0); }
    else { slab(1); follow(h, at); }
    five(b);
  }
  if (ch === 3) {
    makeSquad(8, 0, 3);
    holdThe(-1);
    inLine();
    player.p.set(0, 0, 6);
    player.yaw = 0;
    ship.position.set(0, 0, 17);
    ship.rotation.set(0, 0, 0);
    ship.ramp.rotation.x = -0.43;
    ship.visible = true;
    H.exit = { x: 0, z: 10.6, has: (e) => { const c = chest(e); return abs(c[0]) < 2.6 && c[2] > 8.6; }, take: (e) => aboard(e) };
    [['cook', 'bongim', -3.4, 9.6, 0.5, 'idle'], ['child', 'haru', 3.1, 8.9, 0.3, 'idle'], ['ina', 'ina', -2.2, 11.8, 0.2, 'hold'], ['dock', 'deoksu', 3.9, 11.2, 0.2, 'idle']].forEach(([look, id, x, z, yaw, home]) => alive(id) && person({ look, id, x, z, yaw, home, s: look === 'child' ? 0.72 : 1, two: id === 'ina' }));
    if (!b) for (const [x, z, y] of [[-8.6, -21, 0.5], [7.4, -27, -0.6], [0.6, -36, 0.1]]) { const e = person({ look: ['rain', 'vest', 'pack'][folk.length % 3], x, z, yaw: y, home: 'lie', out: 1, after: 'idle' }); e.clip = 'lie'; wound(e, 'grave', { t: 95 + abs(z) }); }
  }
}
export const shipAt = (i, make) => (i === 3 ? make(0, 0, 17, 0) : null);
function follow(e, z) { Object.assign(e, { fixed: 0, follow: 1, home: 'idle', secret: 0, on: null, x: world.cx(z + 2), z: z + 2, y: 0, clip: 'idle' }); }
/** up the ramp, counted */
function aboard(e) {
  story.saved++;
  e.w = null;
  e.hp = 100;
  H.count++;
  snd.ui(1);
  radio.say('sv' + (1 + (H.count % 3)), { keep: 3 });
  if (e.role) { Object.assign(e, { down: 0, dead: 0, hp: 190, clip: 'idle' }); return; }
  e.safe = 1;
  e.fixed = 1;
  e.home = 'sit';
  e.free = 1;
  const n = folk.filter((f) => f.seated).length;
  Object.assign(e, { seated: 1, x: (n % 2 ? 1 : -1) * 1.25, z: 14.4 + (n >> 1) * 1.2, yaw: n % 2 ? PI / 2 : -PI / 2, on: () => 1.36, clip: 'sit' });
}

/* ---- the holes that foam shuts ---- */
const blob = (s, k, lump) => { for (let i = 0; i < 4; i++) { const a = i * 2.1 + s.z, r = s.r * (0.25 + 0.5 * k); lump(s.x + (s.nx || 0) * 0.1, s.y + sin(a) * s.r * 0.45 * k, s.z + cos(a) * s.r * 0.6 * k, r, r * 0.8, r, a); } };
/** the gate on the left wall: broken in, or full of foam */
function shut(full) {
  if (world.shutter) world.shutter.visible = false;
  H.spots = [13.1, 14.9, 16.7].map((z) => ({ x: -13.2, y: 1.3, z, r: 1.25, need: 2.1, v: full ? 2.1 : 0, lump(s, k, lump) { for (const y of [0.2, 1.2, 2.2]) { const r = 0.25 + 0.95 * smooth(y * 0.22, 0.5 + y * 0.22, k); if (k > y * 0.22) lump(s.x, y * 0.95 - 0.15, s.z, r * 0.9, r * 0.8, r, y * 3 + s.z); } } }));
  const c = world.circles;
  for (const g of world.gap) { const i = c.indexOf(g); if (i >= 0) c.splice(i, 1); if (full) c.push(g); }
}
/** a piece of the vault on a child's leg */
function slab(up) {
  const x = world.cx(-20) - 2.3, z = -21.6;
  if (!world.slab) world.slab = prop('slab', x, 0.1, z, 0.4);
  world.slab.rotation.z = up ? 0.5 : 0.06;
  world.slab.position.y = up ? 0.75 : 0.22;
  if (up) return;
  const s = { x: x + 0.5, y: 0.45, z: z + 0.3, r: 1.1, need: 4.4, v: 0, lump(q, k, lump) { for (let i = 0; i < 5; i++) { const a = i * 1.26, r = 0.25 + 0.55 * k; lump(x + cos(a) * 0.8, 0.12 + 0.35 * k, z + sin(a) * 0.7, r, r * 0.9, r, a); } } };
  world.under = s;
}
const FIVE = [['ina', -2.4, -60.5, 0.3, 'huddle'], ['vest', -4.6, -63.4, -0.6, 'sit'], ['coat', 1.6, -65.2, 2.6, 'sit'], ['cold', 4.2, -61.5, 1.4, 'huddle'], ['rain', 3.2, -64.6, 2, 'hang']];
function five(b) {
  world.five = FIVE.map(([look, dx, z, yaw, home], i) => {
    const e = person({ look, x: world.cx(z) + dx, z, yaw, home, fixed: 1, two: i === 0, safe: b < 3, id: i === 0 ? 'ina' : undefined, on: () => (home === 'hang' ? 0 : 0.02) });
    if (i === 4) { e.hollow = 1; e.safe = 1; e.name = ''; }
    return e;
  });
  if (b > 3) {
    const h = world.five.pop();
    h.hidden = h.lost = 1;
    world.five.forEach((e, i) => toDoor(e, i, 1));
  }
}
function toDoor(e, i, now) {
  const x = world.cx(-88) + (i - 1.5) * 1.1, z = -89.2 + (i % 2) * 0.6;
  Object.assign(e, { fixed: 0, home: i % 2 ? 'huddle' : 'idle', on: null, y: 0, there: (q) => (q.fixed = 1) });
  if (now) Object.assign(e, { x, z, fixed: 1 });
  else { e.go = [world.cx(-70), -70]; e.path = [[world.cx(-78), -78], [x, z]]; }
}
/** water under pressure: seen before it is heard, and heard before it is shut */
function gush(s, dt) {
  const k = 1 - s.v / s.need;
  if (k <= 0) return;
  for (let i = 0; i < 3 * quality.part * k; i++) fx.p({ x: s.x, y: s.y, z: s.z, vx: s.nx * range(4, 7) * k, vy: range(-0.4, 1.4), vz: range(-0.9, 0.9), size: range(0.05, 0.14), grow: 0.7, life: range(0.3, 0.6), cell: (rand() * 4) | 0, col: [0.5, 0.6, 0.6], a: 0.6, g: 10 });
  if (rand() < dt * 5) { world.ring(s.x + s.nx * 1.4, s.z); snd.n({ type: 'bandpass', f: range(700, 1600), q: 0.6, d: 0.3, a: 0.06, g: 0.22 * k * clamp(1.2 - hypot(s.x - player.p.x, s.z - player.p.z) / 18) }); }
}

/** what stands in a place before anyone arrives */
export const SET = { 1() {}, 2() {}, 3() {} };

/* ---- 1. the shelter ---- */
/** who is still to be seen to; with nobody down, how many are still coming */
const todo = (n) => { const l = patients().filter((e) => !e.w.wait && (!e.w.cot || bleeding(e.w))); objective(l.length ? (l.every((e) => e.w.k === 'grave' && e.w.foam >= 1) ? 'p3' : 'p2') : 'p18', l.length || max(0, ceil(K(n)) - beatKills)); return l.length; };
const clear = (n) => () => { todo(n); return (beatKills >= K(n) * 0.92 || !foesLeft()) && !busyHands(); };
const CH1 = () => [
  {
    in() {
      const s = find('sori');
      objective('p1');
      radio.say('a1', { wait: 0.4 });
      radio.say('a2', { wait: 4.4 });
      shoot([
        { d: 4.2, f: (k) => [[mix(-10, -5.5, k), mix(5.4, 3.2, k), mix(-24, -17, k)], [0, 2.4, 9], 46] },
        { d: 2.6, f: (k) => [[mix(5.4, 4.7, k), 1.5, mix(15.6, 14.9, k)], [-1.5, 0.95, 11.6], 42] },
      ]);
      H.want = () => { const e = find('sori'); return e && e.w ? null : null; };
    },
    up() {
      const s = find('sori');
      if (!cine.on && beatT > 1) tip('#bo');
      if (!s || !s.w) { if (!this.d) { this.d = 1; setGoal(null); resetBeatT(); radio.say('a4', { urgent: 1 }); radio.say('a5', { wait: 2 }); radio.say('a6', { wait: 4 }); } return beatT > 5.5; }
      const pulling = H.mode && H.mode.k === 'quill';
      if (pulling && !this.p) { this.p = 1; radio.say('a3', { urgent: 1 }); }
      return false;
    },
  },
  {
    in() {
      objective('p18');
      radio.say('a7');
      radio.say('a8', { wait: 2.6 });
      wave(66, { over: 24, pow: 0.85, sp: 0.04, at: street(-86, -62) });
    },
    up(dt) {
      if (beatT > 7 && !this.f) { this.f = 1; const e = fell('cut', 1); if (e) this.e = e; }
      if (beatT > 13 && !this.b) { this.b = 1; radio.say('a9'); }
      if (beatT > 13 && beatT < 30) toll(this, dt, 9);
      return beatT > 16 && clear(58)();
    },
  },
  {
    in() {
      setGoal(null);
      radio.say('a10', { urgent: 1, wait: 1.2 });
      radio.say('a11', { wait: 3.4 });
      wave(112, { over: 34, pow: 0.9, sp: 0.07, at: street(-90, -62) });
      wave(5, { over: 14, type: 'sac', at: street(-86, -74) });
      later(1, () => { this.a = fell('grave', -1); this.b = fell('cut', 1); });
    },
    up(dt) {
      if (beatT < 2) return false;
      if (beatT > 13 && !this.r) { this.r = 1; raid(3); radio.say('a20', { urgent: 1 }); }
      if (beatT > 24 && this.r === 1) { this.r = 2; raid(4); }
      if (beatT > 10 && beatT < 36) toll(this, dt, 8, 3);
      const n = todo(98);
      if (H.carry && !this.t) { this.t = 1; const c = freeCot(player.p.x, player.p.z); if (c) setGoal(v3(c.x, 1, c.z)); }
      if (!H.carry && this.t) { this.t = 0; setGoal(null); }
      if (beatT > 13.6) tip('#bl');
      if (beatT > 19) tip('#bg');
      return beatT > 26 && (beatKills >= K(98) || !foesLeft()) && !n;
    },
  },
  {
    // something behind the gate on the left
    in() {
      setGoal(v3(-12.6, 1.8, 14.9));
      radio.say('a12', { urgent: 1 });
      radio.say('a13', { wait: 1.8 });
      wave(52, { over: 26, sp: 0.06, at: street(-90, -66) });
      H.fill = 1;
    },
    up(dt) {
      if (beatT < 3.4) {
        // it bends first
        if ((this.k = (this.k || 0) - dt) < 0) { this.k = 0.75; snd.boom(0.5, -0.6); player.shake = max(player.shake, 0.35); world.shutter.position.x += 0.05; fx.dust(-12.6, 0.2, 14.9, 2); }
        world.shutter.position.y = 0.02 * sin(beatT * 60);
        return false;
      }
      if (!this.o) {
        this.o = 1;
        shut(0);
        snd.boom(1, -0.5);
        player.shake = 0.8;
        for (let i = 0; i < 12; i++) fx.gib('rock', -12.6, range(0.4, 2.6), 14.9 + range(-2, 2), range(3, 9), range(1, 4), range(-2, 2), range(0.6, 1.6));
        for (const s of H.spots) s.done = () => { snd.ui(1); const g = world.gap[H.spots.indexOf(s)]; if (!world.circles.includes(g)) world.circles.push(g); };
        H.want = () => { const s = H.spots.find((q) => q.v < q.need); return s && { x: s.x + 3.4, y: s.y, z: s.z, r: 1.6, fire: 1, lookx: s.x }; };
      }
      toll(this, dt, 12, 1);
      const open = H.spots.filter((s) => s.v < s.need);
      objective('p4', open.length);
      if ((this.c = (this.c || 0) - dt) < 0 && open.length && foesLeft() < K(60)) { this.c = 0.95; const s = open[(rand() * open.length) | 0]; const e = spawn(rand() < 0.1 ? 'sac' : 'skitter', -17.5 - range(0, 2), s.z + range(-0.5, 0.5)); if (e) { e.vx = 5; } }
      setGoal(open.length ? v3(open[0].x + 0.6, 1.6, open[0].z) : null);
      if (open.length) return false;
      H.want = null;
      return !foes.some((e) => !e.dead && world.inside(e)) && !busyHands();
    },
  },
  {
    // the current goes, and what has been waiting up there is heard before it is seen
    in() {
      setGoal(null);
      objective('p17');
      snd.t({ f: 190, f2: 30, d: 1.3, g: 0.4, body: 1 });
      snd.boom(0.4, 0.5);
      radio.say('a21', { urgent: 1, wait: 0.8 });
      radio.say('a22', { wait: 3.4 });
      wave(40, { over: 34, sp: 0.05, at: street(-92, -70) });
      const at = [[-2.5, 18.5], [3.4, 12.2], [-7.5, 14], [7.8, 17.6], [0.4, 21.6], [-4.4, 11.4], [9.4, 21], [-9, 20], [5, 20.4]];
      H.roost = at.map(([x, z], i) => ({ x, y: 4.62, z, yaw: rand() * 6, sd: rand(), t: 9 + i * 4.2, r: 0.8, need: 0.8, v: 0, nx: 0, i }));
      for (const r of H.roost) r.done = () => { H.roost = H.roost.filter((q) => q !== r); const e = spawn('skitter', r.x, r.z); if (e) { e.y = r.y - 0.4; e.goo = 1; e.ice = 9; e.fell = 1; setClip(e, 'idle'); } };
      H.want = () => { const r = H.roost[0]; return r && { x: r.x + 1.2, z: r.z + 1.2, r: 2.2, y: r.y, fire: beatT > 5, lookx: r.x, lookz: r.z, ear: beatT > 2 && beatT < 5 }; };
    },
    up(dt) {
      const k = clamp(beatT * 1.6);
      if (H.roost.length) world.power = beatT < 0.7 ? (sin(beatT * 60) > 0 ? 1 : 0.2) : 0;
      if (beatT > 2) listenTip();
      if (!H.mode) lampOn(player.p.x, 1.5, player.p.z, 0.5 * k);
      H.spots = H.roost;
      for (const r of H.roost.slice()) {
        r.t -= dt;
        if (r.t < 1.2 && !r.w) { r.w = 1; snd.howl(0.35, clamp((r.x - player.p.x) / 9, -1, 1)); }
        if (r.t > 0) continue;
        H.roost = H.roost.filter((q) => q !== r);
        const e = spawn('skitter', r.x, r.z);
        if (e) { e.raid = 14; fallFrom(e, r.y - 0.3); }
      }
      objective('p17', H.roost.length || undefined);
      if (H.roost.length || foes.some((e) => !e.dead && world.inside(e))) { this.e = 0; return false; }
      if (!this.on) { this.on = 1; H.want = null; H.spots = []; world.power = 1; lampOn(0, 0, 0, 0); snd.click(1500); snd.t({ f: 60, f2: 120, d: 0.8, g: 0.2, body: 1 }); radio.say('a23', { wait: 0.8 }); objective('p18'); }
      return (this.e += dt) > 2.6 && !busyHands();
    },
  },
  {
    in() {
      const e = find('deoksu');
      setGoal(null);
      H.shell = 9;
      radio.say('a16', { urgent: 1 });
      wave(86, { over: 30, sp: 0.08, at: street(-92, -66) });
      later(3.2, () => { snd.boom(1, 0.4); U.uFlash.value = 1; player.shake = 1; for (let i = 0; i < 5; i++) later(i * 0.6, () => { snd.boom(0.7, range(-0.8, 0.8)); player.shake = 0.6; fx.dust(range(-9, 9), 4.6, range(9, 23), 2.4); }); });
      later(4.4, () => {
        if (!e || e.lost) return;
        setPose(e, 'fall');
        wound(e, 'heart', { t: 26 });
        e.after = 'sit';
        radio.say('a14', { urgent: 1 });
        radio.say('a15', { wait: 2 });
        objective('p5');
      });
    },
    up(dt) {
      const e = find('deoksu');
      if (beatT > 15 && !this.r) { this.r = 1; raid(4, 1); }
      if (beatT > 12 && beatT < 32) toll(this, dt, 9);
      if (beatT > 6 && e && !e.w && (this.q = (this.q || 0) + dt) > 3 && !this.n) { this.n = 1; beckon(); }
      if (beatT < 6) return false;
      if (H.mode || !e || !e.w) setGoal(null);
      if (e && e.w && !e.lost) return false;
      todo(74);
      return beatT > 20 && this.n && (beatKills >= K(74) || !foesLeft()) && !busyHands() && !squad.some((q) => q.called);
    },
  },
  {
    in() {
      objective('p18');
      snd.roar(1);
      wave(1, { over: 0.4, type: 'brute', at: () => [2, -70] });
      wave(118, { over: 32, sp: 0.07, at: street(-94, -64) });
      later(3, () => tip('#bs'));
      later(9, () => fell('grave', -1));
      later(11, () => fell('cut', 1));
      later(16, () => raid(4));
    },
    up(dt) { if (beatT > 15 && beatT < 50) toll(this, dt, 8, 3); const big = foes.some((e) => !e.dead && e.type === 'brute'); todo(104); return beatT > 22 && !big && (beatKills >= K(104) || !foesLeft()) && !busyHands(); },
  },
  {
    // the floor
    in() {
      clearQueue();
      dropHorde(1);
      H.carry = null;
      objective('p6');
      const e = find('haru');
      e.fixed = 1;
      e.home = 'idle';
      setPose(e, 'idle');
      e.x = 0.2;
      e.z = 21.2;
      radio.say('a17', { wait: 0.3 });
      setGoal(v3(e.x, 1.4, e.z));
      H.want = () => ({ x: e.x, z: e.z, r: 1.6 });
    },
    up() {
      const e = find('haru');
      if (!this.s && (near(e, 3.4) || beatT > 26)) {
        this.s = 1;
        setGoal(null);
        resetBeatT();
        H.want = null;
        radio.say('a18', { urgent: 1 });
        for (let i = 0; i < 4; i++) later(i * 0.35, () => { snd.boom(0.3 + i * 0.14); player.shake = 0.3 + i * 0.16; fx.dust(e.x + range(-1.5, 1.5), 0, e.z + range(-1.5, 1.5), 2); });
        later(1.7, () => {
          snd.boom(1);
          player.shake = 1.2;
          for (let i = 0; i < 16; i++) fx.gib('rock', e.x + range(-2, 2), 0.2, e.z + range(-2, 2), range(-3, 3), range(1, 5), range(-3, 3), range(0.8, 2));
          fx.dust(e.x, 0.4, e.z, 5);
          e.on = () => -min(9, (this.f = (this.f || 0) + 0.09) ** 2);
          radio.say('a19', { urgent: 1 });
          this.d = 1;
        });
        shoot([{ d: 1.7, f: (k) => [[2.6, 1.5, 18.6 + k * 0.3], [e.x, 0.8, e.z], 48] }, { d: 1.9, f: (k) => [[mix(1.2, 0.6, k), mix(1.6, -2.4, k * k), 19.6 + k], [e.x, mix(0.4, -6, k * k), e.z], 60, k * 0.5] }]);
      }
      if (this.d) gfx.u.fade.value = clamp((beatT - 2.6) * 1.2);
      return this.d && beatT > 3.6 ? 'next' : false;
    },
  },
];

/* ---- 2. under the water ---- */
const listenTip = () => tip('#ba');
const CH2 = () => [
  {
    in() {
      objective('p7');
      radio.say('b1', { wait: 3.4 });
      const x = world.cx(0);
      world.lampK = 0;
      later(1.4, () => { world.lampK = 1; snd.click(1500); });
      shoot([{ d: 2.8, f: (k) => [[x + 0.5, mix(0.75, 1.5, smooth(0.3, 1, k)), 2.4], [x, mix(1.6, 1.3, k), -9], 58, mix(0.35, 0, smooth(0.2, 1, k))] }]);
      H.want = () => { const e = find('haru'); return { x: e.x + 1.4, z: e.z + 1.8, r: 2, ear: beatT > 3 && beatT < 6 }; };
      wave(8, { over: 16, at: () => [world.cx(-34), -34] });
    },
    up() {
      const e = find('haru');
      if (beatT > 3.5) listenTip();
      if (H.ear > 0.8 && !this.h) { this.h = 1; radio.say('b2', { urgent: 1 }); }
      return near(e, 4.2);
    },
  },
  {
    in() {
      const e = find('haru');
      objective('p8');
      radio.say('b3', { wait: 0.4 });
      radio.say('b4', { wait: 2.4 });
      H.spots = [world.under];
      setGoal(v3(world.under.x, 0.9, world.under.z));
      H.want = () => ({ x: world.under.x + 1.8, y: 0.45, z: world.under.z + 1.8, r: 2.4, fire: 1, lookx: world.under.x, lookz: world.under.z });
      world.under.done = () => {
        this.d = 1;
        H.want = null;
        setGoal(null);
        snd.boom(0.35);
        fx.dust(world.under.x, 0.5, world.under.z, 2);
        resetBeatT();
        e.on = null;
        e.fixed = 0;
        e.secret = 0;
        e.home = 'idle';
        e.go = [player.p.x, player.p.z];
        e.follow = 1;
        story.saved++;
      };
    },
    up() {
      const k = smooth(0, 1, world.under.v / world.under.need);
      world.slab.rotation.z = mix(0.06, 0.5, k);
      world.slab.position.y = mix(0.22, 0.75, k);
      if (!this.d && beatT > 4 && !this.w) { this.w = 1; wave(18, { over: 13, at: () => { const z = rand() < 0.5 ? -34 : -4; return [world.cx(z) + range(-1, 1), z]; } }); radio.say('b15', { urgent: 1 }); }
      return this.d && beatT > 2.4 && (beatT > 16 || !foes.some((e) => !e.dead && !e.ice && near(e, 9)));
    },
  },
  {
    in() {
      objective('p10', 3);
      radio.say('b5', { wait: 0.6 });
      radio.say('b6', { wait: 3.4 });
      H.spots = [[-34, 1], [-40.5, -1], [-46, 1]].map(([z, s]) => ({ x: world.cx(z) + s * (world.half(z) - 0.35), y: 1.25, z, r: 0.5, need: 1.7, v: 0, nx: -s, lump: blob }));
      H.want = () => { const s = H.spots.find((q) => q.v < q.need); return s ? { x: s.x + s.nx * 2.4, y: s.y, z: s.z + 0.8, r: 1.5, fire: 1, lookx: s.x, lookz: s.z } : { x: world.cx(-57), z: -57, r: 2 }; };
      wave(22, { over: 34, at: () => { const z = min(-30, player.p.z - range(12, 20)); return [world.cx(z) + range(-1, 1), z]; } });
      // one that lies under the water: it has a heart, of a sort
      later(0.5, () => { spawn('lurk', world.cx(-43), -43); spawn('lurk', world.cx(-52), -52); });
      this.r = 0;
    },
    up(dt) {
      const open = H.spots.filter((s) => s.v < s.need);
      for (const s of H.spots) gush(s, dt);
      this.r = clamp(this.r + dt * (open.length ? 0.012 * open.length : -0.05), 0, 1);
      world.rise(0.42 + this.r * 0.62);
      objective(open.length ? 'p10' : 'p9', open.length || undefined);
      setGoal(open.length ? v3(open[0].x + open[0].nx * 0.4, 1.7, open[0].z) : v3(world.cx(-56), 1.6, -56));
      if (player.p.z < -30 && !this.n) { this.n = 1; radio.say('b7', { wait: 0.4 }); radio.say('b8', { wait: 3.4 }); radio.say('b9', { wait: 5.6 }); }
      // the water has stopped, and it is quiet enough for a child to hear his mother
      const h = find('haru');
      if (!open.length && !this.q && !H.mode && h && !h.lost && !h.w) {
        this.q = 1;
        h.follow = 0;
        h.go = null;
        const z = Math.min(player.p.z, -44) - 5;
        if (hypot(h.x - player.p.x, h.z - player.p.z) > 7) Object.assign(h, { x: player.p.x + 0.8, z: player.p.z + 1 });
        lure(h, [world.cx(z - 12), z - 12], { line: 'b17', max: 999, home: 1, woke: () => { this.w = 1; h.follow = 1; radio.say('n3', { urgent: 1, keep: 5 }); radio.say('b18', { wait: 1.9, keep: 8 }); } });
      }
      const wait = this.q && !this.w;
      if (h && h.called) { H.want = () => ({ x: h.x, z: h.z + 3, r: 2.6 }); setGoal(v3(h.x, 1.5, h.z)); }
      else if (this.w === 1) { this.w = 2; H.want = () => ({ x: world.cx(-57), z: -57, r: 2 }); }
      H.far = open.length || wait ? -51 : -1e9;
      player.p.z = max(player.p.z, H.far);
      return !open.length && !wait && player.p.z < -53.5;
    },
  },
  {
    // five of them, and four hearts and a small one
    in() {
      setGoal(null);
      H.spots = [];
      world.rise(0.42);
      objective('p11');
      radio.say('b10', { urgent: 1 });
      radio.say('b11', { wait: 3 });
      H.asked = world.five;
      world.five.forEach((e) => (e.safe = e.hollow));
      this.h = world.five[4];
      H.want = () => (this.k ? null : { x: this.h.x + 0.6, y: 1.3, z: this.h.z + 3, r: 1.4, fire: beatT > 9, flash: beatT > 5.4 && !this.y, ear: beatT > 2 && beatT < 5, lookx: this.h.x, lookz: this.h.z });
      H.judge = (e) => {
        if (this.k) return;
        if (!e.hollow) { this.x = (this.x || 0) + 1; if (this.x === 1) return radio.say('b12', { urgent: 1 }); }
        this.k = 1;
        H.asked = null;
        resetBeatT();
        const h = this.h;
        snd.wail(0.9, 0, 0.6);
        flecks(h.x, 1.2, h.z, 20, 4);
        fx.blood(h.x, 1.2, h.z, 0, 1, 0, 2.4, [0.05, 0.05, 0.02]);
        h.hidden = h.lost = 1;
        // wrongly asked, it has time to reach someone
        if (!e.hollow) { const v = world.five[2]; if (v && !v.w) { wound(v, 'cut'); setPose(v, 'fall'); } }
        const l = spawn('lurk', h.x, h.z);
        if (l) { l.goo = e.hollow ? 0.7 : 0; }
        for (let i = 0; i < 5; i++) spawn('skitter', h.x + range(-1.5, 1.5), h.z + range(-1.5, 1.5), { emerge: 1 });
      };
    },
    up() {
      if (beatT > 4) listenTip();
      // the camera saw four
      if (H.film !== lamp.shots) { H.film = lamp.shots; if (!this.k && lamp.hollow) { this.y = 1; radio.say('b19', { wait: 1.1, keep: 6 }); } }
      if (!this.k && beatT > 34) H.judge(world.five[2]);
      return this.k && beatT > 4 && !foes.some((e) => !e.dead && e.st !== 'bur' && hypot(e.x - player.p.x, e.z - player.p.z) < 16) && !busyHands();
    },
  },
  {
    in() {
      H.asked = null;
      H.spots = [];
      objective('p12');
      radio.say('b13', { wait: 1 });
      radio.say('b14', { wait: 5 });
      world.five = world.five.filter((e) => !e.hollow);
      world.five.forEach((e, i) => { if (!e.fixed || e.z > -80) toDoor(e, i); });
      const h = find('haru');
      if (h) { h.follow = 0; h.fixed = 0; h.go = [world.cx(-70), -70]; h.path = [[world.cx(-80), -80], [world.cx(-88), -87.6]]; h.home = 'huddle'; }
      setGoal(v3(world.cx(-88), 1.8, -87));
      this.t = 38;
      this.c = 3;
      H.want = () => ({ x: world.cx(-83), z: -83, r: 1.8, y: 0.2, lookx: world.cx(-78), lookz: -78, fire: walls().length < 14 && H.tank > 0.3 });
    },
    up(dt) {
      const at = player.p.z < -78;
      if (!this.s) { if (!at) return false; this.s = 1; setGoal(null); }
      this.t -= dt;
      objective('p12', ceil(max(0, this.t)));
      // what is left of the door on their side
      if (rand() < dt * 22) fx.p({ x: world.cx(-91) + range(-0.1, 0.1) + mix(-1, 1, 1 - this.t / 38), y: range(1.6, 1.8), z: -90.6, vx: range(-2, 2), vy: range(0, 3), vz: range(1, 4), size: 0.03, life: 0.5, cell: 15, col: [5, 2.2, 0.5], add: 1, a: 1, g: 9, stretch: 1 });
      if ((this.c -= dt) < 0 && this.t > 2 && foesLeft() < K(36) * player.assist) { this.c = 0.68 / player.assist; const z = -60 + range(-3, 5); spawn(rand() < 0.1 ? 'spitter' : rand() < 0.08 ? 'sac' : 'skitter', world.cx(z) + range(-2.4, 2.4), z); }
      if (this.t < 24 && !this.l) { this.l = 1; spawn('lurk', world.cx(-80) + 1, -80); }
      if (this.t > 0) return false;
      if (!this.o) {
        this.o = 1;
        resetBeatT();
        radio.say('b16', { urgent: 1 });
        snd.boom(0.9);
        clearQueue();
        dropHorde(1);
        story.saved += world.five.filter((e) => !e.lost).length;
        const x = world.cx(-91);
        shoot([{ d: 3.6, f: (k) => { world.door.rotation.x = -1.2 * smooth(0.05, 0.3, k); lampOn(x, 1.8, -92.5, 8 * smooth(0.05, 0.3, k)); return [[x + 0.8, 1.2, -84.5], [x, 1.5, -91], 46]; } }]);
      }
      return beatT > 3.8 ? 'next' : false;
    },
  },
];

/* ---- 3. the last ship ---- */
const HOLE = [2.35, 2.1, 14.8];
const CH3 = () => [
  {
    in() {
      objective('p13', 3);
      radio.say('c1', { wait: 0.6 });
      radio.say('c2', { wait: 4.6 });
      radio.say('c3', { wait: 7 });
      shoot([
        { d: 4.4, f: (k) => [[mix(-12, -8, k), mix(8, 5.4, k), mix(33, 29, k)], [0, 3.2, 4], 50] },
        { d: 2.8, f: (k) => [[mix(3.4, 2.4, k), 1.7, 12.4], [-0.5, 1.5, 2], 48] },
      ]);
      wave(84, { over: 36, sp: 0.07, at: street(-96, -70) });
      this.c = 6;
    },
    up(dt) {
      const out = folk.filter((e) => e.out && e.w);
      objective('p13', out.length);
      setGoal(H.carry ? v3(0, 1.6, 11) : null);
      if ((this.c -= dt) < 0 && !cine.on && beatT < 110 && foesLeft() < K(56)) { this.c = 1.5; for (let i = 0; i < 4; i++) spawn(rand() < 0.08 ? 'spitter' : rand() < 0.08 ? 'sac' : 'skitter', range(-15, 15), range(-88, -66)); }
      if (beatT > 24 && !this.f) { this.f = 1; wave(8, { over: 6, type: 'flyer', at: () => [range(-24, 24), -60] }); }
      // the line stops falling, so that nobody is kept from going out for them
      if (beatT > 20 && beatT < 70) toll(this, dt, 16, 3);
      sunrise(beatT / 420);
      if (beatT > 34 && !this.n && !H.carry) { this.n = 1; beckon(); }
      return beatT > 10 && !out.length && !busyHands();
    },
  },
  {
    in() {
      setGoal(null);
      radio.say('c4', { urgent: 1 });
      objective('p16');
      snd.roar(1);
      wave(2, { over: 5, type: 'brute', at: () => [range(-6, 6), -72] });
      wave(104, { over: 30, sp: 0.06, at: street(-96, -70) });
      later(4, () => tip('#bs'));
      later(8, () => fell('cut', 1));
      later(14, () => raid(4));
      later(24, () => raid(4));
      later(19, () => beckon({ line: '' }));
    },
    up(dt) { if (beatT > 13 && beatT < 44) toll(this, dt, 9, 3); const big = foes.some((e) => !e.dead && e.type === 'brute'); todo(92); return beatT > 18 && !big && (beatKills >= K(92) || !foesLeft()) && !busyHands(); },
  },
  {
    // one canister, two hands
    in() {
      objective('p14');
      const s = find('sori') || squad.find((e) => e.hp > 0) || null;
      this.e = s;
      story.choice = '';
      snd.boom(1);
      player.shake = 1;
      explodeAt(4.5, 2.2, 13, 5, 0, { k: 1.2 });
      if (s) {
        Object.assign(s, { x: -6.4, z: 3.6, y: 0, yaw: 0.4, vx: 0, vz: 0, hp: 0, down: 1, clip: 'dieA', t: 0, keep: 1 });
        // her clock runs on through the hull: both can be had, by quick hands
        wound(s, 'heart', { t: 32 });
      }
      radio.say('c5', { urgent: 1, wait: 0.4 });
      radio.say('c6', { wait: 3 });
      radio.say('c7', { wait: 5.4 });
      this.s = { x: HOLE[0] + 0.5, y: HOLE[1], z: HOLE[2], r: 0.75, need: 8, v: 0, nx: 1, lump: blob, done: () => { story.choice = 'ship'; } };
      H.spots = [this.s];
      this.t = 34;
      setGoals([{ p: v3(HOLE[0] + 0.8, 2.5, HOLE[2]), key: 'ship' }]);
      H.want = () => (auto.choice === 'heart' ? { x: s.x, z: s.z, r: 1 } : { x: this.s.x + 2.6, y: this.s.y, z: this.s.z, r: 1.6, fire: 1, first: 1, lookx: this.s.x });
      if (s) s.back = () => { this.b = 1; };
      wave(44, { over: 26, sp: 0.06, at: street(-96, -70) });
    },
    up(dt) {
      this.t -= dt;
      objective('p14', ceil(max(0, this.t)));
      const k = 1 - this.s.v / this.s.need;
      if (k > 0 && rand() < dt * 26) fx.p({ x: HOLE[0] + 0.3, y: HOLE[1], z: HOLE[2], vx: range(2, 5), vy: range(0, 2), vz: range(-1, 1), size: range(0.2, 0.5), grow: 2, life: 0.9, cell: (rand() * 4) | 0, col: rand() < 0.35 ? [2.6, 1, 0.25] : [0.10, 0.10, 0.11], a: 0.7, drag: 1 });
      if (this.e && this.e.w) this.e.w.t = max(6, this.e.w.t);
      if (this.b) { story.choice = 'heart'; return true; }
      if (story.choice === 'ship') return true;
      if (this.t <= 0) { story.choice = 'heart'; return true; }
    },
  },
  {
    in() {
      const good = goodEnd(), s = (this.e = find('sori') || squad.find((e) => e.w && e.w.k === 'heart'));
      setGoals([]);
      H.want = null;
      H.exit = null;
      clearQueue();
      if (good) {
        // away, with everyone in it
        for (const e of folk) if (!e.lost && hypot(e.x, e.z - 13) < 9 && e.id !== 'haru') { e.seated = 1; e.hidden = 1; }
        story.ships = 1;
        radio.say('c8', { urgent: 1, wait: 1.4 });
        ship.up = 0.01;
        shoot([{ d: 4.4, f: (k) => [[mix(-9, -7.4, k), 1.4, 4.4], [0, 3 + ship.position.y, 17 + ship.position.z - 17], 54] }]);
      } else {
        ship.up = 0.01;
        ship.doom = 1;
        radio.say('c9', { urgent: 1, wait: 3.4 });
        shoot([{ d: 4.8, f: (k) => [[mix(-10, -8.6, k), 1.5, 3.4], [0, 3 + ship.position.y, ship.position.z], 54] }]);
        later(2.9, () => { for (let n = 0; n < 4; n++) later(n * 0.2, () => explodeAt(ship.position.x + range(-2, 2), ship.position.y + range(1, 4), ship.position.z + range(-2, 2), 6, 0, { k: 1.7 })); ship.fall = 1; });
      }
      dropHorde(0.7);
      if (s && s.w) { s.w.t = max(good ? 9 : 22, s.w.t); s.keep = 0; s.w.press = min(s.w.press, 0.3); objective('p15'); }
      this.g = good;
    },
    up(dt) {
      fly(dt);
      const s = this.e;
      if (cine.on) return false;
      if (s && s.w && !s.lost) {
        objective('p15');
        if (!this.c) { this.c = 1; resetBeatT(); radio.say('c15', { urgent: 1 }); }
        sunrise(0.2 + beatT / 60);
        return false;
      }
      setGoal(null);
      return true;
    },
  },
  {
    in() {
      clearQueue();
      dropHorde(1);
      H.want = null;
      const s = find('sori'), up = s && !s.lost && s.hp > 0;
      objective('p7');
      let w = 1;
      if (up) { radio.say('c10', { wait: w, keep: 30 }); radio.say('c11', { wait: w + 2.2, keep: 30 }); w += 4.6; }
      const h = find('haru');
      if (h && !h.lost) { h.go = [player.p.x + 1.4, player.p.z + 1.6]; radio.say('c12', { wait: w, keep: 30 }); w += 2.4; }
      radio.say('c13', { wait: w, any: 1, keep: 30 });
      radio.say('c14', { wait: w + 4, any: 1, keep: 30 });
      this.t = w + 8.5;
      later(w + 2.6, () => {
        const p = player.p.clone();
        shoot([{ d: 6.2, f: (k) => [[p.x - 2.6 + k * 0.7, 1.5, p.z + 3.2], [p.x + 0.4, 1.5, p.z - 6], 46] }]);
      });
    },
    up(dt) {
      fly(dt);
      sunrise(0.35 + beatT / 16);
      if (beatT > this.t && !cine.on) return (showEnd(goodEnd()), 'end');
    },
  },
];
export const auto = { choice: 'ship' };
/** the ship on its way up, or not */
function fly(dt) {
  if (!ship.up || !ship.visible) return;
  ship.up += dt;
  ship.ramp.rotation.x = mix(-0.43, PI / 2 * 0.96, smooth(0, 1.6, ship.up));
  ship.position.y += dt * min(13, ship.up * 3.4);
  ship.position.z += dt * max(0, ship.up - 2) * 4;
  if (ship.up < 4) for (let i = 0; i < 2; i++) { const o = range(0, 6.3); fx.p({ x: cos(o) * 5, y: 0.3, z: 17 + sin(o) * 6, vx: cos(o) * 15, vz: sin(o) * 15, vy: range(0, 2), size: 2, grow: 4, life: 1.1, cell: (rand() * 4) | 0, col: world.dust, a: 0.5, drag: 2, soft: 1 }); }
  if (rand() < 0.4 && ship.up < 9) snd.n({ f: 190, d: 0.3, g: 0.2 * exp(-ship.up / 5) });
  if (ship.fall) {
    ship.fallV = (ship.fallV || 4) - 13 * dt;
    ship.position.y += (ship.fallV - min(13, ship.up * 3.4)) * dt;
    ship.rotation.z += dt * 0.4;
    if (rand() < dt * 26) fx.p({ x: ship.position.x + range(-2, 2), y: ship.position.y + 2, z: ship.position.z, vy: 2, size: 2.2, grow: 4, life: 2.4, cell: (rand() * 4) | 0, col: rand() < 0.3 ? [2.4, 0.9, 0.2] : [0.05, 0.05, 0.055], a: 0.7, drag: 0.6 });
    if (ship.position.y < -1) { ship.visible = false; for (let k = 0; k < 5; k++) explodeAt(ship.position.x + range(-5, 5), 1, ship.position.z + range(-4, 4), 6, 0, { k: 2 }); U.uFlash.value = 0.8; player.shake = 1; }
  }
  if (ship.up > 14) ship.visible = false;
}
/** the light comes up while they are at it */
function sunrise(k) {
  k = clamp(k);
  if (!world.sun || k < (world.sunK || 0)) return;
  world.sunK = k;
  world.sun.intensity = 3.1 * (1 + 0.55 * k);
  world.grade.exp = 1.06 + 0.12 * k;
}
export const CHAPTERS = { 1: CH1, 2: CH2, 3: CH3, seat() {} };
