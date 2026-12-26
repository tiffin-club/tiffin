/** Nera has a voice for everyone. Whoever hears theirs lets the gun hang and walks out to it, and her own make way.
 *  Nothing Doha carries stops it but light in the eyes. */
import { crowds, foesNear, fx, hurtMate, player, radio, snd, spawn, squad, tip, world } from '../game.js';
import { later } from '../gear.js';
import { H, folk, setPose, wound } from './people.js';

const { atan2, hypot, max, min, PI, random: rand, sin } = Math;
const range = (a, b) => a + (b - a) * rand(), wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
export const called = () => squad.concat(folk).filter((e) => e.called && !e.lost && !e.w);
/** the one she would have: Sori first, whom she has had once */
export const hears = () => ['sori', 'rin', 'ban'].map((id) => squad.find((e) => e.id === id)).find((e) => e && e.hp > 0 && !e.w && !e.called) || squad.find((e) => e.hp > 0 && !e.w && !e.called);
export function lure(e, to, o = {}) {
  if (!e) return null;
  e.called = { t: 0, max: 20, to, from: hypot(e.x - to[0], e.z - to[1]), ...o };
  e.rush = 0;
  e.line = 0;
  if (o.line !== '') radio.say(o.line || 'n1', { urgent: 1, any: 1, keep: 6 });
  snd.wail(0.22, 0, 0.42);
  if (e.role) later(2.2, () => e.called && radio.say('n2', { keep: 5 }));
  later(2.6, () => e.called && tip('#bl'));
  return e;
}
/** true while they are not their own */
export function walkOut(e, dt) {
  const f = e.called, pose = (c, k) => (e.role ? e.clip !== c && ((e.rB = e.row), (e.bl = 1), (e.clip = c), (e.t = k || 0)) : setPose(e, c, k || 0));
  if (e.woke > 0) {
    e.woke -= dt;
    if (!e.role) e.t += dt / crowds.folk.clips.shade.dur;
    e.vx = e.vz = 0;
    e.yaw += wrap(atan2(e.x - player.p.x, e.z - player.p.z) - e.yaw) * min(1, dt * 6);
    e.t = min(0.999, e.t);
    pose('shade');
    return true;
  }
  if (!f) return false;
  f.t += dt;
  if (!e.role) e.t += dt / crowds.folk.clips.called.dur;
  let dx = f.to[0] - e.x, dz = f.to[1] - e.z;
  const d = hypot(dx, dz) + 0.01, v = 1.2 * min(1, f.t / 1.4);
  dx /= d;
  dz /= d;
  e.vx += (dx * v - e.vx) * min(1, dt * 3);
  e.vz += (dz * v - e.vz) * min(1, dt * 3);
  e.x += e.vx * dt;
  e.z += e.vz * dt;
  for (const o of world.circles) { const a = e.x - o[0], b = e.z - o[1], q = hypot(a, b), r = o[2] + 0.35; if (q < r && q > 0.01) { const s = -b * dx + a * dz >= 0 ? 1 : -1; e.x = o[0] + (a / q) * r - (b / q) * s * v * dt; e.z = o[1] + (b / q) * r + (a / q) * s * v * dt; } }
  if (!e.free) world.clamp(e);
  e.y = e.on ? e.on(e) : world.ground(e.x, e.z);
  e.yaw += wrap(atan2(-dx, -dz) - e.yaw) * min(1, dt * 2.4);
  pose('called');
  // her own stand aside
  foesNear(e.x, e.z, 2.2, (q) => { if (q.dead) return; const a = q.x - e.x, b = q.z - e.z, r = hypot(a, b) + 0.01; q.x += (a / r) * dt * 5 * (2.2 - r); q.z += (b / r) * dt * 5 * (2.2 - r); });
  // what she sends, drawn to the head
  if (rand() < dt * 16) { const a = rand() * 6.28, r = range(0.5, 1.3); fx.p({ x: e.x + sin(a) * r, y: e.y + 1.6 * (e.s || 1) + range(-0.5, 0.4), z: e.z + Math.cos(a) * r, vx: -sin(a) * r * 0.9, vy: range(-0.1, 0.15), vz: -Math.cos(a) * r * 0.9, size: range(0.018, 0.04), life: 1, cell: 15, col: [2.8, 1.25, 0.28], add: 1, a: 0.9 }); }
  if (d < 1 || f.t > f.max) taken(e);
  return true;
}
function taken(e) {
  const f = e.called;
  e.called = null;
  if (f.home) { f.t = 0; e.called = f; return; }
  if (f.lost) f.lost(e);
  snd.wail(0.7, 0, 0.8);
  for (let i = 0; i < 3; i++) later(0.2 + i * 0.25, () => spawn('skitter', e.x + range(-2.4, 2.4), e.z - range(1, 3), { emerge: 1 }));
  if (e.role) { H.next.unshift('grave'); e.hp = 1; hurtMate(e, 99); }
  else { wound(e, 'cut'); setPose(e, 'fall'); }
}
