import { CircleGeometry, Color, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, Quaternion, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { loadBin } from './crowd.js';
import { Gait, Leg } from './legs.js';
import { boneGeo, loadCNO, ormMat } from './world.js';
import { explodeAt, foes, foesNear, fx, hurtFoe, hurtPlayer, input, now, panOf, player, quality, radio, raycast, ship, snd, squad, tip, world, cam, attract, hurtNest } from './game.js';
import { boss, hurtQueen } from './queen.js';
import { story } from './story.js';
import { TAGS } from './chapters.js';
import { pick } from './text.js';

/** The machines and what lies about: things that can be stood behind, used, mended, ridden, lost. */
const { abs, atan2, cos, exp, hypot, max, min, PI, random: rand, sin } = Math;
const range = (a, b) => a + (b - a) * rand(), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), A = v3(), B = v3(), M = new Matrix4(), E = new Euler(), I = new Matrix4();
export const PART = { walker: 0, thigh: 1, shin: 2, foot: 3, cannon: 4, howitzer: 5, barrel: 6, bot: 7, arm: 8, wall: 9, rubble: 10, flak: 11, flakHead: 12, mast: 13, pod: 14, rack: 15, ammo: 16, gen: 17, drum: 18, mine: 19, flag: 20, grave: 21 };
/** what the enemy can go for, and what can be shot */
export let forts = [], props = [];
export let ride = null;
let bin, mat, J, geos = {}, legsW;
export async function loadGear() {
  bin = await loadBin('gear');
  mat = ormMat(await loadCNO('gear'), { metal: 0.35, glow: 4 });
  J = bin.J;
  legsW = J.hips.map((h) => { const o = h[0] < 0 ? -1 : 1, z = h[2] < 0 ? -1 : 1; return new Leg(h, [h[0] + o * 1.05, h[1] + 1.05, h[2] + z * 0.92], [h[0] + o * 1.35, h[1] - 1.05, h[2] + z * 1.2], [h[0] + o * 1.35, h[1] - 1.35, h[2] + z * 1.2]); });
}
const geo = (k) => geos[k] || (geos[k] = boneGeo(bin, quality.lodBias ? 1 : 0, [PART[k]]));
export function part(k, x = 0, y = 0, z = 0, yaw = 0, into = world.group) {
  const m = new Mesh(geo(k), mat);
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.castShadow = m.receiveShadow = true;
  into.add(m);
  return m;
}
const block = (o, x, z, r, low) => { const c = [x, z, r, low]; world.circles.push(c); (o.c = o.c || []).push(c); };
const unblock = (o) => { for (const c of o.c || []) { const i = world.circles.indexOf(c); if (i >= 0) world.circles.splice(i, 1); } o.c = []; };
/** a new place: nothing of the last one is left */
export function clearGear() {
  forts = [];
  props = [];
  ride = null;
  supply = null;
}
/** after a death: what stood when the stand began, stands again */
export function mendAll() {
  for (const f of forts) { f.hp = f.max; if (f.down) raise(f); f.cd = 1; }
  props = props.filter((p) => !p.gone);
  if (supply && supply.m && supply.m.parent) supply.m.parent.remove(supply.m);
  supply = null;
}
const HP = { wall: 760, flak: 420, howitzer: 900, gen: 340 };
export function place(kind, x, z, yaw = 0) {
  const y = world.ground(x, z), o = { fort: 1, kind, x, y, z, yaw, r: 1, hp: HP[kind], max: HP[kind], cd: range(0.5, 1.5), fl: 0 };
  o.m = part(kind, x, y, z, yaw);
  const s = sin(yaw), c = cos(yaw);
  if (kind === 'wall') for (const k of [-1.65, 0, 1.65]) block(o, x + c * k, z - s * k, 0.95, 1);
  if (kind === 'flak') { o.head = part('flakHead', 0, 0.92, 0, 0, o.m); o.lure = 1.25; o.hy = yaw; block(o, x, z, 0.9); }
  if (kind === 'howitzer') { o.head = part('barrel', 0, 1.72, -0.02, 0, o.m); o.lure = 1; o.r = 1.7; o.el = 0.5; block(o, x, z, 1.7); }
  if (kind === 'gen') { o.lure = 1.5; block(o, x, z, 1); }
  forts.push(o);
  return o;
}
function raise(f) {
  f.down = 0;
  f.hp = max(f.hp, f.max * 0.5);
  if (f.kind === 'wall') { f.m.geometry = geo('wall'); const s = sin(f.yaw), c = cos(f.yaw); unblock(f); for (const k of [-1.65, 0, 1.65]) block(f, f.x + c * k, f.z - s * k, 0.95, 1); }
  else { f.m.rotation.z = 0; f.m.position.y = f.y; }
  snd.ui(1);
}
export function hurtFort(f, dmg) {
  if (f.down) return;
  f.hp -= dmg;
  f.fl = 1;
  if (f.hp > 0) return;
  f.hp = 0;
  f.down = 1;
  const p = panOf(f.x, f.z);
  if (f.kind === 'wall') {
    f.m.geometry = geo('rubble');
    unblock(f);
    for (let i = 0; i < 9; i++) fx.gib('rock', f.x + range(-2, 2), f.y + 0.8, f.z, range(-5, 5), range(2, 7), range(-5, 5), range(0.8, 2));
    fx.dust(f.x, f.y, f.z, 4, world.dust);
    snd.boom(0.3 + 0.4 * p.k, p.p);
  } else {
    f.m.rotation.z = 0.24;
    f.m.position.y = f.y - 0.15;
    explodeAt(f.x, f.y + 1, f.z, 4, 60, { k: 0.9 });
  }
}
/** what can be used, set off or found */
export function lay(kind, x, z, yaw = 0, o = {}) {
  const y = world.ground(x, z), p = { kind, x, y, z, hp: 26, r: 0.55, cd: 0, ...o };
  p.m = part(kind, x, y, z, yaw);
  if (kind === 'drum') { p.shoot = 1; p.cy = 0.5; p.c = null; block(p, x, z, 0.35); }
  if (kind === 'ammo' || kind === 'rack') p.use = 1;
  if (kind === 'pod') block(p, x, z, 0.9);
  if (kind === 'mast') block(p, x, z, 0.6);
  props.push(p);
  return p;
}
export const lamp = (x, y, z, r = 0.09, col = [0.6, 3.2, 4]) => { const m = new Mesh(new SphereGeometry(r, 12, 8), new MeshBasicMaterial({ color: new Color(...col), fog: false })); m.position.set(x, y, z); world.group.add(m); return m; };
export function burst(p) {
  if (p.gone) return;
  p.gone = 1;
  unblock(p);
  world.group.remove(p.m);
  explodeAt(p.x, p.y + 0.5, p.z, 7, 240, { k: 1.1, pl: p.pl });
  if (hypot(player.p.x - p.x, player.p.z - p.z) < 5) hurtPlayer(34, p.x, p.z);
}
export function shotProp(p, dmg) {
  p.pl = 1;
  if ((p.hp -= dmg) <= 0) burst(p);
}
/** a blast reaches what is lying near it */
export function blastGear(x, z, r) {
  for (const p of props) if (!p.gone && (p.kind === 'drum' || p.kind === 'mine') && hypot(p.x - x, p.z - z) < r) { p.hp = 0; p.lit = p.lit || 0.12 + rand() * 0.15; }
}
const thick = (x, z, r) => { let n = 0; for (const f of foes) if (!f.dead && !f.wait && f.st !== 'bur' && abs(f.x - x) < r && abs(f.z - z) < r) n++; return n; };

