import { Vector3 } from 'three';
import { NAMED, alive, goodEnd, story } from './story.js';
import { boss, hideNera, nera, showNera, summonQueen } from './queen.js';
import { orbital, clearHazards } from './hazards.js';
import { cine, film } from './cine.js';
import { clearLate, drop, forts, getWalker, lamp, later, lay, leaveRide, manDoor, mount, part, place, props, ride, sapper, standWalker, supply } from './gear.js';
import { U } from './render.js';
import { attract, beatKills, beatT, clearQueue, dropHorde, explodeAt, foes, foesNear, fx, gfx, goSlow, growNest, holdThe, launchShuttle, lose, makeSquad, nests, now, objective, player, quality, quietNow, radio, resetBeatT, setAboard, setGoal, setGoals, ship, showEnd, shuttles, snd, spawn, squad, reviveSquad, tip, wave, world, queue, simming } from './game.js';

/** The three chapters, beat by beat. A beat has `in` once and `up` every step; it ends when `up` says so. */
const { abs, atan2, ceil, cos, hypot, max, min, PI, random: rand, sin } = Math;
const range = (a, b) => a + (b - a) * rand(), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)), mix = (a, b, k) => a + (b - a) * k;
const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const TAGS = {
  t1: [['선발대 이현', 'Vanguard, Ihyeon'], ['비콘이 혼자 켜졌다', 'The beacon came on by itself']],
  t2: [['선발대 오단', 'Vanguard, Odan'], ['죽은 대원이 우리 이름을 불렀다', 'A dead man called us by name']],
  t3: [['선발대 서민', 'Vanguard, Seomin'], ['그 목소리는 세 번 맞았다', 'The voice was right three times']],
  t4: [['선발대 유진', 'Vanguard, Yujin'], ['네 번째에 문을 열어 줬다', 'The fourth time, we opened the door']],
  t5: [['선발대 준', 'Vanguard, Jun'], ['안테나가 필요했던 거야. 내가', 'It needed an antenna. It needed me']],
};
/** whose voice she uses: the last of the squad to be lost, or Jun's */
export const ghost = () => NAMED.filter((n) => !alive(n)).pop() || 'jun';
export const foesLeft = () => { let n = 0; for (const t of foes) if (!t.dead) n++; return n + queue.length; };
const K = (n) => n * quality.crowd;
const alongPath = (z, w = 1) => () => { const e = z + range(-14, 8); return [world.cx(e) + range(-1, 1) * world.half(e) * 0.85 * w, e]; };
/** a line of them on a crest, black against the haze, that calls before it comes */
function ridgeLine(z, n, wait) {
  for (let i = 0; i < n; i++) {
    const o = spawn('skitter', world.cx(z) + (i - (n - 1) / 2) * range(3.4, 5.2), z + range(-1.6, 1.6), { clip: i % 3 === 1 ? 'howl' : 'idle', wait: wait + rand() * 0.8, yaw: PI + range(-0.3, 0.3) });
    if (o) o.t = -rand();
  }
  for (let i = 0; i < 3; i++) later(0.3 + i * 0.9, () => snd.howl(0.4, range(-0.6, 0.6)));
}
/** a marksman on a shelf of the cliff: the nearest one that is flat enough to stand on */
function perched(z, side) {
  const c = world.cx(z), floor = world.ground(c + side * world.half(z) * 0.7, z);
  let best = null;
  for (let d = world.half(z) - 4; d < world.half(z) + 22; d += 0.8)
    for (let k = -8; k <= 8; k += 4) {
      const x = c + side * d, y = world.ground(x, z + k), s = abs(world.ground(x + 1, z + k) - y) + abs(world.ground(x, z + k + 1) - y), v = s * 3 + abs(y - floor - 7.5) * 0.35;
      if (y > floor + 3 && (!best || v < best[2])) best = [x, z + k, v];
    }
  return best && spawn('spitter', best[0], best[1], { perch: 1 });
}
const at = (z, up = 1.5, off = 0) => v3(world.cx(z) + off, world.ground(world.cx(z) + off, z) + up, z);
const shoot = (list, end) => { if (attract) { if (end) end(); return false; } film(list, end); return true; };
const near = (p, r) => hypot(player.p.x - p.x, player.p.z - p.z) < r;
const clearBeat = (n, key) => ({ up() { objective(key, max(0, ceil(K(n)) - beatKills)); return beatKills >= K(n) * 0.92 || !foesLeft(); } });
/** those who were down when the ship left */
function leaveBehind() {
  for (const s of squad) if (s.id && s.hp <= 0) lose(s);
}
/** a lamp for a shot where there is none */
const lightUp = (x, y, z, k) => { U.uFillC.value.setRGB(1, 0.72, 0.5); U.uFill.value.set(x, y, z, k); };
const lander = (x, y, z, k = 1) => { for (let r = 0; r < 2; r++) { const o = range(0, 6.3); fx.p({ x: x + cos(o) * 5, y: y + 0.3, z: z + sin(o) * 6, vx: cos(o) * 15, vz: sin(o) * 15, vy: range(0, 2), size: 2, grow: 4, life: 1.1, cell: (rand() * 4) | 0, col: world.dust.map((c) => c * 1.12), a: 0.5 * k, drag: 2, soft: 1 }); } };
const supplies = (x, z, key) => ({
  in() { reviveSquad(); clearQueue(); objective('o11'); radio.say(key); drop(x(), z()); setGoal(v3(supply.x, supply.y + 1.4, supply.z)); },
  up() { return supply && supply.st === 3 && beatT > 5; },
});