/** a mounted gun sheds its heat between bursts, hardly at all under fire: kept on the trigger it locks, for a moment */
function cool(r, dt) {
  r.heat = max(0, r.heat - dt * (r.over ? 0.75 : player.last > 0.25 ? 0.5 : 0.05));
  if (r.heat <= 0) r.over = 0;
}
export function updateGear(dt) {
  if (ride && ride.kind === 'door') cool(ride, dt);
  for (const f of forts) {
    f.fl = max(0, f.fl - dt * 6);
    if (f.down) continue;
    f.cd -= dt;
    if (f.kind === 'flak') flak(f, dt);
    if (f.kind === 'howitzer') howitzer(f, dt);
    if (f.kind === 'gen' && rand() < dt * 5) fx.p({ x: f.x, y: f.y + 1.3, z: f.z, vy: 0.9, size: 0.12, grow: 0.7, life: 1, cell: (rand() * 4) | 0, col: [0.25, 0.25, 0.26], a: 0.16, drag: 1 });
  }
  for (const p of props) {
    if (p.gone) continue;
    if (p.lit && (p.lit -= dt) <= 0) { burst(p); continue; }
    const d = hypot(player.p.x - p.x, player.p.z - p.z);
    if (p.kind === 'mine') {
      if (!(p.cd -= dt) || p.cd < 0) { p.cd = 0.12; foesNear(p.x, p.z, 2, (e) => { if (!e.dead && e.type !== 'flyer' && !p.lit) { p.lit = 0.1; snd.click(1800); } }); }
    } else if (p.use && (p.cd -= dt) < 0 && d < 1.9 && !ride) {
      if (p.kind === 'ammo' && (player.ammo < player.mag * 0.6 || player.gr < 0.5)) { p.cd = 14; player.ammo = player.mag; player.rel = 0; player.gr = 1; snd.click(900); snd.ui(1); }
      if (p.kind === 'rack' && (player.hp < 120 || player.tired > 0)) { p.cd = 26; player.hp = min(200, player.hp + 90); player.tired = 0; player.foam = 0.6; snd.foam(1, 0); snd.ui(1); }
    } else if (p.tag && d < 2.2 && !attract) {
      const id = p.tag;
      p.tag = 0;
      if (!story.tags.includes(id)) story.tags.push(id);
      snd.click(2400);
      snd.ui(1);
      radio.note(pick(TAGS[id][0]), pick(TAGS[id][1]));
    }
  }
  if (bot) updateBot(bot, dt);
  updateSupply(dt);
  updateWalker(dt);
}
function flak(f, dt) {
  if ((f.scan = (f.scan || 0) - dt) < 0) {
    f.scan = 0.3;
    let best = 46;
    f.tg = null;
    for (const e of foes) if (!e.dead && !e.wait && e.st !== 'bur') { const d = hypot(e.x - f.x, e.z - f.z) * (e.type === 'flyer' ? 0.45 : 1); if (d < best) { best = d; f.tg = e; } }
  }
  const t = f.tg && !f.tg.dead ? f.tg : null, gen = forts.find((g) => g.kind === 'gen');
  if (gen && gen.down) { f.head.rotation.x += (-0.35 - f.head.rotation.x) * min(1, dt * 2); return; }
  const a = t ? atan2(f.x - t.x, f.z - t.z) : f.hy + sin(now * 0.4) * 0.6, d = t ? hypot(t.x - f.x, t.z - f.z) : 20;
  f.hy += wrap(a - f.hy) * min(1, dt * 7);
  f.head.rotation.set(t ? clamp(atan2(t.y + 0.8 - f.y - 1.4, d), -0.25, 1.2) : 0.15, f.hy - f.yaw, 0, 'YXZ');
  if (t && f.cd < 0 && abs(wrap(a - f.hy)) < 0.12) {
    f.cd = (f.n = ((f.n || 0) + 1) % 9) ? 0.085 : 1.1;
    f.head.updateWorldMatrix(true, false);
    A.set(f.n % 2 ? 0.22 : -0.22, 0.45, -1.5).applyMatrix4(f.head.matrixWorld);
    B.set(t.x + range(-0.4, 0.4), t.y + range(0.3, 1.1), t.z + range(-0.4, 0.4));
    fx.tracer(A, B, [4.4, 2.4, 0.8], 0.05, 260, 9);
    fx.muzzle(A, v3().subVectors(B, A).normalize(), 1.1);
    const p = panOf(f.x, f.z);
    snd.far(p.k, p.p);
    if (rand() < 0.62) hurtFoe(t, t.type === 'flyer' ? 26 : 13, null, (t.x - f.x) / d, (t.z - f.z) / d);
  }
}
function howitzer(f, dt) {
  f.rec = (f.rec || 0) * exp(-dt * 5);
  if (f.cd < 0) {
    let best = 7, at = null;
    for (let i = 0; i < 26; i++) { const e = foes[(rand() * foes.length) | 0]; if (!e || e.dead || e.wait || e.type === 'flyer') continue; const d = hypot(e.x - f.x, e.z - f.z); if (d < 22 || d > 120 || hypot(e.x - player.p.x, e.z - player.p.z) < 14) continue; const n = thick(e.x, e.z, 7) + (e.type === 'brute' ? 12 : 0); if (n > best) { best = n; at = [e.x + e.vx * 1.2, e.z + e.vz * 1.2]; } }
    f.cd = at ? 5.2 : 0.7;
    if (at) {
      f.aim = at;
      f.wait = 0.8;
    }
  }
  if (f.aim) f.el += (0.95 - f.el) * min(1, dt * 3);
  f.head.rotation.x = f.el;
  f.head.position.z = -0.02 + f.rec * 0.5;
  if (f.wait && (f.wait -= dt) <= 0) {
    f.wait = 0;
    f.rec = 1;
    const [x, z] = f.aim, p = panOf(f.x, f.z);
    f.aim = null;
    f.head.updateWorldMatrix(true, false);
    A.set(0, 0, -4.4).applyMatrix4(f.head.matrixWorld);
    fx.muzzle(A, B.set(-sin(f.yaw) * 0.6, 0.8, -cos(f.yaw) * 0.6).normalize(), 4);
    for (let i = 0; i < 6; i++) fx.dust(f.x + range(-3, 3), f.y, f.z + range(-3, 3), 2, world.dust);
    snd.boom(0.35 + 0.5 * p.k, p.p);
    snd.tape.play('cannon', { g: 0.35 + 0.5 * p.k, p: p.p });
    player.shake = max(player.shake, 0.3 * p.k);
    fx.tracer(A, v3(x, 70, z), [5, 2.6, 0.9], 0.12, 190, 14);
    late.push({ t: 1.15, f: () => explodeAt(x, world.ground(x, z), z, 8.5, 260, { k: 1.5 }) });
  }
}
const late = [];
export const later = (t, f) => late.push({ t, f });
export function stepLate(dt) {
  for (let i = late.length - 1; i >= 0; i--) if ((late[i].t -= dt) <= 0) late.splice(i, 1)[0].f();
}
export const clearLate = () => (late.length = 0);

/* the sapper: goes to what is broken and welds it */
let bot = null;
export function sapper(x, z) {
  bot = { x, z, yaw: 0, m: part('bot', x, 0, z), v: 0 };
  bot.arm = part('arm', -0.2, 0.75, -0.1, 0, bot.m);
}
export const noBot = () => (bot = null);
function updateBot(b, dt) {
  if ((b.look = (b.look || 0) - dt) < 0) {
    b.look = 0.5;
    let best = 1e9;
    b.job = null;
    for (const f of forts) if (f.hp < f.max * 0.72) { const s = hypot(f.x - b.x, f.z - b.z) + (f.kind === 'gen' ? -30 : f.kind === 'howitzer' ? -20 : 0); if (s < best) { best = s; b.job = f; } }
  }
  const f = b.job, X = f ? f.x : 3, Z = f ? f.z + 2 : 12, d = hypot(X - b.x, Z - b.z), go = d > 1.6;
  b.v += ((go ? 4.6 : 0) - b.v) * min(1, dt * 4);
  if (d > 0.2) b.yaw += wrap(atan2(b.x - X, b.z - Z) - b.yaw) * min(1, dt * 5);
  b.x -= sin(b.yaw) * b.v * dt;
  b.z -= cos(b.yaw) * b.v * dt;
  b.m.position.set(b.x, world.ground(b.x, b.z) + abs(sin(now * 11)) * 0.03 * b.v, b.z);
  b.m.rotation.set(0, b.yaw, sin(now * 9) * 0.02 * b.v);
  b.arm.rotation.x = f && !go ? 0.5 + sin(now * 7) * 0.12 : -0.3;
  if (f && !go) {
    f.hp = min(f.max, f.hp + 95 * dt);
    if (f.down && f.hp > f.max * 0.45) raise(f);
    if (rand() < dt * 16) {
      b.arm.updateWorldMatrix(true, false);
      A.set(0, 0, -1).applyMatrix4(b.arm.matrixWorld);
      fx.sparks(A.x, A.y, A.z, range(-0.4, 0.4), 0.8, range(-0.4, 0.4), 4, [3.4, 4, 5]);
      const p = panOf(b.x, b.z);
      if (rand() < 0.4) snd.n({ type: 'highpass', f: 4200, d: 0.12, g: 0.1 * p.k, p: p.p });
    }
    if (f.hp >= f.max * 0.98) b.job = null;
  }
}