/** what stands in a place before anyone arrives */
export const SET = {
  1() {
    lay('grave', world.cx(-70) + 9, -70, 0.4, { tag: 't1' });
    for (const [x, z] of [[-9, -30], [11, -64], [-12, -112], [9, -150], [12, -236], [-10, -300], [-7, -372], [10, -404]]) lay('drum', world.cx(z) + x, z, x);
    lay('pod', -13, 22, 0.8);
    lay('pod', 15, 8, -0.5);
    lay('ammo', world.cx(-94) - 7, -94, 0.5);
    lay('rack', world.cx(-300) + 8, -300, -0.7);
    // where Jun's section stood its ground: a mast with nothing on it
    const x = (z, o) => world.cx(z) + o;
    lay('mast', x(-446, -7), -446, 0.3);
    lay('flag', x(-440, -3.5), -440, 0.5);
    [[-10.5, -438], [-12.3, -441], [-13.6, -445]].forEach(([o, z], i) => lay('grave', x(z, o), z, 0.2 + i * 0.3, i === 0 ? { tag: 't2' } : {}));
    lay('pod', x(-452, 9), -452, 1.4);
    lay('gen', x(-448, -11.5), -449, 0.9);
    lay('ammo', x(-442, 6), -442, -0.4);
  },
  2() {
    for (const [x, z, y] of [[-10, -15, 0.08], [0, -16.5, 0], [10, -15, -0.08]]) place('wall', x, z, y);
    place('flak', -5.4, -5.5);
    place('howitzer', 7.5, 9.5, 0.06);
    place('gen', 14, 12, 0.5);
    lay('ammo', -12.5, 9, 0.6);
    lay('rack', -9.6, 11.4, 0.2);
    for (const [x, z] of [[-12, -27], [12.5, -29], [4, -38], [-6, -47], [-19, -9], [19, -11]]) lay('drum', x, z, x);
    for (let i = 0; i < 7; i++) lay('mine', -12 + i * 4, -23 + (i % 2) * 1.8, i);
    lay('grave', -18, 12, 1.1, { tag: 't3' });
    lay('grave', 18.5, 1, -1.2, { tag: 't4' });
    lay('flag', -16.6, 14.5, 0.8);
    lay('mast', -19, 20, 0.2);
    sapper(3, 13);
  },
  3() {
    if (world.indoor) lay('grave', -9, 12.5, 0.9, { tag: 't5' });
    else {
      for (const [x, z] of [[-11, -22], [9, -44], [-6, -66], [12, -86], [-12, -104], [5, -124]]) lay('drum', x, z, x);
      for (const [x, z, y] of [[-9, -30, 0.3], [11, -58, -0.4]]) { const w = place('wall', x, z, y); w.hp = 260; }
      lay('pod', 14, -14, 1);
      lay('flag', -14, -8, 0.4);
    }
  },
};