/* the Heron passes over and lets a pod go */
export let supply = null;
export function drop(x, z) {
  supply = { x, z, t: 0, st: 0, y: world.ground(x, z) };
  ship.visible = true;
  ship.lift = 1;
  snd.tape.play('thrust', { g: 0.6 });
}
function updateSupply(dt) {
  const s = supply;
  if (!s) return;
  s.t += dt;
  if (s.fly !== 0) {
    const k = s.t / 7, Z = s.z + 150 - 300 * k;
    ship.position.set(s.x + 7 + sin(k * PI) * -5, s.y + 21 + 26 * (2 * k - 1) ** 2, Z);
    ship.rotation.set(-0.07, 0, sin(s.t) * 0.03);
    ship.ramp.rotation.x = -0.2;
    if (k < 0.75 && rand() < 0.4) snd.n({ f: 190, d: 0.3, g: 0.16 * clamp(1.2 - abs(Z - s.z) / 110) });
    if (k > 1) { s.fly = 0; ship.visible = false; ship.lift = 0; ship.rotation.x = ship.rotation.z = 0; }
  }
  if (!s.st && s.t > 3.35) { s.st = 1; s.m = part('pod', s.x, s.y + 20, s.z, 0.4); s.v = -3; }
  if (s.st === 1) {
    s.v += (s.m.position.y - s.y > 6 ? -22 : 20) * dt;
    s.v = min(s.v, -3.4);
    s.m.position.y += s.v * dt;
    if (rand() < 0.8) fx.p({ x: s.x + range(-0.5, 0.5), y: s.m.position.y, z: s.z + range(-0.5, 0.5), vy: -9, size: 0.6, grow: 2, life: 0.4, cell: 8, col: [2.6, 1.4, 0.5], add: 1, a: 0.7 });
    if (s.m.position.y <= s.y) {
      s.m.position.y = s.y;
      s.st = 2;
      snd.boom(0.6);
      player.shake = max(player.shake, 0.35);
      for (let i = 0; i < 10; i++) fx.dust(s.x + sin(i) * 1.6, s.y, s.z + cos(i) * 1.6, 2.6, world.dust);
      s.a = [lay('ammo', s.x - 1.7, s.z + 0.6, 0.6), lay('rack', s.x + 1.8, s.z + 0.4, -0.5)];
    }
  }
  if (s.st === 2 && hypot(player.p.x - s.x, player.p.z - s.z) < 3.4) {
    s.st = 3;
    player.hp = 200;
    player.sh = player.shMax;
    player.ammo = player.mag;
    player.gr = 1;
    player.tired = 0;
    snd.ui(1);
    snd.foam(1, 0);
  }
}