const CH1 = () => [
  {
    in() {
      setAboard(1);
      makeSquad(8, 0, 46, 1);
      player.p.set(0, 0, 47.5);
      player.yaw = 0;
      player.pitch = 0.02;
      objective('o1');
      radio.say('a1', { wait: 0.6 });
      radio.say('a2', { wait: 3.4 });
      radio.say('a3', { wait: 4 });
      const g = world.ground(0, 46);
      // far out and small, then close enough to read the straps
      shoot([
        { d: 3.6, f: (k) => [[-6, mix(20.5, 19.5, k), 25], [mix(1.5, 0, k), mix(23, 20.5, k), -10], 55] },
        { d: 2.1, f: (k) => { const s = squad[1] || squad[0], p = [s.x - 1.55 + k * 0.1, s.y + 1.42, s.z - 0.85 + k * 0.2]; lightUp(p[0], p[1] + 0.5, p[2] - 0.2, 3); return [p, [s.x, s.y + 1.12, s.z + 0.1], 38]; } },
      ]);
    },
    up() {
      const T = 8.4, e = clamp(beatT / T), n = world.ground(0, 46), s = 1 - (1 - e) ** 2.4;
      ship.position.set(0, n + 95 * (1 - s), 46 + 40 * (1 - e));
      ship.rotation.x = (1 - e) * -0.1 + sin(now * 3) * 0.012 * (1 - e);
      const far = cine.on && beatT < 3.6 ? beatT / 3.6 : -1;
      ship.rotation.y = ship.rotation.z = 0;
      squad.forEach((r, o) => (r.z = ship.position.z + (o >> 1) * 1.75 - 3));
      player.p.set(0, ship.position.y + 1.36, ship.position.z + 1.6);
      // while the shot is from outside it, it flies where the shot can see it
      if (far >= 0) { ship.position.set(mix(13, -1, far), mix(33, 17, far), mix(14, -52, far)); ship.rotation.set(-0.14, 0.2 - far * 0.1, 0.2 - far * 0.26); }
      player.shake = max(player.shake, 0.28 + 0.3 * (1 - e));
      if (rand() < 0.5) snd.n({ f: 180, d: 0.3, g: 0.22 * (1.2 - e) });
      snd.tape.hold('burn', e < 1 ? 0.55 * (1.1 - e * 0.5) : 0);
      if (e > 0.55) lander(ship.position.x, n, ship.position.z);
      ship.ramp.rotation.x = (PI / 2) * 0.96 - smooth(0.8, 0.98, e) * 1.96;
      if (e >= 1 && !this.l) {
        this.l = 1;
        player.shake = 0.9;
        snd.boom(0.9);
        setAboard(0);
        radio.say('a4', { urgent: 1 });
        for (let r = 0; r < 14; r++) { const o = (r / 14) * 6.28; fx.dust(cos(o) * 6, n, 46 + sin(o) * 8, 4); }
      }
      return beatT > T + 0.4;
    },
  },
  {
    in() {
      ridgeLine(-60, 6, 3.4);
      wave(16, { over: 6, at: () => [world.cx(-66) + range(-24, 24), range(-78, -62)] });
      setGoal(v3(0, 4, 18));
      radio.say('a5', { wait: 1.6 });
    },
    ...clearBeat(17, 'o1'),
  },
  {
    in() {
      objective('o2');
      setGoal(at(-86));
      wave(26, { over: 14, at: alongPath(-128, 0.7) });
      perched(-104, 1);
      radio.say('a6', { wait: 1 });
      radio.say('a7', { wait: 1.4 });
    },
    up() {
      if (player.p.z < -24 && !this.k) {
        this.k = 1;
        spawn('lurk', world.cx(-78) + 9, -78);
        for (let i = 0; i < 2; i++) spawn('sac', world.cx(-100) + range(-9, 9), -100 - i * 5);
      }
      return player.p.z < -80;
    },
  },
  {
    in() {
      objective('o3');
      radio.say('a8');
      ridgeLine(-134, 11, 6.2);
      perched(-128, 1);
      perched(-136, -1);
      snd.roar(0.7);
      setGoal(null);
      tip('#ba');
    },
    up() {
      if (beatT > 12 && player.hp > 80 && !this.d) { this.d = 1; tip('#bo'); radio.say('a9'); }
      // the storm of spores comes in over the ridge with them
      world.spores = !this.s ? 0 : beatT < 34 ? 1 : 0.25;
      if (beatT > 6 && !this.s) {
        this.s = 1;
        wave(9, { over: 26, type: 'sac', at: () => [world.cx(-150) + range(-20, 20), range(-160, -146)] });
        wave(2, { over: 20, type: 'lurk', at: () => [player.p.x + range(-16, 16), player.p.z - 26] });
        wave(5, { over: 18, do: () => perched(player.p.z - range(20, 44), rand() < 0.5 ? 1 : -1) });
        snd.roar(1);
        wave(170, { over: 24, pow: 0.8, sp: 0.03, at: () => [world.cx(-150) + range(-32, 32), range(-172, -146)] });
        wave(14, { over: 16, type: 'flyer', at: alongPath(-160) });
      }
      objective('o3', max(0, ceil(K(150)) - beatKills));
      return this.s && (beatKills >= K(150) || (beatT > 15 && !foesLeft()));
    },
  },
  { ...supplies(() => world.cx(player.p.z - 9), () => player.p.z - 9, 'a10'), },
  {
    in() {
      world.spores = 0;
      radio.say('a11');
      world.nestAt.forEach(([off, i]) => {
        const e = world.cx(i) + off;
        growNest(e, i, 620);
        for (let r = 0; r < 2; r++) spawn('spitter', e + range(-7, 7), i - 8 - range(0, 6));
      });
      this.c = 0;
    },
    up(i) {
      const t = nests.filter((e) => e.hp > 0), e = t[0];
      objective('o4', t.length);
      if (e) player.p.z = max(player.p.z, e.z - 9);
      if ((this.c -= i) < 0 && foesLeft() < K(34)) {
        this.c = 2;
        if (e && abs(e.z - player.p.z) < 62) {
          for (let n = 0; n < 4; n++) spawn('skitter', e.x + range(-3, 3), e.z + range(-3, 3), { emerge: 1 });
          if (rand() < 0.3) spawn('sac', e.x + range(-3, 3), e.z - 5);
          if (e.z < -240 && !e.lk && abs(e.z - player.p.z) < 40) e.lk = spawn('lurk', e.x + 4, e.z + 8);
        }
      }
      if (e) setGoal(v3(e.x, e.y + 2.5, e.z));
      return !t.length;
    },
  },
  {
    in() {
      objective('o5');
      setGoal(at(-352));
      radio.say('a13');
      this.n = 0;
    },
    up() {
      if (player.p.z < -334 && !this.s) {
        this.s = 1;
        resetBeatT();
        setGoal(null);
        reviveSquad();
        snd.roar(1);
        wave(150, { over: 15, pow: 0.75, sp: 0.05, at: () => [world.cx(-402) + range(-34, 34), range(-424, -396)] });
        wave(8, { over: 14, type: 'sac', at: () => [world.cx(-402) + range(-22, 22), range(-416, -396)] });
        perched(-380, 1);
        perched(-376, -1);
      }
      if (this.s && beatT > 5 && !this.m) { this.m = 1; player.strikes = 2; radio.say('a12', { urgent: 1 }); tip('#bs'); }
      // nobody marks it: the carrier fires on its own eyes
      if (this.m && beatT > 17 && player.strikes === 2) { player.strikes = 1; orbital(world.cx(-384), -384); }
      if (this.s) objective('o5', max(0, ceil(K(130)) - beatKills));
      return this.s && beatT > 14 && (beatKills >= K(130) || !foesLeft());
    },
  },
  {
    in() {
      clearQueue();
      reviveSquad();
      objective('o6');
      setGoal(at(-470));
      this.c = 2;
      ship.visible = true;
      ship.position.set(world.cx(-420), world.ground(world.cx(-420), -420), -420);
      ship.rotation.set(0, 0, 0);
      ship.ramp.rotation.x = -0.43;
    },
    up(i) {
      if ((this.c -= i) < 0 && foesLeft() < K(22) && !cine.on) {
        this.c = 3.6;
        const t = player.p.z - 34;
        for (let e = 0; e < 6; e++) spawn(rand() < 0.2 ? 'flyer' : 'skitter', world.cx(t) + range(-1, 1) * world.half(t) * 0.7, t + range(-6, 6), { emerge: 1 });
      }
      if (rand() < i * 1.2) snd.beep();
      // it does not stay where it is
      if (!this.g && player.p.z < -436) { this.g = 1; setGoal(at(-520)); radio.say('a13'); }
      if (player.p.z < -478 && !this.v) {
        this.v = 1;
        setGoal(null);
        clearQueue();
        quietNow();
        const x = world.cx(-556) + 6, z = -556, y = world.ground(x, z);
        const N = showNera({ x, y, z, yaw: PI * 0.62, s: 1.5, crack: 0.7, quiet: 1, look: { x: x - 40, y: 8, z: z - 30 } });
        N.walkTo = 1;
        snd.wail(0.5, 0, 0.5);
        const p = player.p.clone();
        radio.say('a14', { wait: 2.4 });
        shoot([
          { d: 3.2, f: (k) => [[p.x, p.y + 2.1, p.z], [nera.x, nera.y + 6, nera.z], mix(44, 25, smooth(0, 1, k))], end: () => { N.look = player.p; snd.wail(0.9, 0, 0.75); } },
          { d: 2.6, f: (k) => [[p.x, p.y + 2.1, p.z], [nera.x, nera.y + 7, nera.z], mix(17, 14, k)] },
        ], () => (this.k = 1));
        if (attract) this.k = 1;
      }
      if (nera.sil) { nera.vx = -3.2; nera.vz = -1.2; nera.x += nera.vx * i; nera.z += nera.vz * i; nera.y = world.ground(nera.x, nera.z); }
      return this.k;
    },
  },
  {
    run: 1,
    in() {
      radio.say('a15');
      radio.say('a16');
      objective('o7');
      this.t = 48;
      setGoal(v3(ship.position.x, ship.position.y + 2.5, ship.position.z));
      snd.roar(1);
      wave(230, { over: 13, pow: 0.7, sp: 0.03, at: () => { const i = range(-2.7, -0.45); return [world.cx(-620) + cos(i) * range(50, 70), -580 + sin(i) * 36]; } });
      wave(20, { over: 10, type: 'flyer', at: alongPath(-600) });
      wave(12, { over: 16, type: 'sac', at: () => [world.cx(-570) + range(-26, 26), range(-582, -566)] });
      for (let i = 0; i < 3; i++) wave(1, { over: 1, type: 'brute', at: () => [world.cx(-600) + range(-30, 30), -604] });
      hideNera();
    },
    up(i) {
      if (beatT > 3.4 && !this.s) { this.s = 1; wave(70, { over: 30, at: () => [player.p.x + range(-26, 26), player.p.z - range(26, 40)] }); }
      this.t -= i;
      objective('o7', ceil(max(0, this.t)));
      if (this.t < 0) player.hp -= 9 * i;
      if (rand() < 0.4) lander(ship.position.x, ship.position.y, ship.position.z, 0.5);
      return abs(player.p.x - ship.position.x) < 2 && player.p.z > ship.position.z - 5 && player.p.z < ship.position.z + 6;
    },
  },
  {
    // out through the door gun
    in() {
      setGoal(null);
      leaveBehind();
      setAboard(1);
      ship.lift = 1;
      ship.position.set(world.cx(-420), world.ground(world.cx(-420), -420), -420);
      ship.ramp.rotation.x = PI / 2 * 0.96;
      this.h = ship.position.y;
      manDoor();
      player.yaw = ship.rotation.y + PI / 2;
      player.pitch = -0.15;
      radio.say('a17', { urgent: 1 });
      wave(150, { over: 24, pow: 0.9, sp: 0.02, at: () => { const z = min(-250, ship.position.z - range(38, 62)); return [world.cx(z) + range(-22, 22), z]; } });
      wave(34, { over: 26, type: 'flyer', at: () => [ship.position.x + range(-30, 30), ship.position.z - range(30, 55)] });
      wave(3, { over: 16, type: 'brute', at: () => { const z = ship.position.z - 50; return [world.cx(z) + range(-8, 8), z]; } });
    },
    up() {
      const t = beatT, T = 34, up = smooth(0, 4.5, t), z = -420 + max(0, t - 2.5) * 7.6 * smooth(2, 8, t), x = world.cx(z);
      ship.position.set(x + sin(t * 0.31) * 3, mix(this.h, world.ground(x, z) + 10.5 + sin(t * 0.5) * 1.6, up) + smooth(T, T + 5, t) * 34, z);
      ship.rotation.set(sin(t * 0.7) * 0.03, -PI / 2 * smooth(0.6, 4.2, t), -0.10 * up + sin(t * 0.9) * 0.035);
      if (t < 4.2) player.yaw = ship.rotation.y + PI / 2;
      player.p.set(ship.position.x, ship.position.y + 1.36, ship.position.z);
      seats();
      if (t < 5 || rand() < 0.2) lander(ship.position.x, world.ground(x, z), ship.position.z, 0.6);
      if (rand() < 0.4) snd.n({ f: 190, d: 0.3, g: 0.12 });
      snd.tape.hold('burn', 0.3);
      objective('o12', max(0, ceil(T - t)));
      if (t > T - 4 && !this.j) { this.j = 1; clearQueue(); radio.say('a18', { urgent: 1, wait: 2.2 }); radio.say('a19', { wait: 4 }); }
      if (t > T + 6.5 || (t > T + 2 && !radio.busy)) { leaveRide(); return 'next'; }
    },
  },
];
/** the squad along the far wall, whichever way the ship lies */
function seats() {
  let k = 0;
  for (const s of squad) {
    if (s.hp <= 0 && !s.seat) { s.y = -99; continue; }
    const p = ship.localToWorld(v3(1.22, 1.36, -3.6 + k++ * 1.25));
    Object.assign(s, { x: p.x, y: p.y, z: p.z, yaw: ship.rotation.y + PI / 2, seat: 1, out: 9, clip: 'seat', hp: max(s.hp, 60) });
  }
}