/* ---- riding ---- */
const H = 2.62;
export function standWalker(x, z, yaw = 0, hp = 2600) {
  const g = new Group(), w = { kind: 'walker', x, z, yaw, vx: 0, vz: 0, hp, max: hp, heat: 0, g, n: 0, up: 0.3, bob: 0 };
  w.body = part('walker', 0, 0, 0, 0, g);
  w.guns = J.guns.map((p) => part('cannon', ...p, 0, w.body));
  w.dials = DIALS.map(dial);
  w.body.add(...w.dials);
  w.legs = legsW.map(() => ['thigh', 'shin', 'foot'].map((k) => { const m = part(k, 0, 0, 0, 0, g); m.matrixAutoUpdate = false; return m; }));
  w.gait = new Gait(legsW.map((l) => [l.f.x, 0.3, l.f.z]), { stride: 1.15, lift: 0.55, time: 0.27, land: (p) => { snd.n({ f: 150, d: 0.13, g: ride === w ? 0.42 : 0.2 }); snd.t({ f: 62, f2: 38, d: 0.1, g: 0.3 }); if (ride === w) w.jolt = 1; fx.dust(p.x, p.y - 0.3, p.z, 1, world.dust); } });
  world.group.add(g);
  walker = w;
  poseWalker(w, 0.01);
  return w;
}
let walker = null;
export const getWalker = () => walker;
export const dropWalker = () => (walker = null);
export function mount(w) {
  ride = w;
  player.p.set(w.x, world.ground(w.x, w.z), w.z);
  player.ads = 0;
  input.tog = input.hold = 0;
  player.rel = 0;
  snd.boom(0.3);
  snd.click(400);
}
const thighR = v3(0, 0, -1), Qa = new Quaternion();
/** the four gauges on the dash, over the baked ones: heat, hull, rockets, and the pulse of the beacon */
const DIALS = [[-0.4, 1], [-0.14, 0], [0.14, 0], [0.4, 1]];
let dialG;
function dial([x, warm]) {
  const m = new Mesh(dialG ||= new CircleGeometry(0.086, 40), new ShaderMaterial({
    uniforms: { v: { value: 0 }, c: { value: warm ? new Color(1.5, 0.62, 0.16) : new Color(0.35, 1.1, 1.25) } },
    vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float v; uniform vec3 c;
      float band(float d,float w){ float f=fwidth(d); return 1.-smoothstep(w-f,w+f,abs(d)); }
      void main(){ float r=length(u), a=atan(u.x,u.y)/2.4, k=a*.5+.5, on=step(abs(a),1.);
        vec3 o=vec3(.012,.014,.016)+c*.03*(1.-r);
        o+=vec3(.05,.052,.055)*smoothstep(.86,.9,r)*(.6+.4*u.y);
        o+=c*.10*band(r-.68,.07)*on+c*.8*band(r-.68,.07)*on*step(k,v);
        float t=abs(fract(k*8.+.5)-.5)/8.*4.8*r; o+=vec3(.35)*band(t,.018)*band(r-.5,.06)*on;
        float n=(v*2.-1.)*2.4; vec2 d=vec2(sin(n),cos(n)); float s=clamp(dot(u,d),0.,.52); o+=vec3(.9)*band(length(u-d*s),.026);
        o+=vec3(.12)*(1.-smoothstep(.09,.11,r));
        gl_FragColor=vec4(o,1.); }`,
  }));
  m.position.set(x, 0.876, -0.728);
  m.lookAt(x, 0.876 + 0.581, -0.728 + 0.814);
  return m;
}
/** parts were built along −Z from their own origin */
function limb(m, a, b) {
  Qa.setFromUnitVectors(thighR, A.subVectors(b, a).normalize());
  m.matrix.makeRotationFromQuaternion(Qa).setPosition(a);
}
function poseWalker(w, dt) {
  const gy = world.ground(w.x, w.z), low = w.wreck ? 1.75 : (1 - w.up) * 0.9;
  w.jolt = (w.jolt || 0) * exp(-dt * 9);
  w.g.position.set(w.x, gy, w.z);
  w.g.rotation.set(0, w.yaw, 0);
  w.g.updateMatrix();
  w.gait.update(dt, w, world.ground);
  if (ride === w) [w.heat, w.hp / w.max, 1 - clamp((w.rk || 0) - now), 0.5 + 0.4 * sin(now * 5) * exp(-((now * 0.8) % 1) * 3)].forEach((x, i) => (w.dials[i].material.uniforms.v.value += (clamp(x) - w.dials[i].material.uniforms.v.value) * min(1, dt * 9)));
  w.body.position.set(0, H - low - w.jolt * 0.05 + sin(now * 2.2) * 0.015, 0);
  w.body.rotation.set(w.wreck ? 0.18 : clamp((w.vx * sin(w.yaw) + w.vz * cos(w.yaw)) * 0.008, -0.06, 0.06), 0, w.wreck ? 0.3 : w.jolt * 0.008, 'YXZ');
  w.body.updateMatrix();
  I.copy(w.g.matrix).invert();
  legsW.forEach((l, i) => {
    const h = B.copy(l.h).applyMatrix4(w.body.matrix).clone(), f = w.gait.f[i].p.clone().applyMatrix4(I), k = kneeAt(h, f, l), [t, s, o] = w.legs[i];
    limb(t, h, k);
    limb(s, k, f);
    o.matrix.makeTranslation(f.x, f.y, f.z);
  });
}
function kneeAt(h, f, l) {
  const d = v3().subVectors(f, h), n = clamp(d.length(), 0.5, (J.thigh + J.shin) * 0.998);
  d.normalize();
  const x = (J.thigh ** 2 - J.shin ** 2 + n * n) / (2 * n), y = Math.sqrt(max(0, J.thigh ** 2 - x * x)), p = v3(Math.sign(h.x) * 0.75, 1, Math.sign(h.z) * 0.7);
  p.addScaledVector(d, -p.dot(d)).normalize();
  return h.clone().addScaledVector(d, x).addScaledVector(p, y);
}
function updateWalker(dt) {
  const w = walker;
  if (!w) return;
  w.fl = max(0, (w.fl || 0) - dt * 5);
  if (ride === w) {
    w.x = player.p.x;
    w.z = player.p.z;
    w.vx = player.v.x + player.dv.x;
    w.vz = player.v.z + player.dv.z;
    const q = wrap(player.yaw - w.yaw);
    w.yaw += clamp(q * 4, -2.4, 2.4) * dt;
    w.up = min(1, w.up + dt);
    for (const g of w.guns) g.rotation.set(clamp(player.pitch, -0.6, 0.7), clamp(q, -0.7, 0.7), 0, 'YXZ');
  } else {
    w.vx = w.vz = 0;
    if (w.wreck) {
      if (rand() < dt * 9) fx.p({ x: w.x + range(-0.6, 0.6), y: 1.6, z: w.z + range(-0.6, 0.6), vy: 1.6, size: 0.5, grow: 1.8, life: 2.2, cell: (rand() * 4) | 0, col: [0.06, 0.06, 0.065], a: 0.5, drag: 0.6 });
      if (w.mend && (w.mend -= dt) <= 0) { w.wreck = 0; w.hp = w.max * 0.7; w.up = 0.3; snd.ui(1); }
    } else {
      w.up += (0.3 - w.up) * min(1, dt * 2);
      if (!player.dead && hypot(player.p.x - w.x, player.p.z - w.z) < 3) mount(w);
    }
  }
  cool(w, dt);
  poseWalker(w, dt);
}
/** the seat is lost: under her, or to the crowd */
export function wreckRide(x, z, mend = 0) {
  const w = walker;
  ride = null;
  if (!w) return;
  w.wreck = 1;
  w.hp = 0;
  w.mend = mend;
  explodeAt(w.x, 1.4, w.z, 5, 90, { k: 1.2 });
  const a = player.yaw + PI + range(-0.4, 0.4);
  player.dv.set(-sin(a) * 17, 0, -cos(a) * 17);
  player.vy = 5;
  player.air = 1;
  player.p.y = 2;
  if (!mend) world.circles.push([w.x, w.z, 1.5]);
}
/* the door gun */
export function manDoor() {
  ride = { kind: 'door', heat: 0, n: 0, hp: 1, max: 1, yaw: 0 };
  input.tog = input.hold = 0;
  player.rel = 0;
}
export const leaveRide = () => (ride = null);
const aimD = v3(), aimQ = new Quaternion();
/** the line of sight as the gun on its pin has it: the ship banks, the gun does not lag behind */
function doorAim() {
  const c = cos(player.pitch);
  aimD.set(-sin(player.yaw) * c, sin(player.pitch), -cos(player.yaw) * c).applyQuaternion(aimQ.copy(ship.quaternion).invert());
  return [atan2(aimD.z, -aimD.x), Math.asin(clamp(aimD.y, -1, 1))];
}
/** where the eye is while riding */
export function rideEye(out) {
  if (ride.kind === 'walker') {
    ride.body.updateWorldMatrix(true, false);
    return out.set(0, 1.42, 0.42).applyMatrix4(ride.body.matrixWorld);
  }
  ship.updateMatrixWorld();
  // the eye swings round the gun's own pin, so the barrel stays under the cross wherever it points
  const [l, p] = doorAim(), h = 0.98 * cos(p) + 0.57 * sin(p);
  const g = ship.gunL.position;
  return out.set(g.x + cos(l) * h, g.y + 0.57 * cos(p) - 0.98 * sin(p), g.z - sin(l) * h).applyMatrix4(ship.matrixWorld);
}
export function holdDoor() {
  const l = clamp(wrap(player.yaw - ship.rotation.y - PI / 2), -1.05, 1.05);
  player.yaw = ship.rotation.y + PI / 2 + l;
  player.pitch = clamp(player.pitch, -0.72, 0.5);
  if (ship.gunL) { const [a, p] = doorAim(); ship.gunL.rotation.set(0, a, -p, 'YZX'); }
}
/** both ridden guns: a heavy round, no magazine, a barrel that gets too hot */
export function rideFire() {
  const r = ride, door = r.kind === 'door', hot = player.stim > 0;
  if (r.over) return;
  player.cool = (door ? 0.075 : 0.12) / (hot ? 1.5 : 1);
  r.n++;
  r.heat += door ? 0.014 : 0.022;
  if (r.heat >= 1) { r.over = 1; snd.click(300); snd.n({ type: 'highpass', f: 3000, d: 0.8, g: 0.2 }); }
  player.kick = 0.8;
  player.kv += 0.008;
  player.shake = max(player.shake, 0.12);
  player.last = 0;
  snd.shot(true);
  if (!door) snd.t({ f: 90, f2: 40, d: 0.12, g: 0.4 });
  const t = 0.012, dir = v3(range(-t, t), range(-t, t), -1).normalize().applyQuaternion(cam.quaternion), from = cam.position, m = v3();
  if (door) { ship.gunL.updateWorldMatrix(true, false); m.set(-1.5, 0.12, 0).applyMatrix4(ship.gunL.matrixWorld); }
  else { const g = r.guns[r.n % 2]; g.updateWorldMatrix(true, false); m.set(0, 0, -1.9).applyMatrix4(g.matrixWorld); }
  const a = raycast(from, dir, 240), to = from.clone().addScaledVector(dir, a.t), dmg = door ? 34 : 46;
  fx.tracer(m, to, [6, 2.8, 0.8], 0.06, 300, 14);
  fx.muzzle(m, dir, door ? 1.6 : 2.2);
  if (a.e) hurtFoe(a.e, dmg, a.z, dir.x, dir.z, { pl: 1 });
  if (a.b) hurtQueen(dmg * a.b.m, a.b);
  if (a.n) hurtNest(a.n, dmg);
  if (a.prop) shotProp(a.prop, dmg);
  if (a.e || a.b || a.n) snd.mark(0);
  if (a.t < 239) {
    fx.sparks(to.x, to.y, to.z, -dir.x, 0.6, -dir.z, 5);
    if (a.g) fx.dust(to.x, to.y, to.z, 1.6, world.dust);
    fx.p({ x: to.x, y: to.y, z: to.z, size: 1.2, grow: 4, life: 0.16, cell: 8, col: [2.6, 1.2, 0.4], add: 1 });
    foesNear(to.x, to.z, 2, (e) => e !== a.e && hurtFoe(e, dmg * 0.5, null, dir.x, dir.z, { pl: 1 }));
  }
}
/** the walker's four rockets, one after another along the line of sight */
export function rockets() {
  const dir = v3(0, 0, -1).applyQuaternion(cam.quaternion), a = raycast(cam.position, dir, 120), to = cam.position.clone().addScaledVector(dir, min(a.t, 70)), boss_ = a.b;
  for (let i = 0; i < 4; i++)
    later(0.1 + i * 0.13, () => {
      const g = walker ? walker.guns[i % 2] : null, m = g ? v3(0, 0.3, -0.6).applyMatrix4(g.matrixWorld) : cam.position.clone(), q = to.clone().add(v3(range(-2.4, 2.4), 0, range(-2.4, 2.4)));
      if (!boss_) q.y = world.ground(q.x, q.z);
      fx.tracer(m, q, [5, 2.2, 0.6], 0.14, 120, 9);
      snd.n({ type: 'bandpass', f: 700, f2: 2400, d: 0.3, g: 0.35 });
      later(min(0.5, m.distanceTo(q) / 120), () => explodeAt(q.x, q.y, q.z, 5.2, 170, { k: 0.95, pl: 1 }));
    });
}
/** a leg brought down hard */
export function stomp() {
  if ((walker.stompT || 0) > now) return;
  walker.stompT = now + 2.4;
  const x = player.p.x - sin(player.yaw) * 2.4, z = player.p.z - cos(player.yaw) * 2.4;
  walker.jolt = 4;
  player.shake = max(player.shake, 0.5);
  snd.boom(0.7);
  for (let i = 0; i < 8; i++) fx.dust(x + sin(i) * 2.4, world.ground(x, z), z + cos(i) * 2.4, 2.4, world.dust);
  foesNear(x, z, 5.6, (e) => { const d = hypot(e.x - x, e.z - z) + 0.1; hurtFoe(e, 110, null, (e.x - x) / d, (e.z - z) / d, { gib: e.type === 'skitter', pl: 1 }); });
}