/* ---- */
const port = { left: 0 };
const CH2 = () => [
  {
    in() {
      holdThe(1.5);
      makeSquad(10, 0, 5);
      player.p.set(0, 0, 6);
      player.yaw = 0;
      player.pitch = 0;
      story.ships = 0;
      story.choice = '';
      port.left = 0;
      objective('o8', '0 / 3');
      radio.say('b1', { wait: 0.8 });
      radio.say('b2', { wait: 5 });
      shoot([{ d: 3.8, f: (k) => [[mix(-6, -2.5, k), mix(11.5, 8.6, k), 50.5], [mix(3, 1, k), mix(4.6, 3.2, k), 0], 50] }, { d: 2.2, f: (k) => [[7.9, 1.2, 14.6 - k * 0.4], [7.2, 2.4, 3], 40] }]);
      wave(8, { over: 1, at: () => [range(-12, 12), -64] });
      wave(170, { over: 34, pow: 0.85, sp: 0.07, at: () => [range(-15, 15), range(-108, -86)] });
      // rolled down the middle of the street, for whoever is watching the crowd and not the ground
      later(16, () => wave(5, { over: 6, type: 'sac', at: () => [range(-9, 9), -90] }));
    },
    up() { return beatKills >= K(150) || (beatT > 36 && !foesLeft()); },
  },
  {
    in() {
      launchShuttle(0);
      reviveSquad();
      radio.say('b7');
      radio.say('b3', { wait: 1.5 });
      wave(44, { over: 18, at: () => [range(-14, 14), range(-100, -80)] });
      wave(16, { over: 14, type: 'flyer', at: () => [range(-30, 30), -60] });
      this.l = this.r = 0;
    },
    up() {
      // what he says comes true a few seconds after he says it
      if (beatT > 5 && !this.l) { this.l = 1; wave(66, { over: 15, sp: 0.05, at: () => [-34 - range(0, 12), range(-18, 2)] }); radio.say('b4', { wait: 5 }); }
      if (beatT > 14 && !this.r) { this.r = 1; radio.say('b5', { urgent: 1 }); }
      if (beatT > 18 && this.r === 1) { this.r = 2; wave(66, { over: 17, sp: 0.05, at: () => [34 + range(0, 12), range(-18, 2)] }); radio.say('b6', { wait: 5 }); }
      return this.r > 1 && (beatKills >= K(162) || (beatT > 34 && !foesLeft()));
    },
  },
  supplies(() => -3.5, () => 9, 'b7'),
  {
    in() {
      objective('o8', '1 / 3');
      radio.say('b8');
      radio.say('b9', { wait: 4 });
      later(3.4, () => { snd.roar(1); wave(3, { over: 14, type: 'brute', at: () => [range(-10, 10), -80] }); });
      wave(110, { over: 34, sp: 0.09, at: () => [range(-15, 15), range(-104, -80)] });
    },
    up() { return beatT > 8 && ((beatKills >= K(98) && !foes.some((i) => !i.dead && i.type === 'brute')) || (beatT > 22 && !foesLeft())); },
  },
  {
    in() {
      launchShuttle(1);
      reviveSquad();
      player.hp = 200;
      player.strikes = max(player.strikes, 1);
      radio.say('b10');
      this.t = port.left ? min(56, port.left + 8) : 56;
      this.c = this.k = 0;
    },
    up(i) {
      port.left = this.t -= i;
      const ask = this.t < 41 && this.t > 0;
      objective(ask ? 'o13' : 'o8', ceil(max(0, this.t)));
      if ((this.c -= i) < 0 && this.t > 5 && foesLeft() < K(205)) {
        this.c = 0.3;
        const t = (rand() * 4) | 0, e = t === 0 ? [-34, range(-18, 4)] : t === 1 ? [34, range(-18, 4)] : [range(-15, 15), range(-100, -78)];
        for (let n = 0; n < 2; n++) spawn(rand() < 0.07 ? 'spitter' : rand() < 0.08 ? 'flyer' : 'skitter', e[0] + range(-3, 3), e[1] + range(-3, 3));
        if (rand() < 0.012) spawn('brute', range(-8, 8), -84);
      }
      if (ask && !this.a) {
        this.a = 1;
        radio.say('b11', { urgent: 1 });
        radio.say('b12', { wait: 3 });
        setGoals([{ p: v3(0, 2.2, 22), key: 'ship' }, { p: v3(HUT[0], 1.8, HUT[1]), key: 'signal' }]);
        snd.beep();
      }
      if (ask && rand() < i * 0.8) snd.beep();
      const there = ask && hypot(player.p.x - HUT[0], player.p.z - HUT[1]) < 3.4;
      this.k = clamp(this.k + (there ? i / 2 : -i));
      setGoals.fill?.(1, this.k);
      if (this.k >= 1) { story.choice = 'signal'; return true; }
      if (this.t <= 0) { story.choice = 'guard'; return true; }
    },
  },
  {
    in() {
      setGoals([]);
      port.left = 0;
      this.guard = story.choice !== 'signal';
      this.f = 0;
      clearQueue();
      hideNera();
      if (this.guard) {
        launchShuttle(2);
        U.uFlash.value = 1;
        snd.thunder(1);
        dropHorde(0.8);
        radio.say('b16', { urgent: 1 });
        later(4.2, () => {
          showNera({ x: -31, y: 25.6, z: -44, yaw: PI * 0.9, s: 1.15, crack: 0.6, quiet: 1, look: player.p, roof: 25.6 });
          radio.say('b17', { voice: 'jun' });
          radio.say('b18');
          const p = player.p.clone();
          shoot([{ d: 3.4, f: (k) => [[2, 1.95, 3.5], [-30, 30, -44], mix(40, 24, smooth(0, 1, k))] }, { d: 2.6, f: (k) => [[-22, 27.5, -34 + k], [-31, 30.4, -44], mix(46, 40, k)] }]);
        });
      } else {
        // the fourth time it was not true
        radio.say('b13', { urgent: 1, voice: 'jun' });
        radio.say('b14', { wait: 1 });
        later(0.7, () => {
          snd.wail(1, 0, 0.6);
          for (let e = 0; e < K(34); e++) { const a = (e / K(34)) * 6.28, r = range(6, 12); spawn('skitter', clamp(HUT[0] + sin(a) * r, -21, 21), HUT[1] + cos(a) * r, { emerge: 1 }); }
          for (let e = 0; e < 2; e++) spawn('lurk', HUT[0] - 8 + e * 3, HUT[1] + 8 - e * 14);
        });
        later(3.2, () => {
          const s = shuttles[2];
          s.fly = 0.01;
          s.doom = 1;
          shoot([{ d: 4.4, f: (k) => [[10, 1.7, 14], [s.position.x, s.position.y + 3, s.position.z], mix(50, 42, k)] }]);
          for (let n = 0; n < 8; n++) spawn('flyer', s.position.x + range(-9, 9), 30 + range(-5, 5));
          later(2.7, () => {
            const p = s.position;
            for (let n = 0; n < 4; n++) later(n * 0.22, () => explodeAt(p.x + range(-3, 3), p.y + range(1, 4), p.z + range(-3, 3), 7, 60, { k: 1.8 }));
            s.fall = 1;
          });
          radio.say('b15', { wait: 4.4 });
        });
      }
    },
    up() {
      if (rand() < 0.03 && this.guard) U.uFlash.value = 1;
      if (this.guard) return beatT > 12.5 && !cine.on && !radio.busy ? 'next' : false;
      objective('o8', '2 / 3');
      return beatT > 11 && !cine.on && (foesLeft() < K(9) || beatT > 34) ? 'next' : false;
    },
  },
];
/** the dock warehouse, where the signal is */
export const HUT = [17, -29];

/* ---- */
const CH3A = () => [
  {
    in() {
      makeSquad(8, 0, 20);
      const z = player.p.z;
      const w = getWalker() && !getWalker().wreck ? getWalker() : standWalker(0, z);
      mount(w);
      player.yaw = player.pitch = 0;
      objective('o14');
      setGoal(v3(0, 4, -146));
      radio.say('c1', { wait: 0.6 });
      radio.say('c2', { wait: 3.4 });
      radio.say('c3', { wait: 5 });
      if (z > 10) shoot([{ d: 3.4, f: (k) => [[mix(5.5, 3.4, k), 0.7, z - 7 + k], [0, mix(2.2, 3.4, k), z], 44] }]);
      this.c = 1;
      this.n = 0;
      [[-9, -44, 1], [9, -78, 1], [-3, -112, 1]].forEach(([x, q]) => { if (q < z - 12) growNest(x, q, 900); });
      wave(60, { over: 14, sp: 0.06, at: () => [range(-16, 16), z - range(56, 84)] });
    },
    up(i) {
      const z = player.p.z, t = nests.filter((n) => n.hp > 0);
      objective('o14', t.length || '');
      this.run = !t.length;
      if ((this.c -= i) < 0 && z > -128 && foesLeft() < K(120) && !cine.on) {
        // with the last nest gone they thin out, and the street belongs to whoever walks it
        this.c = t.length ? 1.1 : 4;
        for (let n = 0; n < 5; n++) spawn(rand() < 0.08 ? 'spitter' : rand() < 0.1 ? 'flyer' : rand() < 0.07 ? 'sac' : 'skitter', range(-18, 18), z - range(46, 66));
        const e = t[0];
        if (e && e.z > z - 60) for (let n = 0; n < 3; n++) spawn('skitter', e.x + range(-3, 3), e.z + range(-3, 3), { emerge: 1 });
      }
      for (const [q, f] of [[-26, () => wave(1, { over: 1, type: 'brute', at: () => [4, z - 60] })], [-62, () => { wave(2, { over: 5, type: 'brute', at: () => [range(-8, 8), z - 60] }); radio.say('c4', { voice: ghost() }); }], [-100, () => { wave(2, { over: 3, type: 'brute', at: () => [range(-8, 8), z - 46] }); wave(60, { over: 8, at: () => [range(-16, 16), z - range(40, 52)] }); radio.say('c5'); }]]) if (z < q && this.n > q) { this.n = q; f(); }
      // the ones left standing hold the street shut
      if (t.length) player.p.z = max(player.p.z, t[0].z - 7);
      if (z < -140) return 'part';
    },
  },
];
export const hall = { ph: 1 };
const CH3B = () => [
  {
    in() {
      world.open = 0;
      hall.ph = 1;
      makeSquad(8, 0, 11);
      mount(getWalker() || standWalker(0, 9, 0, 2400));
      player.yaw = player.pitch = 0;
      objective('o9');
      player.sh = player.shMax;
    },
    up() {
      if (beatT > 1.5 && rand() < 0.05) { player.shake = max(player.shake, 0.2); snd.n({ f: 120, d: 0.25, g: 0.5 }); }
      return beatT > 3.4;
    },
  },
  {
    in() {
      setGoal(null);
      objective('o9');
      summonQueen();
      if (hall.ph > 1) {
        // the fight goes on from where she had been brought to
        Object.assign(boss, { ph: hall.ph, st: 'stalk', z: -18, shells: 0, mask: (1 << 5) | (1 << 6), hp: boss.max * [1, 0.64, 0.31][hall.ph - 1] });
        world.open = 1;
        world.phase(hall.ph);
      } else {
        world.phase(1);
        later(0.4, () => radio.say('c4', { voice: ghost(), any: 1 }));
        shoot([
          { d: 3.3, f: (k) => [[mix(-4.5, -3.2, k), 0.8, -14], [0, mix(2.4, 4.2, k), -30], 48] },
          { d: 2.9, f: (k) => [[mix(2.4, 1.2, k), 2.2, -10.5], [boss.x, mix(6.2, 5.4, k), boss.z], mix(40, 34, k)] },
        ]);
      }
    },
    up() {
      hall.ph = boss.ph;
      return boss.end;
    },
  },
  {
    in() {
      clearQueue();
      dropHorde(1);
      clearHazards();
      leaveRide();
      const J = world.jun, W = getWalker();
      // nothing stands between him and whoever is looking
      if (W && hypot(W.x - J.x, W.z - J.z) < 11) { W.x = 11.5; W.z = J.z - 9; }
      radio.say('c11', { wait: 1.6 });
      radio.say('c12', { wait: 4 });
      objective('o10', '');
      this.k = 0;
      this.c = 5;
      later(1.4, () => shoot([{ d: 2.8, f: (k) => [[mix(2.6, 1.6, k), 1.4, J.z - 5.4 + k], [J.x, mix(1.6, 3.6, k), J.z], 44] }]));
      later(1.5, () => world.wake(1));
      setGoal(v3(J.x, 2, J.z - 2.2));
      reviveSquad();
    },
    up(i) {
      const J = world.jun, in_ = hypot(player.p.x - J.x, player.p.z - J.z) < 6.2;
      if (cine.on || beatT < 2) return false;
      this.k = clamp(this.k + (in_ ? i / 26 : -i / 40));
      world.signal = this.k;
      objective('o10', Math.round(this.k * 100));
      if (rand() < i * (1 + this.k * 4)) snd.beep();
      if ((this.c -= i) < 0 && this.k < 0.93 && foesLeft() < K(70)) {
        this.c = 1.25;
        const side = rand() < 0.5;
        for (let n = 0; n < 6; n++) spawn(rand() < 0.08 ? 'sac' : 'skitter', side ? range(-5, 5) : range(-17, 17), side ? -33 - range(0, 4) : range(-26, -16), side ? {} : { emerge: 1 });
        if (rand() < 0.1) spawn('spitter', range(-8, 8), -33);
      }
      return this.k >= 1;
    },
  },
  {
    in() {
      setGoal(null);
      clearQueue();
      dropHorde(1);
      clearLate();
      objective('o10', 100);
      const J = world.jun, good = goodEnd();
      radio.clear();
      this.s = 0;
      this.good = good;
      radio.say('c13', { wait: 0.8, any: 1, keep: 30 });
      if (good) {
        radio.say('c14', { wait: 4.4, any: 1, keep: 30 });
        radio.say('c15', { wait: 9, any: 1, keep: 30 });
        squad.forEach((s, n) => { if (s.hp > 0) Object.assign(s, { x: J.x - 5 + n * 1.5, z: J.z - 7 - (n % 3), clip: 'idle' }); });
        holdThe(J.z - 8);
        shoot([
          { d: 4.6, f: (k) => [[mix(-0.7, -0.35, k), mix(2.5, 2.9, k), J.z - 3 + k * 0.7], [J.x, 2.95, J.z], mix(40, 34, k)] },
          { d: 4.2, f: (k) => [[mix(-7, -5.5, k), 1.7, J.z - 12], [J.x + 1, 2.2, J.z - 3], 44], end: () => (this.dawn = 1) },
          { d: 5.2, f: (k) => [[mix(3, 1, k), mix(2, 3, k), J.z - 2.5], [mix(-9, -13, k), 4.6, -12], 58] },
        ]);
      } else {
        later(3.1, () => { radio.clear(); world.cutOut(); snd.zap(1); U.uFlash.value = 0; });
        later(4.7, () => { Object.assign(boss, { ghost: 1, x: 1.5, z: J.z - 15, y: 0 }); if (boss.gait) boss.gait.set = false; });
        later(5.6, () => { radio.say('c16', { voice: 'rin', any: 1, urgent: 1 }); });
        later(9, () => radio.say('c17', { any: 1, keep: 30 }));
        shoot([
          { d: 4.8, f: (k) => [[mix(-0.7, -0.35, k), mix(2.5, 2.9, k), J.z - 3 + k * 0.7], [J.x, 2.95, J.z], mix(40, 34, k)] },
          { d: 4.4, f: (k) => { const b = boss; return [[mix(b.x + 5, b.x + 3.6, k), 1.4, b.z + 5.4 - k], [b.x, mix(3, 4.4, k), b.z], 42]; } },
          { d: 4, f: (k) => [[mix(0, 0.6, k), 1.95, J.z - 1.5], [0, 1.6, -20], 60] },
        ]);
      }
    },
    up(i) {
      if (this.good) world.dawn(clamp((world.dawned || 0) + (this.dawn ? i / 3.2 : 0)));
      else if (boss.ghost) { boss.kneel *= 1 - min(1, i * 1.2); boss.look = cineEye; boss.st = 'ghost'; boss.crack = 0; }
      if (beatT > 13.4 && !cine.on) return (showEnd(this.good), 'end');
    },
  },
];
const cineEye = v3(0, 1, 12);
export const CHAPTERS = { 1: CH1, 2: CH2, 3: (p) => (p ? CH3B() : CH3A()), seat: (z) => mount(standWalker(0, z, 0, 2400)) };
