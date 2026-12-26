import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Frustum,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  TextureLoader,
  Vector3,
} from 'three';
import { smoothstep, skitterClips, spitterClips, flyerClips, bruteClips, soldierClips, gunPoints, bakeClips } from './anim.js';
import { QUALITY, Gfx, U, stdMat } from './render.js';
import { Sound } from './audio.js';
import { MuzzleFlash, makeInjector } from './viewmodel.js';
import { POWERS, WeakMarks, power, zoomFov } from './optics.js';
import { whole, setAniso, loadTex, loadBin, Crowd, plainGeo } from './crowd.js';
import { text, pick, isKO } from './text.js';
import { worldCity, worldHall, loadCNO, ormMat, boneGeo } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldCanyon } from './canyon.js';
import { Radio } from './radio.js';
import { NAMED, PERKS, RANK, alive, offered, rank, readStory, recallStory, setStory, snapshot, story, writeStory } from './story.js';
import { boss, clearBoss, drawQueen, hurtQueen, loadQueen, stepQueen, updateQueen } from './queen.js';
import { clearHazards, hazards, inside, orbital, updateHazards } from './hazards.js';
import { blastGear, clearGear, clearLate, dropWalker, forts, getWalker, holdDoor, hurtFort, later, leaveRide, loadGear, mendAll, noBot, props, ride, rideEye, rideFire, rockets, shotProp, stepLate, stomp, supply, updateGear, wreckRide } from './gear.js';
import { cine, cut, frameCine, stepCine } from './cine.js';
import { CHAPTERS, SET, foesLeft, hall } from './chapters.js';
import { NAMES } from './lines.js';
import { sacClips, lurkClips, Quills } from './vesk.js';
import { hero } from './hero.js';
import { Fx } from './fx.js';

var { sin: sin, cos: cos, abs: abs, min: min, max: max, PI: PI, exp: exp, hypot: hypot, atan2: atan2, random: rand } = Math,
  vec3 = (i = 0, t = 0, e = 0) => new Vector3(i, t, e),
  range = (i, t) => i + (t - i) * rand(),
  clamp = (i, t = 0, e = 1) => min(e, max(t, i)),
  smooth = smoothstep,
  wrapAngle = (i) => ((((i + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI,
  qsel = (i) => document.querySelector(i),
  TOUCH = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1,
  quality = TOUCH ? QUALITY.mid : (navigator.hardwareConcurrency || 4) >= 8 ? QUALITY.high : QUALITY.mid,
  gfx = new Gfx(qsel('#c'), quality),
  cam = gfx.cam,
  snd = new Sound(),
  scene = new Scene(),
  gunScene = new Scene(),
  gunCam = new PerspectiveCamera(50, 1, 0.02, 8);
setAniso(min(6, gfx.r.capabilities.getMaxAnisotropy()), quality.lodBias ? 1024 : 2048);
var world = null,
  fx;
var now = 0;
var slowmo = 0,
  attract = true,
  // the game plays itself and someone looks on; their hands are theirs again at a touch
  watching = false,
  held = false,
  busy = true,
  kinds = {},
  lib = {},
  KIND = {
    skitter: {
      hp: 40,
      sp: 7.6,
      reach: 2.4,
      dmg: 13,
      r: 0.8,
      n: 300,
      die: ['dieA', 'dieB', 'dieC', 'dieD', 'dieE'],
      z: [
        ['head', 0.66, 0, 0.88, 0.3, 2.4, [2]],
        ['body', 0.1, 0, 0.9, 0.42, 1, null],
        ['abd', -0.58, 0, 0.92, 0.38, 1, [1, 17, 18, 19]],
        ['sl', 0.45, -0.42, 1.5, 0.3, 0.6, [11, 12, 13]],
        ['sr', 0.45, 0.42, 1.5, 0.3, 0.6, [14, 15, 16]],
        ['l1', 0.42, -0.55, 0.6, 0.26, 0.6, [3, 4]],
        ['l2', 0.42, 0.55, 0.6, 0.26, 0.6, [5, 6]],
        ['l3', -0.62, -0.56, 0.6, 0.26, 0.6, [7, 8]],
        ['l4', -0.62, 0.56, 0.6, 0.26, 0.6, [9, 10]],
      ],
    },
    spitter: {
      hp: 130,
      sp: 4.2,
      reach: 26,
      dmg: 24,
      r: 1.2,
      n: 40,
      die: ['dieA', 'dieB', 'dieC'],
      z: [
        ['head', 0.62, 0, 1.75, 0.42, 2, [2]],
        ['body', 0.1, 0, 1.3, 0.5, 1, null],
        ['sac', -0.6, 0, 0.95, 0.62, 1.5, [13]],
      ],
    },
    brute: {
      hp: 1700,
      sp: 3.4,
      reach: 4.6,
      dmg: 46,
      r: 2.4,
      n: 8,
      die: ['dieA'],
      z: [
        ['plate', 2.3, 0, 1.5, 1.05, 0.22, null],
        ['body', 0.6, 0, 1.7, 1.35, 0.45, null],
        ['flesh', -1.2, 0, 1.3, 1.3, 1.5, null],
      ],
    },
    flyer: {
      hp: 55,
      sp: 10,
      reach: 2.6,
      dmg: 12,
      r: 1.1,
      n: 40,
      die: ['dieA'],
      z: [
        ['body', 0.1, 0, 0, 0.75, 1, null],
        ['wl', 0, -1.3, 0.1, 0.6, 0.7, [3, 5]],
        ['wr', 0, 1.3, 0.1, 0.6, 0.7, [4, 6]],
      ],
    },
    // rolls shut and comes on like a wheel; a round through the plates drops it, one through the sacs along its side sets it off
    sac: {
      hp: 84,
      sp: 3.6,
      reach: 2.1,
      dmg: 58,
      r: 0.85,
      n: 36,
      die: ['dieA', 'dieB'],
      z: [
        ['shell', 0, 0, 0.62, 0.56, 0.75, null],
        ['sac', 0.25, -0.5, 0.72, 0.24, 2, null],
        ['sac', 0.25, 0.5, 0.72, 0.24, 2, null],
        ['sac', -0.35, -0.5, 0.7, 0.24, 2, null],
        ['sac', -0.35, 0.5, 0.7, 0.24, 2, null],
      ],
    },
    // goes under the floor, where only the swell of it shows
    lurk: {
      hp: 430,
      sp: 7.4,
      reach: 5,
      dmg: 36,
      r: 1.2,
      n: 6,
      die: ['dieA', 'dieB'],
      z: [
        ['shell', 0, 0, 0.7, 0.62, 0.55, null],
        ['shell', -0.1, 0, 1.6, 0.55, 0.55, null],
        ['belly', 0.42, 0, 1.3, 0.34, 1.6, null],
        ['belly', 0.42, 0, 2.2, 0.32, 1.6, null],
        ['shell', -0.05, 0, 2.5, 0.5, 0.55, null],
        ['maw', 0, 0, 3.3, 0.55, 1.8, null],
      ],
    },
  },
  // what each of the squad does not carry: 14 pack, 15 tanks, 16 apron, 17 scarf and glass, 18 carbine, 19 cutter, 20 sprayer, 21 long rifle
  KIT = { grunt: [15, 16, 17, 19, 20, 21], medic: [14, 16, 17, 18, 19, 21], heavy: [14, 15, 17, 18, 20, 21], spotter: [15, 16, 18, 19, 20] },
  BARREL = { grunt: 'muzzle', medic: 'foam', heavy: 'cutter', spotter: 'long' },
  maskOf = (i) => i.reduce((t, e) => t | (1 << e), 0),
  player = {
    p: vec3(),
    v: vec3(),
    yaw: 0,
    pitch: 0,
    hp: 200,
    sh: 100,
    shMax: 100,
    ammo: 40,
    mag: 40,
    rel: 0,
    relT: 1.7,
    cool: 0,
    ads: 0,
    gr: 1,
    stim: 0, // seconds of the drug left
    shot: 0, // seconds since the needle was called for; 0 when no injection is under way
    tired: 0, // seconds of the crash after it
    beat: 0,
    breathT: 0,
    mist: 0,
    zoom: 0, // which of POWERS
    zx: 2.5,
    lungs: 1,
    gp: vec3(), // recoil: where the gun is, and how fast it moves
    gv: vec3(),
    steady: 0,
    heat: 0,
    foam: 0,
    dash: 0,
    dcd: 0,
    dv: vec3(),
    air: 0,
    vy: 0,
    kick: 0,
    kv: 0,
    shake: 0,
    bob: 0,
    sprint: 0,
    hurtT: 0,
    hurtA: 0,
    dmgV: 0,
    spread: 0,
    last: 9,
    up: {},
    kills: 0,
    deaths: 0,
    assist: 1,
    lean: 0,
    swx: 0,
    swy: 0,
    tp: 0,
    fire: 0,
    dead: 0,
    strikes: 0, // times the carrier can still be asked
  },
  input = {
    mx: 0,
    mz: 0,
    lx: 0,
    ly: 0,
    fire: 0,
    ads: 0,
    gren: 0,
    hold: 0, // right button held
    tog: 0, // scope left on by a key or a button
    stim: 0,
    strike: 0,
    dash: 0,
    jump: 0,
    rel: 0,
    sprint: 0,
  },
  foes = [],
  corpses = [],
  squad = [],
  grenades = [],
  nests = [],
  queue = [],
  chapter = 1,
  beat = 0,
  beatT = 0,
  beats = [],
  shuttles = [],
  ship = null,
  tokens = 0,
  shuttleN = 0,
  boltT = 6,
  hud = {
    hp: qsel('#hp i'),
    sh: qsel('#sh i'),
    am: qsel('#am b'),
    mg: qsel('#am span'),
    obj: qsel('#obj span'),
    cnt: qsel('#obj b'),
    sub: qsel('#sub'),
    x: qsel('#x'),
    hm: qsel('#hm'),
    boss: qsel('#boss'),
    bb: qsel('#boss i'),
    mk: qsel('#mk'),
    mk2: qsel('#mk2'),
    gr: qsel('#bg circle'),
    od: qsel('#bo circle'),
    lens: qsel('#lens'),
    rg: qsel('#rg'),
    pw: qsel('#pw'),
    br: qsel('#br i'),
    tip: qsel('#tip'),
    hud: qsel('#hud'),
    ttl: qsel('#ttl'),
    card: qsel('#card'),
  },
  radio = new Radio({
    gone: (id) => !alive(id) || squad.some((e) => e.id === id && e.hp <= 0),
    show(who, line, id) {
      if (attract) return;
      if (who) hud.sub.innerHTML = `<i>${who}</i>${line}`;
      hud.sub.className = who ? 'on' + (id === 'jun' || id === 'nera' ? ' far' : '') : '';
    },
    voice: (e) => (attract || simming ? 0 : snd.voice(e)),
  }),
  objective = (i, t = '') => {
    hud.obj.textContent = text(i);
    hud.cnt.textContent = t;
  },
  goal = null,
  goals = [],
  tmpA = vec3(),
  tmpB = vec3(),
  tmpC = vec3(),
  frustum = new Frustum(),
  tmpM = new Matrix4();
function drawHud(i) {
  hud.hp.style.transform = `scaleX(${clamp(player.hp / 200)})`;
  let rd = ride && ride.kind === 'walker';
  hud.sh.style.transform = `scaleX(${clamp(rd ? ride.hp / ride.max : player.sh / player.shMax)})`;
  hud.sh.parentNode.className = rd ? 'ride' : '';
  hud.hp.parentNode.className = player.foam > 0 ? 'foam' : '';
  hud.am.textContent = hero || ride || player.rel > 0 ? '' : player.ammo;
  hud.mg.style.transform = `scaleX(${ride ? 1 - ride.heat : player.rel > 0 ? 1 - player.rel / player.relT : player.ammo / player.mag})`;
  hud.mg.className = ride && ride.over ? 'over' : '';
  hud.hud.classList.toggle('riding', !!ride);
  hud.hud.classList.toggle('door', !!ride && ride.kind === 'door');
  qsel('#bs').className = 'ab' + (player.strikes > 0 ? ' rdy' : ' none');
  qsel('#bs b').textContent = player.strikes > 1 ? player.strikes : '';
  hud.gr.style.strokeDashoffset = 100 - 100 * clamp(player.gr);
  hud.od.style.strokeDashoffset = 100 - 100 * clamp(player.stim > 0 ? player.stim / STIM.time : player.tired > 0 ? 1 - player.tired / STIM.crash : 1);
  qsel('#bg').classList.toggle('rdy', player.gr >= 1);
  qsel('#bo').className = 'ab' + (player.stim > 0 ? ' hot' : canStim() ? ' rdy' : ' low');
  drawLens(i);
  drawTip(i);
  if (hero) hero.hud(i);
  else drawMates();
  let t = 7 + player.spread * 90 + player.kick * 12;
  hud.x.style.setProperty('--s', t + 'px');
  hud.x.style.opacity = player.ads > 0.7 || player.sprint > 0.6 ? 0 : 1;
  if (boss) {
    hud.bb.style.transform = `scaleX(${clamp(boss.hp / boss.max)})`;
  }
  hud.boss.style.opacity = boss && boss.on && boss.st !== 'enter' && !boss.end ? 1 : 0;
  [goals[0] ? goals[0].p : goal, goals[1] && goals[1].p].forEach((g, k) => {
    let mk = k ? hud.mk2 : hud.mk;
    if (!g || attract || cine.on) return void (mk.style.opacity = 0);
    tmpA.copy(g);
    let e = tmpA.distanceTo(player.p);
    tmpA.project(cam);
    let n = tmpA.x,
      s = tmpA.y;
    if (tmpA.z > 1) {
      n = -n;
      s = -1;
    }
    // the radio speaks from the top of a phone
    if (TOUCH && innerHeight > innerWidth) s = min(s, 0.6);
    let r = max(abs(n) / 0.86, abs(s) / 0.72, 1);
    n /= r;
    s /= r;
    mk.style.transform = `translate(${(n * 0.5 + 0.5) * innerWidth}px,${(-s * 0.5 + 0.5) * innerHeight}px)`;
    mk.lastElementChild.textContent = goals[k] ? text(goals[k].key) : e > 6 ? Math.round(e) : '';
    mk.style.opacity = e > 4 || goals[k] ? 1 : 0;
    mk.style.setProperty('--k', goals[k] ? goals[k].fill || 0 : 0);
  });
}
var lensT = 0,
  lensAt = 0,
  scoped = () => player.ads > 0.7 && !player.tp && !player.dead;
/** range, power and breath, set around the lens */
function drawLens(i) {
  let on = scoped() && !attract;
  hud.lens.className = on ? 'on' : '';
  qsel('#ba').classList.toggle('rdy', !!input.tog || on);
  if (!on) return;
  hud.lens.style.setProperty('--r', min(0.43 * innerHeight, 0.44 * innerWidth) + 'px');
  if ((lensT -= i) < 0) {
    lensT = 0.12;
    cam.getWorldDirection(tmpC);
    let t = raycast(cam.position, tmpC, 400);
    lensAt = t.t < 399 ? t.t : 0;
    hud.rg.className = t.e || t.n || t.b ? 'foe' : '';
  }
  hud.rg.textContent = lensAt ? Math.round(lensAt) + ' m' : '';
  hud.pw.textContent = POWERS[player.zoom] + '×';
  hud.br.style.transform = `scaleX(${player.lungs})`;
  hud.br.parentNode.style.opacity = player.lungs < 0.99 ? 1 : 0;
}
/** what can be hit to some effect, ringed while the scope is up */
function markWeak() {
  let k = gfx.u.scope.value,
    list = [];
  if (k > 0.02) {
    for (let e of foes)
      if (!e.dead && e.st !== 'bur') {
        let d = hypot(e.x - cam.position.x, e.z - cam.position.z);
        if (d > 130) continue;
        let z = null;
        for (let q of e.T.z) if (q[5] >= 1.4 && !(q[6] && e.mask & maskOf(q[6]))) z = z && z[5] > q[5] ? z : q;
        if (!z) continue;
        let s = sin(e.yaw),
          c = cos(e.yaw),
          x = e.x + (-s * z[1] + c * z[2]) * e.s,
          y = e.y + z[3] * e.s * (e.clip === 'crawl' ? 0.5 : 1),
          w = e.z + (-c * z[1] - s * z[2]) * e.s;
        tmpB.set(cam.position.x - x, cam.position.y - y, cam.position.z - w).normalize().multiplyScalar(z[4] * e.s * 1.25);
        list.push([x + tmpB.x, y + tmpB.y, w + tmpB.z, z[4] * e.s * 1.15]);
      }
    if (boss && boss.on && !boss.hide) for (let h of boss.hit) if (h.m > 1.3) list.push([h.p.x, h.p.y, h.p.z, h.r]);
  }
  weak.set(list, k, gfx.h);
}
// first use of a key is shown by its icon and its key, once, when it is first worth using
var tips = {},
  tipNow = null,
  tipT = 0;
function tip(id) {
  if (tips[id] || attract || watching) return;
  tips[id] = 1;
  tipNow = id;
  tipT = 7;
  let from = qsel(id).cloneNode(true);
  from.removeAttribute('id');
  from.className = `ab rdy ${id.slice(1)}`;
  hud.tip.replaceChildren(from);
  if (TOUCH) qsel(id).classList.add('tip');
}
function tipDone(id) {
  tips[id] = 1;
  if (tipNow === id) tipT = min(tipT, 0.01);
}
function drawTip(i) {
  if (tipNow && (tipT -= i) <= 0) {
    qsel(tipNow).classList.remove('tip');
    tipNow = null;
  }
  hud.tip.className = tipNow && !TOUCH && !scoped() ? 'on' : '';
}
/** the medic, wherever they are: the squad lives as long as they do */
/** the medic always, the other two when they are down: where they are, and how long they have */
function drawMates() {
  for (let k of NAMED) {
    let el = qsel('#m_' + k),
      e = squad.find((s) => s.id === k),
      down = e && e.hp <= 0 && !e.lost;
    if (!e || e.lost || attract || aboard || e.seat || scoped() || cine.on || (k !== 'doha' && !down)) {
      el.style.opacity = 0;
      continue;
    }
    tmpA.set(e.x, e.y + (down ? 1.1 : 2.35), e.z);
    let far = tmpA.distanceTo(player.p);
    tmpA.project(cam);
    let n = tmpA.x,
      s = tmpA.y;
    if (tmpA.z > 1) {
      n = -n;
      s = -1;
    }
    // on a phone the lower part of the screen belongs to the thumbs
    if (TOUCH && s < -0.1) s = max(s, -0.1 * max(1, abs(n)));
    // the radio speaks from the top of a phone
    if (TOUCH && innerHeight > innerWidth) s = min(s, 0.6);
    // and on a desk its corner belongs to the buttons
    if (!TOUCH && s < -0.5 && n > 0.05) s = -0.5;
    let r = max(abs(n) / 0.88, abs(s) / 0.7, 1);
    el.style.transform = `translate(${((n / r) * 0.5 + 0.5) * innerWidth}px,${((-s / r) * 0.5 + 0.5) * innerHeight}px)`;
    el.style.opacity = r > 1 || far < 34 || down ? 1 : 0.5;
    el.className = 'mate ' + (down ? (e.help > 0 ? 'help' : 'down') : e.hp < 90 ? 'hurt' : '');
    el.firstElementChild.firstElementChild.style.strokeDashoffset = 100 - 100 * clamp(down ? (e.help > 0 ? e.help : 1 - e.dead / LEFT) : e.hp / 190);
    el.lastElementChild.textContent = down ? pick(NAMES[k]) : '';
  }
}
var foesNear = (i, t, e, n) => {
  for (let s of foes)
    if ((s.x - i) ** 2 + (s.z - t) ** 2 < e * e) {
      n(s);
    }
};
function spawn(i, t, e, n = {}) {
  let s = KIND[i];
  if (i === 'lurk') n = { ...n, st: 'bur', clip: 'sink' };
  if (n.emerge && !kinds[i].clips.emerge) {
    n = {
      ...n,
      emerge: 0,
    };
  }
  if (foes.filter((o) => o.type === i).length >= s.n * quality.crowd) return null;
  let r = {
    type: i,
    T: s,
    x: t,
    z: e,
    y: i === 'flyer' ? world.ground(t, e) + range(6, 11) : world.ground(t, e),
    vx: 0,
    vz: 0,
    vy: 0,
    yaw: n.yaw ?? atan2(t - player.p.x, e - player.p.z),
    hp: s.hp * (n.hp || 1),
    max: s.hp * (n.hp || 1),
    clip: n.clip || (n.emerge ? 'emerge' : 'run'),
    t: rand(),
    rB: 0,
    bl: 0,
    mask: 0,
    fl: 0,
    lh: {},
    cd: range(0.3, 1.2),
    sd: rand(),
    s: range(0.92, 1.14) * (i === 'skitter' ? 1.02 : 1),
    hb: -1,
    ha: 0,
    st: n.st || (n.emerge ? 'emerge' : 'go'),
    air: 0,
    tx: 0,
    rx: 0,
    rl: 0,
    vrx: 0,
    vrl: 0,
    po: 0,
    wait: n.wait || 0,
    tk: 0,
    perch: n.perch,
  };
  if (r.clip === 'emerge') {
    r.t = 0;
    fx.dust(t, r.y, e, 2.5);
  }
  foes.push(r);
  return r;
}
var setClip = (i, t, e = 0, n = 0.14) => {
  if (!(!kinds[i.type].clips[t] || (i.clip === t && !e))) {
    i.rB = i.row || 0;
    i.bl = 1;
    i.bk = 1 / n;
    i.clip = t;
    i.t = e;
  }
};
function wave(i, t) {
  for (let e = 0; e < i * quality.crowd; e++)
    queue.push({
      at: now + (t.over || 6) * (e / (i * quality.crowd)) ** (t.pow || 1),
      o: t,
    });
}
function runQueue() {
  for (let i = queue.length - 1; i >= 0; i--)
    if (queue[i].at <= now) {
      let t = queue[i].o;
      queue.splice(i, 1);
      if (t.do) {
        t.do();
        continue;
      }
      let e = t.at();
      spawn(t.type || (rand() < (t.sp || 0) ? 'spitter' : 'skitter'), e[0], e[1], t);
    }
}
function sever(i, t, e, n, s = 1) {
  let r = maskOf(t[6]);
  if (i.mask & r) return;
  i.mask |= r;
  let o = i.T,
    a = -1,
    l = sin(i.yaw),
    c = cos(i.yaw),
    h = i.x - l * t[1] + c * t[2],
    f = i.z - c * t[1] - l * t[2],
    u = i.y + t[3],
    d = {
      sl: 'scythe',
      sr: 'scythe',
      l1: 'leg',
      l2: 'leg',
      l3: 'leg',
      l4: 'leg',
      head: 'head',
      abd: 'abd',
    }[t[0]];
  if (i.type === 'skitter' && d)
    fx.gib(d, h, u, f, e * range(2, 6) * s + range(-2, 2), range(3, 7), n * range(2, 6) * s + range(-2, 2), i.s);
  else
    for (let m = 0; m < 3; m++)
      fx.gib('meat', h, u, f, e * range(1, 6) + range(-3, 3), range(2, 7), n * range(1, 6) + range(-3, 3), range(1, 2));
  fx.blood(h, u, f, e, 0.3, n, 1.6, i.type === 'spitter' ? [0.25, 0.5, 0.05] : void 0);
}
function hurtFoe(i, t, e, n, s, r = {}) {
  if (i.dead || i.st === 'bur') return;
  if (i.ice) t *= 3;
  if (i.blind > 0) t *= 1.6;
  let o = i.T;
  t *= e ? e[5] : 1;
  i.hp -= t;
  i.fl = 1;
  if (e) {
    i.lh[e[0]] = (i.lh[e[0]] || 0) + t;
    if (e[0] === 'head' || e[0] === 'abd' || e[0] === 'sac') {
      i.hb = e[6] ? e[6][0] : -1;
      i.ha = e[0] === 'head' ? 0.75 : -0.45;
    }
    if (e[0][0] === 'l') i.slow = 0.7;
    if (e[6] && i.lh[e[0]] > (i.type === 'skitter' ? 13 : 45) && e[0] !== 'head' && e[0] !== 'sac') {
      sever(i, e, n, s);
    }
  }
  if (i.type === 'sac' && !i.fuse && (r.gib || i.lh.sac > 26)) {
    // set off: by a round in the right place, or by the one beside it
    i.fuse = r.gib ? range(0.1, 0.22) : 0.07;
    i.pl = r.pl;
    i.hp = max(i.hp, 1);
    setClip(i, 'swell', 0.001, 0.05);
    return;
  }
  let a = i.type === 'brute' ? 0.02 : i.type === 'spitter' ? 0.4 : i.type === 'lurk' ? 0 : i.type === 'sac' ? 0.35 : 1;
  i.vx += n * 2.1 * a;
  i.vz += s * 2.1 * a;
  {
    // the body goes where the round pushes it: back over its legs from the front, over to one side from the flank
    let w = (i.type === 'brute' || i.type === 'lurk' ? 0.05 : i.type === 'spitter' || i.type === 'sac' ? 0.5 : i.type === 'flyer' ? 1.3 : 1) * min(1.6, t / 16) * (e && e[3] > 1.1 ? 1.35 : 1),
      f = -n * sin(i.yaw) - s * cos(i.yaw),
      l = n * cos(i.yaw) - s * sin(i.yaw);
    i.vrx -= f * 4.2 * w;
    i.vrl -= l * 5.4 * w;
    if (i.type !== 'brute' || (e && e[0] === 'flesh')) i.po += t * (e && e[0] === 'head' ? 1.6 : 1);
  }
  if (['l1', 'l2', 'l3', 'l4'].filter((f) => (i.lh[f] || 0) > 13).length >= 2 && i.type === 'skitter') {
    i.crawl = 1;
  }
  if (i.hp > 0) {
    if (i.type !== 'flyer' && !i.air && (i.st === 'go' || i.type === 'brute') && i.st !== 'stag' && i.po > (i.type === 'brute' ? 360 : i.type === 'lurk' ? 150 : i.type === 'spitter' ? 52 : 22)) {
      i.po = 0;
      i.st = 'stag';
      i.ch = i.rr = 0;
      setClip(i, 'stagger', 0.001);
      if (i.type === 'brute') snd.roar(0.5);
    }
    return;
  }
  i.dead = 1;
  i.dt = 0;
  if (r.pl) {
    player.kills++;
    story.kills++;
    hud.hm.className = '';
    hud.hm.offsetWidth;
    hud.hm.className = 'k';
    snd.mark(1);
    if (e && e[0] === 'head') {
      slowmo = max(slowmo, 0.03);
    }
  }
  beatKills++;
  if (i.tk) {
    i.tk = 0;
  }
  let c = panOf(i.x, i.z);
  if (c.k > 0.12 && rand() < 0.5) {
    snd.screech(c.k, c.p, i.type === 'brute' ? 0.35 : 1);
  }
  if (r.gib && i.type !== 'brute' && i.type !== 'lurk') {
    for (let f of o.z)
      if (f[6] && rand() < 0.75) {
        sever(i, f, n, s, 1.6);
      }
    fx.blood(i.x, i.y + 0.9, i.z, n, 0.8, s, 3);
    fx.decal(i.x, i.z, range(2, 3.4), 11 + ((rand() * 3) | 0), world.gore);
    if (rand() < 0.55) {
      i.gone = 1;
      for (let f = 0; f < 5; f++)
        fx.gib('meat', i.x, i.y + 0.8, i.z, n * 5 + range(-5, 5), range(3, 9), s * 5 + range(-5, 5), range(1, 2.4));
      return;
    }
  } else {
    if (e && e[0] === 'head' && i.type === 'skitter') {
      sever(i, e, n, s);
    }
    fx.decal(
      i.x + n * 0.5,
      i.z + s * 0.5,
      range(1.4, 2.5),
      11 + ((rand() * 3) | 0),
      i.type === 'spitter' ? [0.18, 0.34, 0.04] : world.gore,
    );
  }
  if (i.type === 'spitter') {
    fx.acid(i.x, i.y + 0.8, i.z, 1.2);
  }
  if (i.type === 'brute') {
    player.shake = max(player.shake, 0.5);
    snd.roar(0.8);
  }
  let h = hypot(i.vx, i.vz) > 5;
  setClip(
    i,
    i.type === 'skitter'
      ? r.gib
        ? rand() < 0.5
          ? 'dieC'
          : 'dieE'
        : h && rand() < 0.55
          ? 'dieA'
          : o.die[1 + ((rand() * 4) | 0)]
      : o.die[(rand() * o.die.length) | 0],
    0.001,
    0.08,
  );
  if (i.type === 'lurk') {
    fx.acid(i.x, i.y + 2.6, i.z, 1.6);
    fx.dust(i.x, i.y, i.z, 4, world.dust);
    player.shake = max(player.shake, 0.3 * panOf(i.x, i.z).k);
    snd.wail(panOf(i.x, i.z).k, panOf(i.x, i.z).p);
    return;
  }
  if (r.gib) {
    i.vx = n * range(5, 10);
    i.vz = s * range(5, 10);
    i.vy = range(3, 7);
    i.air = 1;
  }
}
var beatKills = 0,
  panOf = (i, t) => {
    let e = i - player.p.x,
      n = t - player.p.z,
      s = hypot(e, n);
    return {
      k: clamp(1.1 - s / 60),
      p: clamp((e * cos(player.yaw) - n * sin(player.yaw)) / (s + 3), -1, 1) * 0.8,
    };
  };
function explodeAt(i, t, e, n, s, r = {}) {
  fx.explode(i, t, e, r.k || n / 6, r);
  let o = panOf(i, e);
  snd.boom(0.25 + o.k * 0.75, o.p);
  player.shake = max(player.shake, o.k * 0.55 * (n / 6));
  U.uFill.value.set(i, t + 2, e, 90);
  U.uFillC.value.setRGB(1, 0.55, 0.22);
  fillT = 0.14;
  foesNear(i, e, n, (a) => {
    let l = hypot(a.x - i, a.z - e),
      c = 1 - (l / n) * 0.7;
    hurtFoe(a, s * c * (a.type === 'brute' ? 1.4 : 1), null, (a.x - i) / (l + 0.2), (a.z - e) / (l + 0.2), {
      gib: 1,
      pl: r.pl,
    });
  });
  for (let a of world.eggs || []) if (!a.burst && hypot(a.x - i, a.z - e) < n) burstEgg(a, 0);
  for (let a of nests)
    if (a.hp > 0 && hypot(a.x - i, a.z - e) < n + 1.5) {
      hurtNest(a, s);
    }
  blastGear(i, e, n);
  if (r.pl && boss && boss.on && hypot(boss.x - i, boss.z - e) < n + 1) hurtQueen(s * 0.7, null);
}
var fillT = 0,
  raySphere = (i, t, e, n) => {
    tmpB.subVectors(e, i);
    let s = tmpB.dot(t);
    if (s < 0) return -1;
    let r = tmpB.lengthSq() - s * s;
    return r < n * n ? s - Math.sqrt(n * n - r) : -1;
  };
function raycast(i, t, e, n) {
  let s = {
      t: e,
    },
    r = vec3();
  for (let o of foes) {
    if (o.dead || o.st === 'bur' || (n && n.has(o))) continue;
    let a = o.x - i.x,
      l = o.z - i.z,
      c = a * t.x + l * t.z + (o.y + 1 - i.y) * t.y;
    if (c < -2 || c > s.t + 3) continue;
    let h = i.x + t.x * c - o.x,
      f = i.z + t.z * c - o.z,
      u = i.y + t.y * c - o.y - 1;
    if (h * h + f * f + u * u > (o.type === 'lurk' ? 9 : (o.T.r * 2.2) ** 2)) continue;
    let d = sin(o.yaw),
      m = cos(o.yaw);
    for (let x of o.T.z) {
      if (x[6] && o.mask & maskOf(x[6])) continue;
      r.set(o.x + (-d * x[1] + m * x[2]) * o.s, o.y + x[3] * o.s * (o.clip === 'crawl' ? 0.5 : 1), o.z + (-m * x[1] - d * x[2]) * o.s);
      let g = raySphere(i, t, r, x[4] * o.s);
      if (g > 0 && g < s.t) {
        s = {
          t: g,
          e: o,
          z: x,
        };
      }
    }
  }
  for (let o of nests)
    if (o.hp > 0) {
      let a = raySphere(i, t, r.set(o.x, o.y + 1.5, o.z), 2);
      if (a > 0 && a < s.t) {
        s = {
          t: a,
          n: o,
        };
      }
    }
  for (let o of world.eggs || [])
    if (!o.burst && abs(o.z - i.z) < 90) {
      let a = raySphere(i, t, r.set(o.x, o.y + 0.5 * o.s, o.z), 0.52 * o.s);
      if (a > 0 && a < s.t) s = { t: a, egg: o };
    }
  for (let o of props)
    if (o.shoot && !o.gone && abs(o.z - i.z) < 120) {
      let a = raySphere(i, t, r.set(o.x, o.y + o.cy, o.z), o.r);
      if (a > 0 && a < s.t) s = { t: a, prop: o };
    }
  if (boss && boss.on && !boss.hide)
    for (let o of boss.hit) {
      let a = raySphere(i, t, o.p, o.r);
      if (a > 0 && a < s.t) {
        s = {
          t: a,
          b: o,
        };
      }
    }
  if (!s.e && t.y < 0.2) {
    let o = 1,
      a = world.indoor ? 1 : 1.6;
    for (let l = 0; l < 90 && o < s.t; l++, o += a)
      if (i.y + t.y * o < world.ground(i.x + t.x * o, i.z + t.z * o)) {
        s = {
          t: o - a * 0.4,
          g: 1,
        };
        break;
      }
  }
  return s;
}
var aimDir = vec3(),
  muzzlePos = vec3(),
  tmpD = vec3(),
  sideDir = vec3(),
  tmpE = vec3();
// where things are on the first person gun, in its own space
var GUN = { muzzle: [0, 0.045, -0.875], port: [0.034, 0.052, -0.135] },
  shotFx = null;
function fireShot() {
  let i = player.stim > 0,
    q = 1 - player.steady * 0.35;
  player.cool = 0.1 / (i ? STIM.rate : 1);
  player.ammo--;
  player.kick = 1;
  player.kv += 0.018 * (1 - player.ads * 0.62) * q;
  player.pitch += 0.0052 * (1 - player.ads * 0.55) * q;
  player.yaw += range(-0.0035, 0.0035) * (1 - player.ads * 0.6);
  player.gv.z += 2.5;
  player.gv.x += 3.2;
  player.gv.y += range(-1.5, 1.5);
  player.heat = min(1, player.heat + 0.035);
  player.spread = min(0.1, player.spread + 0.012);
  player.last = 0;
  snd.shot(i);
  player.fire = 1;
  let t = (0.004 + player.spread * 0.35) * (1 - player.ads * 0.85);
  aimDir.set(range(-t, t), range(-t, t), -1).normalize().applyQuaternion(cam.quaternion);
  let n = (player.tp ? eyePos(vec3()) : cam.position).clone(),
    s = player.up.pierce ? 3 : 1,
    r = new Set(),
    o = null;
  for (; s--; ) {
    let a = raycast(n, aimDir, 200, r),
      l = n.clone().addScaledVector(aimDir, a.t);
    if (!o) {
      o = l;
    }
    let c = 16 * (player.ads > 0.8 && a.z && a.z[5] >= 1.4 ? 1.35 : 1);
    if (a.e) {
      hurtFoe(a.e, c, a.z, aimDir.x, aimDir.z, {
        pl: 1,
      });
      fx.blood(
        l.x,
        l.y,
        l.z,
        aimDir.x,
        0.15,
        aimDir.z,
        a.z[0] === 'plate' ? 0.1 : 0.8,
        a.e.type === 'spitter' ? [0.24, 0.13, 0.03] : void 0,
      );
      if (a.z[0] === 'plate') {
        fx.sparks(l.x, l.y, l.z, -aimDir.x, 0.3, -aimDir.z, 7);
      } else if (a.z[5] >= 1.4) {
        // out the far side
        fx.blood(l.x + aimDir.x * 0.5, l.y + 0.1, l.z + aimDir.z * 0.5, aimDir.x * 1.5, 0.35, aimDir.z * 1.5, 1.5, a.e.type === 'spitter' ? [0.25, 0.5, 0.05] : void 0);
      }
      snd.strike(a.z[0] === 'plate' ? 'plate' : a.z[0] === 'head' ? 'head' : a.z[5] >= 1.4 ? 'soft' : 'shell', clamp(1.05 - a.t / 90, 0.25, 1));
      if (!a.e.dead) {
        snd.mark(0);
        hud.hm.className = '';
        hud.hm.offsetWidth;
        hud.hm.className = a.z[5] > 1.4 ? 'c' : 'h';
      }
      if (player.up.blast && rand() < 0.3) {
        fx.p({
          x: l.x,
          y: l.y,
          z: l.z,
          size: 1.5,
          grow: 5,
          life: 0.25,
          cell: 4,
          col: [0.2, 0.1, 0.05],
          heat: 1.6,
          a: 1,
        });
        foesNear(
          l.x,
          l.z,
          2.4,
          (h) =>
            h !== a.e &&
            hurtFoe(h, 14, null, aimDir.x, aimDir.z, {
              pl: 1,
            }),
        );
      }
      r.add(a.e);
      o = l;
      continue;
    }
    if (a.egg) {
      a.egg.hp -= c;
      a.egg.fl = 1;
      fx.blood(l.x, l.y, l.z, -aimDir.x, 0.4, -aimDir.z, 0.7);
      snd.strike('soft', clamp(1.05 - a.t / 90, 0.25, 1));
      snd.mark(0);
      if (a.egg.hp <= 0) burstEgg(a.egg, 1);
    } else if (a.n) {
      hurtNest(a.n, c);
      fx.acid(l.x, l.y, l.z, 0.3);
      snd.hit(0.7);
      snd.mark(0);
    } else {
      if (a.prop) {
        shotProp(a.prop, c);
        fx.sparks(l.x, l.y, l.z, -aimDir.x, 0.4, -aimDir.z, 7);
        snd.strike('plate', 0.8);
      } else {
        if (a.b) {
          hurtQueen(c * a.b.m, a.b);
          if (a.b.m > 1.2) fx.sparks(l.x, l.y, l.z, -aimDir.x, 0.3, -aimDir.z, 6, [1.6, 4.4, 5.2]);
          else fx.sparks(l.x, l.y, l.z, -aimDir.x, 0.3, -aimDir.z, 3);
          snd.strike(a.b.m > 1.2 ? 'soft' : 'shell', 0.8);
          snd.mark(0);
          hud.hm.className = '';
          hud.hm.offsetWidth;
          hud.hm.className = a.b.m > 1.2 ? 'c' : 'h';
        } else {
          if (a.g) {
            fx.dust(l.x, l.y, l.z, 0.7, world.dust);
            fx.sparks(l.x, l.y, l.z, 0, 1, 0, 3);
          }
        }
      }
    }
    o = l;
    break;
  }
  shotFx = { to: o, hot: i };
  if (player.ammo <= 0) {
    startReload();
  }
}
/** What a shot shows. Runs once the camera and the gun stand where this frame draws them. */
function showShot() {
  let { to, hot } = shotFx;
  shotFx = null;
  gunMuzzle(muzzlePos);
  fx.tracer(muzzlePos, to, [5, 2.4, 0.7], 0.035, 330, 10);
  if (player.tp) fx.muzzle(muzzlePos, aimDir, 1, true);
  else flash.fire(hot);
  U.uFill.value.set(muzzlePos.x, muzzlePos.y, muzzlePos.z, 3.4);
  U.uFillC.value.setRGB(1, 0.62, 0.28);
  fillT = 0.05;
  gunFlash.intensity = 5;
  if (rand() < 0.5) {
    fx.p({ x: muzzlePos.x, y: muzzlePos.y, z: muzzlePos.z, vx: aimDir.x * 3 + player.v.x, vy: 0.7, vz: aimDir.z * 3 + player.v.z, size: 0.1, grow: 0.9, life: 0.55, cell: (rand() * 4) | 0, col: [0.55, 0.53, 0.5], a: 0.13, drag: 2.5 });
  }
  if (player.tp) return;
  sideDir.set(1, 0, 0).applyQuaternion(cam.quaternion);
  gunPoint(tmpD, GUN.port);
  // with the eye at the glass a casing would cross it the size of a door
  if (player.ads > 0.6) return;
  let g = fx.gib('shell', tmpD.x, tmpD.y, tmpD.z, sideDir.x * range(1.6, 2.6) - aimDir.x * range(0.2, 0.9) + player.v.x, range(1.5, 2.5), sideDir.z * range(1.6, 2.6) - aimDir.z * range(0.2, 0.9) + player.v.z, 1, null, 6);
  if (g) g.w = range(18, 34);
}
var startReload = () => {
  if (!(player.rel > 0 || player.ammo >= player.mag)) {
    player.rel = player.relT = 1.7 * (player.stim > 0 ? STIM.reload : 1);
    snd.click(700);
  }
};
/** a point of the gun, drawn by its own camera, where it is seen to be in the world */
function gunPoint(i, p) {
  let t = Math.tan((cam.fov * PI) / 360) / Math.tan((gunCam.fov * PI) / 360);
  gun.updateMatrixWorld();
  i.set(...p).applyMatrix4(gun.matrixWorld);
  i.x *= t;
  i.y *= t;
  return i.applyQuaternion(cam.quaternion).add(cam.position);
}
function gunMuzzle(i) {
  return player.tp
    ? i.set(
        player.p.x - sin(player.yaw) * 1.2 + cos(player.yaw) * 0.3,
        player.p.y + 1.7,
        player.p.z - cos(player.yaw) * 1.2 - sin(player.yaw) * 0.3,
      )
    : gunPoint(i, GUN.muzzle);
}
function hurtNest(i, t) {
  i.hp -= t;
  i.fl = 1;
  if (i.hp <= 0 && !i.done) {
    i.done = 1;
    explodeAt(i.x, i.y, i.z, 9, 200, {
      k: 1.4,
    });
    fx.acid(i.x, i.y + 1, i.z, 2.4);
    for (let e = 0; e < 12; e++) fx.gib('meat', i.x, i.y + 1, i.z, range(-9, 9), range(4, 12), range(-9, 9), range(1, 3));
    i.m.visible = false;
  }
}
/** what is in it comes out as acid when it is shot, and on legs when it is let be */
function burstEgg(o, shot) {
  if (o.burst) return;
  o.burst = 1;
  world.setEgg(o);
  let p = panOf(o.x, o.z);
  snd.pop(0.3 + p.k * 0.7, p.p);
  fx.acid(o.x, o.y + 0.5, o.z, 1.3);
  for (let e = 0; e < 5; e++) fx.gib('meat', o.x, o.y + 0.7, o.z, range(-4, 4), range(3, 8), range(-4, 4), range(0.6, 1.5));
  if (!shot) return;
  foesNear(o.x, o.z, 3.4, (e) => hurtFoe(e, 60, null, (e.x - o.x) / 3, (e.z - o.z) / 3, { gib: e.type === 'skitter', pl: 1 }));
  if (hypot(player.p.x - o.x, player.p.z - o.z) < 2.6) hurtPlayer(16, o.x, o.z);
}
function hurtPlayer(i, t, e) {
  if (player.dead || cine.on || ((attract || player.god) && player.hp < 60)) return;
  if (ride && ride.kind === 'walker') {
    // the machine takes it
    ride.hp -= i;
    ride.fl = 1;
    player.shake = max(player.shake, clamp(i / 90, 0.06, 0.45));
    snd.strike('plate', 0.9);
    if (ride.hp <= 0) wreckRide(t, e, world.indoor ? 0 : 9);
    return;
  }
  if (ride) i *= 0.5;
  if (player.dash > 0) {
    i *= 0.15;
  }
  i *= player.assist * (chapter > 1 ? 1.2 : 1) * (watching ? 0.6 : 1);
  // a lone hit lands whole; a ring of them does not land all at once
  let load = player.load || 0;
  player.load = load + i;
  i *= 34 / (34 + load);
  player.hurtT = 0;
  player.hurtDir = wrapAngle(atan2(t - player.p.x, e - player.p.z) - player.yaw);
  player.hurtA = 1;
  player.dmgV = min(1, player.dmgV + i / 60);
  player.shake = max(player.shake, clamp(i / 60, 0.1, 0.5));
  snd.hurt();
  let n = min(player.sh, i);
  player.sh -= n;
  player.hp -= i - n;
  if (player.hp <= 0) {
    player.dead = 0.001;
    player.deaths++;
    player.assist = max(0.45, player.assist * 0.82);
  }
}
var grid = new Map(),
  gridKey = (i, t) => ((i + 512) >> 1) * 1024 + ((t + 1024) >> 1);
function updateFoes(i) {
  let lures = hero ? forts.concat(hero.prey()) : forts;
  grid.clear();
  for (let t of foes) {
    if (t.dead || t.st === 'bur') continue;
    let e = gridKey(t.x, t.z),
      n = grid.get(e);
    if (!n) {
      grid.set(e, (n = []));
    }
    n.push(t);
  }
  tokens = 0;
  for (let t of foes)
    if (t.tk) {
      tokens++;
    }
  for (let t = corpses.length - 1; t >= 0; t--) if ((corpses[t].dt += i) > (corpses[t].type === 'brute' ? 9 : 5.2)) corpses.splice(t, 1);
  for (let t = foes.length - 1; t >= 0; t--) {
    let e = foes[t],
      n = e.T,
      s = kinds[e.type].clips[e.clip];
    e.fl = max(0, e.fl - i * 9);
    e.ha *= exp(-i * 9);
    e.bl = max(0, e.bl - i * (e.bk || 7));
    e.po = max(0, e.po - i * 26);
    e.slow -= i;
    e.vrx += (-e.rx * 210 - e.vrx * 17) * i;
    e.vrl += (-e.rl * 210 - e.vrl * 17) * i;
    e.rx += e.vrx * i;
    e.rl += e.vrl * i;
    let r = hypot(e.vx, e.vz);
    if (e.dead) {
      e.dt += i;
      e.t = min(1, e.t + i / s.dur);
      if (s.loop) {
        e.t = (e.dt / s.dur) % 1;
      }
      if (e.air || e.type === 'flyer') {
        e.vy -= 18 * i;
        e.y += e.vy * i;
        let S = world.ground(e.x, e.z);
        if (e.y <= S) {
          e.y = S;
          e.air = 0;
          if (e.type === 'flyer' && e.clip !== 'dieB') {
            setClip(e, 'dieB');
            e.vx *= 0.3;
            e.vz *= 0.3;
            fx.dust(e.x, S, e.z, 1.5, world.dust);
          }
        }
      } else e.y = world.ground(e.x, e.z);
      let T = exp(-i * (e.air ? 0.4 : 3.4));
      e.vx *= T;
      e.vz *= T;
      e.x += e.vx * i;
      e.z += e.vz * i;
      if (e.gone || (e.dt > 1.7 && !e.air)) {
        foes.splice(t, 1);
        if (!e.gone) {
          corpses.push(e);
          if (corpses.length > quality.corpses) {
            corpses.shift();
          }
        }
      }
      continue;
    }
    if (e.wait > 0) {
      e.wait -= i;
      e.t += i / s.dur;
      continue;
    }
    if (hero && hero.foe(e, i)) continue;
    let o = player.p.x,
      a = player.p.z,
      l = player.p.y,
      c = hypot(o - e.x, a - e.z) - (ride && ride.kind === 'walker' ? 1.3 : 0),
      h = null,
      near = c;
    for (let T of squad)
      if (T.hp > 0 && !T.seat && !T.called) {
        let D = hypot(T.x - e.x, T.z - e.z),
          S = D * (T.role === 'medic' && e.type === 'flyer' ? 0.45 : 1);
        if (S < near * 0.62) {
          near = S;
          c = D;
          o = T.x;
          a = T.z;
          h = T;
        }
      }
    if (e.type !== 'flyer')
      for (let T of lures)
        if (T.lure && !T.down) {
          let D = max(0.5, hypot(T.x - e.x, T.z - e.z) - T.r),
            S = D * T.lure * (e.type === 'brute' ? 0.5 : 1);
          if (S < near * 0.62) {
            near = S;
            c = D;
            o = T.x;
            a = T.z;
            h = T;
          }
        }
    let f = (o - e.x) / (c + 1e-4),
      u = (a - e.z) / (c + 1e-4);
    e.cd -= i;
    e.t += (i / s.dur) * (s.speed ? clamp(r / s.speed, 0.35, 1.7) : 1);
    if (e.type === 'lurk') {
      lurk(e, i, s, o, a, c, h);
      continue;
    }
    if (e.st === 'emerge') {
      if (e.t >= 1) {
        e.st = 'go';
        setClip(e, 'run');
      }
      continue;
    }
    if (e.st === 'stag' && e.t >= 1) {
      e.st = 'go';
      setClip(e, 'run');
    }
    if (e.fuse && (e.fuse -= i) <= 0) {
      detonate(e);
      continue;
    }
    if (e.vol && (e.volT -= i) <= 0) quill(e, h, o, a, l);
    if (e.st === 'howl') {
      e.vx *= exp(-i * 5);
      e.vz *= exp(-i * 5);
      if (e.t >= 1) {
        e.st = 'go';
        setClip(e, 'run');
      }
      e.x += e.vx * i;
      e.z += e.vz * i;
      e.y = world.ground(e.x, e.z) + (e.lift || 0);
      continue;
    }
    if (e.st === 'atk') {
      if (!e.hitd && e.t >= s.hit)
        if (((e.hitd = 1), e.type === 'spitter')) {
          e.vol = 3;
          e.volT = 0;
        } else if (c < n.reach + (e.type === 'brute' ? 1.6 : 0.7)) {
          if (e.type === 'brute') {
            fx.dust(e.x + f * 3, e.y, e.z + u * 3, 4, world.dust);
            player.shake = max(player.shake, 0.35);
            snd.boom(0.3);
          }
          if (h) {
            hurtMate(h, n.dmg * 0.8);
          } else {
            hurtPlayer(n.dmg * (e.lh.sl > 13 || e.lh.sr > 13 ? 0.55 : 1), e.x, e.z);
            if (e.type === 'brute') {
              player.dv.set(f * 14, 0, u * 14);
            }
          }
        }
      if (e.t >= 1) {
        e.st = 'go';
        e.cd = range(0.5, 1.3);
        e.tk = 0;
        setClip(e, 'run');
      }
      e.vx *= exp(-i * 6);
      e.vz *= exp(-i * 6);
      e.yaw += wrapAngle(atan2(-f, -u) - e.yaw) * min(1, i * 7);
      e.x += e.vx * i;
      e.z += e.vz * i;
      e.y = e.type === 'flyer' ? e.y : world.ground(e.x, e.z);
      continue;
    }
    if (e.st === 'leap') {
      e.air += i;
      e.vy -= 20 * i;
      e.y += e.vy * i;
      e.x += e.vx * i;
      e.z += e.vz * i;
      let T = world.ground(e.x, e.z);
      if (e.y <= T && e.vy < 0) {
        e.y = T;
        e.air = 0;
        e.st = 'atk';
        e.hitd = 0;
        setClip(e, 'attack', 0.3);
        fx.dust(e.x, T, e.z, 0.8, world.dust);
      }
      continue;
    }
    let d = f,
      m = u,
      x = n.sp * (e.crawl ? 0.22 : 1) * (e.type === 'skitter' ? 0.80 + e.sd * 0.52 : 0.9 + e.sd * 0.25) * (e.st === 'stag' ? 0.15 : 1) * (e.slow > 0 ? 0.6 : 1) * (e.goo ? 1 - 0.85 * min(1, e.goo) : 1);
    if (e.type === 'flyer') {
      let T = now * 0.7 + e.sd * 40,
        S = 5.5 + e.sd * 4;
      if (e.dv) {
        d = f;
        m = u;
        x = 17;
        e.y += (l + 1.6 - e.y) * min(1, i * 3.2);
        if (c < 2.6 || (e.dv -= i) <= 0) {
          if (c < 2.8 && !h) {
            hurtPlayer(n.dmg, e.x, e.z);
          }
          e.dv = 0;
          e.cd = range(2, 4);
          setClip(e, 'run');
        }
      } else {
        d = o + cos(T) * 11 - e.x;
        m = a + sin(T) * 11 - e.z;
        let b = hypot(d, m) + 0.01;
        d /= b;
        m /= b;
        e.y += (l + S + sin(T * 2) - e.y) * min(1, i * 1.5);
        if (e.cd < 0 && c < 24) {
          e.dv = 1.8;
          setClip(e, 'dive');
        }
      }
    } else if (e.type === 'sac') {
      if (e.st === 'curl') {
        x = 0;
        if (e.t >= 1) {
          e.st = 'roll';
          e.roll = 5;
          setClip(e, 'roll');
        }
      } else if (e.st === 'roll') {
        x = 11.5;
        e.roll -= i;
        if (rand() < i * 14) fx.dust(e.x, e.y, e.z, 0.7, world.dust);
        if ((e.rum = (e.rum || 0) - i) < 0) {
          e.rum = 0.16;
          snd.roll(panOf(e.x, e.z).k, panOf(e.x, e.z).p);
        }
        if (c < 2.3 && !e.fuse) {
          e.fuse = 0.2;
          setClip(e, 'swell', 0.001, 0.05);
        } else if (e.roll < 0) {
          e.st = 'open';
          e.cd = range(2, 4);
          setClip(e, 'open', 0.001);
        }
      } else if (e.st === 'open') {
        x = 0;
        if (e.t >= 1) {
          e.st = 'go';
          setClip(e, 'run');
        }
      } else if (c < 30 && e.cd < 0) {
        e.st = 'curl';
        setClip(e, 'curl', 0.001);
        snd.curl(panOf(e.x, e.z).k, panOf(e.x, e.z).p);
        x = 0;
      }
      if (e.fuse) x *= 0.4;
    } else if (e.type === 'spitter') {
      if (c < (e.perch ? 52 : 26) && e.cd < 0) {
        e.st = 'atk';
        e.hitd = 0;
        setClip(e, 'attack', 0.001);
        continue;
      }
      if (e.perch && c > 9) x = 0;
      else if (c < 11) {
        d = -f;
        m = -u;
        x *= 0.8;
      } else {
        if (c < 19) {
          d = -u * (e.sd < 0.5 ? 1 : -1);
          m = f * (e.sd < 0.5 ? 1 : -1);
          x *= 0.55;
        }
      }
    } else if (e.type === 'brute') {
      if (e.ch) {
        e.ch -= i;
        d = e.gx;
        m = e.gz;
        x = 12;
        player.shake = max(player.shake, 0.1 * panOf(e.x, e.z).k);
        // what is welded across the street is what it is for
        for (let T of lures)
          if (T.kind === 'wall' && !T.down && hypot(T.x - e.x, T.z - e.z) < 4.6) {
            hurtMate(T, 430);
            player.shake = max(player.shake, 0.4 * panOf(e.x, e.z).k);
            if (!T.down) {
              e.vx = -d * 9;
              e.vz = -m * 9;
              e.ch = 0.001;
            }
          }
        if (c < 4 && !e.bump) {
          e.bump = 1;
          if (h) {
            hurtMate(h, h.fort ? 260 : 80);
          } else {
            hurtPlayer(44, e.x, e.z);
            player.dv.set(d * 16, 0, m * 16);
          }
        }
        if (e.ch <= 0) {
          e.ch = 0;
          e.cd = range(4, 6);
          setClip(e, 'run');
        }
      } else if (e.rr) {
        e.rr -= i;
        x = 0;
        if (e.rr <= 0) {
          e.rr = 0;
          e.ch = 1.9;
          e.gx = f;
          e.gz = u;
          e.bump = 0;
          setClip(e, 'charge');
          snd.tape.play('quake', { g: 0.9 * panOf(e.x, e.z).k, p: panOf(e.x, e.z).p, gap: 1.2 });
        }
      } else if (c < 4.8) {
        e.st = 'atk';
        e.hitd = 0;
        setClip(e, 'attack', 0.001);
        continue;
      } else if (c > 10 && c < 34 && e.cd < 0) {
        e.rr = 1.3;
        setClip(e, 'roar', 0.001);
        snd.roar(0.7 * panOf(e.x, e.z).k + 0.1);
      }
    } else {
      let T = sin(e.sd * 63) * min(c * 0.38, 9);
      d = o - u * T - e.x;
      m = a + f * T - e.z;
      let S = hypot(d, m) + 0.01;
      d /= S;
      m /= S;
      let b = h || e.tk || tokens < 5;
      if (c < n.reach && b && e.cd < 0) {
        e.st = 'atk';
        e.hitd = 0;
        if (!h && !e.tk) {
          e.tk = 1;
          tokens++;
        }
        setClip(e, 'attack', 0.001);
        continue;
      }
      if (c > 13 && c < 32 && !e.crawl && rand() < i * 0.02 && !(howls > now)) {
        howls = now + 1.6;
        e.st = 'howl';
        setClip(e, 'howl', 0.001);
        snd.howl(panOf(e.x, e.z).k, panOf(e.x, e.z).p);
        continue;
      }
      if (c > 4.5 && c < 9.5 && b && e.cd < 0 && !e.crawl && rand() < i * 1.2) {
        e.st = 'leap';
        e.vx = (o - f * 1.3 - e.x) / 0.62;
        e.vz = (a - u * 1.3 - e.z) / 0.62;
        e.vy = 6.2;
        e.air = 0.01;
        if (!h) {
          e.tk = 1;
          tokens++;
        }
        setClip(e, 'leap');
        snd.screech(0.35 * panOf(e.x, e.z).k, panOf(e.x, e.z).p);
        continue;
      }
      if (!b && c < 6) {
        d = -u * (e.sd < 0.5 ? 1 : -1) - f * 0.4;
        m = f * (e.sd < 0.5 ? 1 : -1) - u * 0.4;
        x *= 0.6;
      }
      if (c < n.reach * 0.8) {
        x = 0;
      }
      if (e.crawl && e.clip === 'run') {
        setClip(e, 'crawl');
      }
    }
    let g = 0,
      p = 0,
      climb = 0,
      y = (e.x + 512) >> 1,
      _ = (e.z + 1024) >> 1;
    for (let T = -1; T <= 1; T++)
      for (let S = -1; S <= 1; S++) {
        let b = grid.get((y + T) * 1024 + _ + S);
        if (b) {
          for (let P of b)
            if (P !== e) {
              let B = e.x - P.x,
                O = e.z - P.z,
                W = (n.r + P.T.r) * 1.02,
                j = B * B + O * O;
              if (j < W * W) {
                let q = Math.sqrt(j) + 0.01,
                  ot = ((W - q) / W) * (P.T.r > n.r * 1.5 ? 2.5 : 1);
                // pressed from behind, the lighter ones use the backs in front as ground
                if (e.type === 'skitter' && e.sd > 0.45 && !e.crawl && P.type === 'skitter' && B * f + O * u < 0 && c > 3) climb = max(climb, 1 - q / W);
                g += (B / q) * ot * (e.lift > 0.25 ? 0.35 : 1);
                p += (O / q) * ot * (e.lift > 0.25 ? 0.35 : 1);
              }
            }
        }
      }
    for (let T of world.circles) {
      let S = e.x - T[0],
        b = e.z - T[1],
        P = T[2] + n.r + 0.5;
      if (abs(S) < P && abs(b) < P) {
        let B = hypot(S, b) + 0.01;
        if (B < P) {
          if (T[3] && e.type === 'skitter' && !e.crawl && e.st === 'go' && S * d + b * m < 0) {
            // low enough to go over
            e.st = 'leap';
            e.vx = d * 8.5;
            e.vz = m * 8.5;
            e.vy = 7.4;
            e.air = 0.01;
            setClip(e, 'leap');
            break;
          }
          let O = ((P - B) / P) * 2.4;
          g += (S / B) * O - (b / B) * O * 0.7;
          p += (b / B) * O + (S / B) * O * 0.7;
        }
      }
    }
    if (e.type === 'skitter') e.lift = max(0, (e.lift || 0) + (climb > 0.12 ? 4.2 : -2.6) * i * ((e.lift || 0) < 0.95 || climb <= 0.12 ? 1 : 0));
    let M = e.type === 'brute' ? 3 : e.st === 'roll' ? 1.9 : 7,
      C = d * x + g * 9,
      A = m * x + p * 9;
    e.vx += (C - e.vx) * min(1, i * M);
    e.vz += (A - e.vz) * min(1, i * M);
    e.x += e.vx * i;
    e.z += e.vz * i;
    if (world.half) {
      let T = world.cx(e.z),
        S = world.half(e.z) + 2;
      e.x = clamp(e.x, T - S, T + S);
    } else if (world.indoor && e.z > -30) {
      e.x = clamp(e.x, -19, 19);
    }
    let R = hypot(e.vx, e.vz);
    if (R > 0.5) {
      e.yaw += wrapAngle(atan2(-e.vx, -e.vz) - e.yaw) * min(1, i * 8);
    }
    if (e.type !== 'flyer') {
      let T = world.ground(e.x, e.z),
        S = world.ground(e.x - sin(e.yaw), e.z - cos(e.yaw));
      e.tx += (atan2(S - T, 1) + (climb > 0.12 ? 0.5 : 0) - e.tx) * min(1, i * 8);
      e.y = T + (e.lift || 0);
      if (R > 4 && rand() < i * 0.5 * panOf(e.x, e.z).k) {
        fx.dust(e.x, T, e.z, 0.6, world.dust);
      }
    }
  }
  quills.update(i, (p, s) => {
    if (p.y < world.ground(p.x, p.z)) {
      fx.dust(p.x, p.y, p.z, 0.4, world.dust);
      return 1;
    }
    for (let t of world.circles) if (hypot(p.x - t[0], p.z - t[1]) < t[2] && p.y < world.ground(t[0], t[1]) + 2.6) return snd.strike('plate', panOf(p.x, p.z).k * 0.5, panOf(p.x, p.z).p), 1;
    if (hypot(p.x - player.p.x, p.z - player.p.z) < 0.6 && p.y > player.p.y && p.y < player.p.y + 2.1) {
      hurtPlayer(KIND.spitter.dmg / 2, s.by ? s.by.x : p.x, s.by ? s.by.z : p.z);
      return 2;
    }
    for (let t of squad)
      if (t.hp > 0 && hypot(p.x - t.x, p.z - t.z) < 0.5 && p.y < t.y + 2.1) {
        fx.blood(p.x, p.y, p.z, s.v.x * 0.03, 0.2, s.v.z * 0.03, 0.5, [0.2, 0.01, 0.01]);
        hurtMate(t, 11);
        return 2;
      }
    return 0;
  });
}
var howls = 0,
  quills = null,
  tmpQ = vec3(),
  tmpR = vec3();
/** one quill of the three, led by how fast its mark is going */
function quill(e, mate, x, z, y) {
  e.vol--;
  e.volT = 0.13;
  let T = hypot(x - e.x, z - e.z) / 34,
    w = 0.25 + T * 0.5;
  tmpQ.set(e.x - sin(e.yaw) * 1.1, e.y + 1.75, e.z - cos(e.yaw) * 1.1);
  tmpR.set(x + (mate ? 0 : player.v.x * T * 0.8) + range(-w, w), (mate ? mate.y : y) + 1.15 + range(-w, w) * 0.5, z + (mate ? 0 : player.v.z * T * 0.8) + range(-w, w));
  quills.throw(tmpQ, tmpR, 34, e);
  let p = panOf(e.x, e.z);
  snd.quill(0.25 + p.k * 0.6, p.p);
  fx.p({ x: tmpQ.x, y: tmpQ.y, z: tmpQ.z, size: 0.5, grow: 2, life: 0.18, cell: (rand() * 4) | 0, col: [0.7, 0.45, 0.2], a: 0.5 });
}
/** a roller going up: it takes its own kind with it, which is the use of shooting it early */
function detonate(e) {
  e.dead = e.gone = 1;
  beatKills++;
  if (e.pl) {
    player.kills++;
    story.kills++;
  }
  let near = hypot(player.p.x - e.x, player.p.z - e.z);
  explodeAt(e.x, e.y + 0.5, e.z, 6, 190, { k: 0.85, pl: e.pl });
  fx.acid(e.x, e.y + 0.6, e.z, 2);
  if (near < 5) hurtPlayer(KIND.sac.dmg * (1 - near / 7), e.x, e.z);
  for (let t of squad)
    if (t.hp > 0 && hypot(t.x - e.x, t.z - e.z) < 3.6) {
      hurtMate(t, 60);
    }
}
/** The lurker: under, where only the floor tells; a swelling that stops and shakes; then up, a while of blows, and under again. */
function lurk(e, i, s, x, z, far, mate) {
  let slot = world.bulge && world.bulge[(e.slot ??= foes.filter((f) => f.type === 'lurk').indexOf(e) & 3)],
    p = panOf(e.x, e.z);
  e.up = (e.up || 0) - i;
  if (e.st === 'bur') {
    let q = e.warn > 0;
    if (q) {
      e.warn -= i;
      e.vx = e.vz = 0;
      if (rand() < i * 26) fx.dust(e.x + range(-1.6, 1.6), e.y, e.z + range(-1.6, 1.6), 0.8, world.dust);
      player.shake = max(player.shake, 0.16 * p.k);
      if (e.warn <= 0) {
        e.st = 'emerge';
        e.up = range(5.5, 8);
        e.hitd = 0;
        e.yaw = atan2(e.x - x, e.z - z);
        setClip(e, 'emerge', 0.001, 0.01);
        e.bl = 0;
        snd.boom(0.3 + p.k * 0.3, p.p);
        snd.wail(0.3 + p.k * 0.6, p.p, 1.25);
        fx.dust(e.x, e.y, e.z, 5, world.dust);
        for (let k = 0; k < 9; k++) fx.gib(k % 3 ? 'rock' : 'meat', e.x, e.y + 0.3, e.z, range(-6, 6), range(5, 12), range(-6, 6), range(0.8, 2.2));
      }
    } else {
      // it goes for where they will be
      let tx = x + (mate ? 0 : player.v.x * 0.7),
        tz = z + (mate ? 0 : player.v.z * 0.7),
        l = hypot(tx - e.x, tz - e.z) + 0.01,
        v = min(e.T.sp, l * 2.4);
      e.vx += (((tx - e.x) / l) * v + sin(now * 2 + e.sd * 9) * 1.6 - e.vx) * min(1, i * 3);
      e.vz += (((tz - e.z) / l) * v - e.vz) * min(1, i * 3);
      e.x += e.vx * i;
      e.z += e.vz * i;
      if (rand() < i * 7) fx.dust(e.x, e.y, e.z, 1.1, world.dust);
      if ((e.rum = (e.rum || 0) - i) < 0) {
        e.rum = 0.34;
        snd.burrow(p.k, p.p);
      }
      if (l < 1.7 && e.cd < 0) e.warn = 0.95;
    }
    e.y = world.ground(e.x, e.z);
    if (slot) {
      let h = q ? 0.55 + 0.35 * (1 - e.warn) + 0.05 * sin(now * 50) : 0.46;
      slot.set(e.x, e.z, slot.z + (h - slot.z) * min(1, i * 5), q ? 1.7 : 1.25);
    }
    return;
  }
  if (slot) slot.z += ((e.st === 'sink' ? 0 : 0.28) - slot.z) * min(1, i * 5);
  e.vx = e.vz = 0;
  if (e.st === 'emerge') {
    if (!e.hitd && e.t > 0.25) {
      e.hitd = 1;
      if (hypot(player.p.x - e.x, player.p.z - e.z) < 2.5) {
        hurtPlayer(40, e.x, e.z);
        player.dv.set((player.p.x - e.x) * 7, 0, (player.p.z - e.z) * 7);
        player.vy = 5;
        player.air = 1;
      }
      for (let t of squad)
        if (t.hp > 0 && hypot(t.x - e.x, t.z - e.z) < 2.2) {
          hurtMate(t, 70);
        }
    }
    if (e.t >= 1) {
      e.st = 'go';
      e.cd = 0.4;
      setClip(e, 'run');
    }
  } else if (e.st === 'atk') {
    if (e.t < 0.42) e.yaw += wrapAngle(atan2(e.x - x, e.z - z) - e.yaw) * min(1, i * 4);
    if (!e.hitd && e.t >= s.hit) {
      e.hitd = 1;
      let hx = e.x - sin(e.yaw) * 3.1,
        hz = e.z - cos(e.yaw) * 3.1;
      fx.dust(hx, world.ground(hx, hz), hz, 2.6, world.dust);
      snd.boom(0.12 + p.k * 0.2, p.p);
      player.shake = max(player.shake, 0.3 * p.k);
      if (hypot(player.p.x - hx, player.p.z - hz) < 2) {
        hurtPlayer(e.T.dmg, e.x, e.z);
        player.dv.set(-sin(e.yaw) * 12, 0, -cos(e.yaw) * 12);
      }
      for (let t of squad)
        if (t.hp > 0 && hypot(t.x - hx, t.z - hz) < 1.8) {
          hurtMate(t, 55);
        }
    }
    if (e.t >= 1) {
      e.st = 'go';
      e.cd = range(0.5, 1.1);
      setClip(e, 'run');
    }
  } else if (e.st === 'sink') {
    if (e.t >= 1) {
      e.st = 'bur';
      e.cd = range(1.2, 2.6);
      e.warn = 0;
    }
  } else {
    e.yaw += wrapAngle(atan2(e.x - x, e.z - z) - e.yaw) * min(1, i * 2.6);
    if (e.up < 0 || far > 11) {
      e.st = 'sink';
      setClip(e, 'sink', 0.001);
      snd.burrow(p.k * 1.6, p.p);
    } else if (far < e.T.reach && e.cd < 0) {
      e.st = 'atk';
      e.hitd = 0;
      setClip(e, 'attack', 0.001);
      snd.wail(p.k * 0.5, p.p, 1.7);
    }
  }
}
/** The valley itself: eggs that wake to a step, chimneys, acid that burns, the gate that falls shut, and what walks far off in the haze. */
function updateValley(i) {
  let p = player.p;
  for (let o of world.eggs) {
    if (o.burst || abs(o.z - p.z) > 60) continue;
    let d = hypot(o.x - p.x, o.z - p.z);
    o.fl = max(0, (o.fl || 0) - i * 5);
    if (d < 7.5 && !attract && !aboard) o.t += i * (d < 4 ? 1.6 : 1);
    else o.t = max(0, o.t - i * 0.4);
    let wake = clamp(o.t / 2.2);
    world.setEgg(o, sin(now * 1.6 + o.i) * 0.12 + wake * sin(now * 26 + o.i) * 0.7 + o.fl * 0.5);
    if (wake >= 1) {
      burstEgg(o, 0);
      for (let k = 0; k < 2; k++) {
        let e = spawn('skitter', o.x + range(-0.5, 0.5), o.z + range(-0.5, 0.5), { emerge: 1, hp: 0.5 });
        if (e) e.s *= 0.66;
      }
    }
  }
  for (let v of world.vents) {
    if (abs(v.z - p.z) > 150 || (v.t -= i) > 0) continue;
    // it coughs, rests, and coughs again
    v.n = (v.n || 0) + 1;
    v.t = v.n % 14 ? 0.11 : range(1.4, 3);
    let k = v.s;
    fx.p({ x: v.x + range(-0.2, 0.2), y: v.y, z: v.z, vx: 0.9 + range(-0.5, 0.5), vy: range(3.4, 5.2) * k, vz: 0.7 + range(-0.5, 0.5), size: 0.9 * k, grow: 2.3 * k, life: range(2.6, 3.8), cell: (rand() * 4) | 0, col: [0.30, 0.29, 0.25], a: 0.34, drag: 0.8, soft: 1 });
    if (rand() < 0.5) fx.p({ x: v.x, y: v.y, z: v.z, vx: range(-1, 2), vy: range(4, 7), vz: range(-1, 2), size: 0.07, life: 1.6, cell: 15, col: [1.6, 0.9, 0.3], a: 1, add: 1, g: 2 });
  }
  for (let [x, z, r] of world.pools)
    if (!player.air && hypot(p.x - x, p.z - z) < r * 0.92) {
      if ((player.burn = (player.burn || 0) - i) < 0) {
        player.burn = 0.45;
        hurtPlayer(9, x, z);
        fx.acid(p.x, p.y, p.z, 0.4);
        snd.n({ type: 'highpass', f: 3400, d: 0.4, g: 0.12 });
      }
    }
  if (p.z < world.gate - 7 && !world.closing) {
    world.closing = 0.001;
    snd.boom(0.5);
    snd.wail(0.7, 0, 0.5);
  }
  if (world.closing && world.shut < 1) {
    world.setGate(min(1, world.shut + i / 1.9));
    player.shake = max(player.shake, 0.3 * panOf(world.cx(world.gate), world.gate).k);
    if (rand() < i * 20) fx.dust(world.cx(world.gate) + range(-9, 9), world.ground(world.cx(world.gate), world.gate), world.gate, 2, world.dust);
    if (world.shut >= 1) snd.boom(0.7);
  }
  if (world.shut > 0.5) p.z = min(p.z, world.gate - 4.4);
}
function makeSquad(i, t, e, n) {
  squad = [];
  for (let s = 0; s < i; s++)
    squad.push({
      x: t + (n ? (s % 2 ? 1 : -1) * 1.2 : range(-9, 9)),
      z: n ? e + (s >> 1) * 1.75 - 3 : e + range(-4, 5),
      y: 0,
      vx: 0,
      vz: 0,
      yaw: n ? (s % 2 ? PI / 2 : -PI / 2) : 0,
      hp: 190,
      clip: n ? 'seat' : 'idle',
      t: rand(),
      row: 0,
      rB: 0,
      bl: 0,
      cd: range(0, 1),
      ox: (s % 2 ? 1 : -1) * (3.6 + (s >> 1) * 2.7),
      oz: -2.4 + ((s * 7) % 5) * 1.25,
      seat: n,
      burst: 0,
      mag: 30,
      sd: rand() * 0.9,
      out: s * 0.16,
      fl: 0,
      stim: 0,
      role: 'grunt',
      // a place left empty is taken by someone without a name
      ...(hero ? hero.cast(s) : s === 2 && alive('doha') ? { id: 'doha', role: 'medic', tank: 1, ox: 2.4, oz: 2.8 } : s === 1 && alive('ban') ? { id: 'ban', role: 'heavy', ox: 3.4, oz: -3.4 } : s === 3 && alive('sera') ? { id: 'sera', role: 'spotter', ox: -4.6, oz: 3.6 } : {}),
    });
  for (let s of squad) s.mask = maskOf(KIT[s.role]);
}
/** Doha: finds who needs foam, goes to them, sprays. True while they have someone to look after. */
function tend(e, i) {
  if ((e.look = (e.look || 0) - i) < 0) {
    e.look = 0.3;
    let best = 0;
    e.care = null;
    let want = (who, need, d) => {
      let s = need - d;
      if (d < 30 && s > best) {
        best = s;
        e.care = who;
      }
    };
    if (player.hp < 178 && !player.dead) want(player, (1 - player.hp / 200) * 130 + 22, hypot(player.p.x - e.x, player.p.z - e.z));
    for (let s of squad)
      if (s !== e && !s.float && !s.thrown && !s.lost) {
        let d = hypot(s.x - e.x, s.z - e.z);
        if (s.hp <= 0) want(s, 46, d);
        else if (s.hp < 140) want(s, (1 - s.hp / 190) * 80 + 8, d);
      }
  }
  let t = e.care;
  if (!t || e.dry) {
    e.tank = min(1, e.tank + i * 0.11);
    if (e.tank > 0.4) e.dry = 0;
    return false;
  }
  let me = t === player,
    x = me ? t.p.x : t.x,
    z = me ? t.p.z : t.z,
    d = hypot(x - e.x, z - e.z),
    fallen = !me && t.hp <= 0,
    near = fallen ? 2 : 6.5,
    go = d > near ? min(7.4, (d - near) * 3 + 2) : 0;
  if (!me && !fallen && t.hp > 178) e.care = null;
  if (me && t.hp >= 199) e.care = null;
  e.vx += (((x - e.x) / (d + 0.01)) * go - e.vx) * min(1, i * 7);
  e.vz += (((z - e.z) / (d + 0.01)) * go - e.vz) * min(1, i * 7);
  e.x += e.vx * i;
  e.z += e.vz * i;
  world.clamp(e);
  e.y = floorY(e);
  e.yaw += wrapAngle(atan2(e.x - x, e.z - z) - e.yaw) * min(1, i * 9);
  let clip = go > 3 ? 'run' : go > 0.6 ? 'runfire' : 'aim';
  if (clip !== e.clip) {
    e.rB = e.row;
    e.bl = 1;
    e.clip = clip;
    e.t = 0;
  }
  if (d < near + 1.2 && (e.tank -= i * 0.13) > 0) {
    if (fallen) {
      t.tended = now;
      if ((t.help = (t.help || 0) + i / 2.1) >= 1) getUp(t);
    } else if (me) {
      player.hp = min(200, player.hp + 25 * i);
      player.foam = 0.25;
    } else t.hp = min(190, t.hp + 38 * i);
    if ((e.puff = (e.puff || 0) - i) < 0) {
      e.puff = 0.035;
      let a = kinds.soldier.point('foam', e.row, e.x, e.y, e.z, e.yaw, vec3()),
        ty = me ? player.p.y + 1.15 : t.y + (fallen ? 0.3 : 1.2),
        f = 0.34;
      for (let k = 0; k < 2; k++)
        fx.p({ x: a.x, y: a.y, z: a.z, vx: (x - a.x) / f + range(-0.9, 0.9), vy: (ty - a.y) / f + 7 * f * 0.5 + range(-0.6, 0.6), vz: (z - a.z) / f + range(-0.9, 0.9), size: range(0.07, 0.15), grow: 0.9, life: f * range(0.9, 1.25), cell: (rand() * 4) | 0, col: [0.8, 0.98, 0.92], a: 0.6, g: 7 });
      fx.p({ x: x + range(-0.35, 0.35), y: ty + range(-0.4, 0.3), z: z + range(-0.35, 0.35), vy: 0.25, size: range(0.12, 0.26), grow: 0.35, life: 0.9, cell: (rand() * 4) | 0, col: [0.82, 1, 0.94], a: me ? 0.16 : 0.42, drag: 2 });
    }
    if ((e.hiss = (e.hiss || 0) - i) < 0) {
      e.hiss = 0.16;
      let p = panOf(e.x, e.z);
      snd.foam(p.k, p.p);
    }
  } else if (e.tank <= 0) e.dry = 1;
  return true;
}
function getUp(t) {
  Object.assign(t, { hp: 95, down: 0, dead: 0, help: 0, clip: 'idle', t: 0, bl: 1, rB: t.row });
  if (t.id && !attract) radio.say('up_' + t.id, { keep: 3 });
}
/** a named one has this long on the ground before it is too late */
const LEFT = 36;
function lose(e) {
  if (e.lost || attract) return;
  e.lost = 1;
  story.lost[e.id] = 1;
  radio.say('lost_' + e.id, { urgent: 1, any: 1, keep: 30 });
  snd.t({ f: 520, f2: 130, d: 1.4, g: 0.14 });
}
/** anyone or anything on our side that is struck */
function hurtMate(t, n) {
  if (t.chew) return t.chew(n);
  if (t.fort) return hurtFort(t, n);
  if (t.hp <= 0 || t.seat || cine.on || t.called) return;
  if (t.line) n *= 0.42;
  t.hp -= n * (t.id ? 0.62 : 1);
  if (t.hp <= 0) downMate(t);
  else t.hit = 0.4;
}
/** everyone who can still stand, stands */
function reviveSquad() {
  for (const t of squad) {
    if (t.lost) continue;
    if (t.hp <= 0) Object.assign(t, { down: 0, dead: 0, help: 0, float: 0, thrown: 0, clip: 'run', ...(t.id ? {} : { x: player.p.x + range(-8, 8), z: player.p.z + 14 }) });
    t.hp = 190;
  }
}
function downMate(i) {
  if (!i.down) {
    i.down = 1;
    i.hp = 0;
    i.clip = rand() < 0.5 ? 'dieA' : 'dieB';
    i.t = 0;
    i.bl = 0;
    fx.blood(i.x, i.y + 1.3, i.z, 0, 0.5, 0, 1.5, [0.2, 0.01, 0.01]);
    fx.decal(i.x, i.z, 1.8, 12, [0.12, 0.008, 0.008]);
    if (i.id && !attract) radio.say('dn_' + i.id, { urgent: 1, keep: 4 });
  }
}
function updateSquad(i) {
  let t = kinds.soldier.clips;
  for (let e of squad) {
    e.bl = max(0, e.bl - i * 6);
    e.fl = max(0, e.fl - i * 3);
    e.stim -= i;
    let n = t[e.clip];
    e.t += i / n.dur;
    if (e.float) {
      e.y += (e.float - e.y) * i * 2.5;
      if (e.clip !== 'float') {
        e.clip = 'float';
        e.t = 0;
      }
      e.yaw += i * 0.6;
      continue;
    }
    if (e.thrown) {
      e.vy -= 18 * i;
      e.x += e.vx * i;
      e.z += e.vz * i;
      e.y += e.vy * i;
      if (world.indoor) {
        world.clamp(e);
      }
      if (e.y < world.ground(e.x, e.z)) {
        e.y = world.ground(e.x, e.z);
        e.thrown = 0;
        e.vx = e.vz = 0;
        e.clip = 'idle';
        hurtMate(e, 30);
        snd.boom(0.25);
      }
      continue;
    }
    if (hero && hero.fallen(e, i)) continue;
    if (e.hp <= 0) {
      e.y = world.ground(e.x, e.z);
      e.dead = (e.dead || 0) + i;
      if (e.id && !e.lost && !e.seat && !cine.on) {
        let by = hypot(player.p.x - e.x, player.p.z - e.z) < (ride ? 3.4 : 2.3) && !player.dead,
          care = now - (e.tended || -9) < 0.3;
        if (by || !care) e.help = clamp((e.help || 0) + (by ? i / 1.7 : -i * 0.5));
        if (e.help >= 1) {
          getUp(e);
          snd.ui(1);
        } else if (e.dead > LEFT && !(e.help > 0)) lose(e);
      }
      continue;
    }
    if (e.seat) {
      if (aboard) {
        e.y = ship.position.y + 1.36;
        e.z = e.z;
        continue;
      }
      if ((e.out -= i) > 0) {
        e.y = floorY(e);
        continue;
      }
      e.seat = 0;
      e.clip = 'run';
    }
    if (e.role === 'medic' && tend(e, i)) continue;
    let s = null,
      r = 42;
    if ((e.scan = (e.scan || 0) - i) < 0) {
      e.scan = 0.25 + rand() * 0.2;
      for (let T of foes)
        if (!T.dead && !T.wait && !T.raid && T.st !== 'bur') {
          let S = hypot(T.x - e.x, T.z - e.z);
          if (S < r) {
            r = S;
            s = T;
          }
        }
      e.tg = s;
    }
    let o = e.tg && !e.tg.dead && e.tg.st !== 'bur' ? e.tg : null,
      a = !o && boss && boss.on && !boss.end && !boss.hide && boss.st !== 'enter' && boss.core,
      l = !o && !a ? nests.find((T) => T.hp > 0 && hypot(T.x - e.x, T.z - e.z) < 34) : null,
      c = cos(player.yaw * 0.5),
      h = sin(player.yaw * 0.5),
      f = player.p.x + e.ox * c + e.oz * h,
      u = player.p.z - e.ox * h + e.oz * c;
    if (world.hold) {
      f = e.ox * 1.35;
      u = world.hold + abs(e.oz) * 0.8;
    }
    let d = vec3(f, 0, u);
    if (hero) hero.post(e, d);
    world.clamp(d);
    if (inShip(e)) {
      d.set(ship.position.x, 0, ship.position.z - 11);
    }
    let m = d.x - e.x,
      x = d.z - e.z,
      g = hypot(m, x),
      p = g > (e.mv ? 1.2 : 4);
    e.mv = p;
    let y = p ? min(g * 1.6, o && g < 14 ? 3.6 : 6.4) * (e.stim > 0 ? STIM.speed : 1) : 0;
    e.vx += ((p ? (m / g) * y : 0) - e.vx) * min(1, i * 6);
    e.vz += ((p ? (x / g) * y : 0) - e.vz) * min(1, i * 6);
    for (let T of squad)
      if (T !== e && T.hp > 0) {
        let S = e.x - T.x,
          b = e.z - T.z,
          P = hypot(S, b);
        if (P < 1.5 && !inShip(e)) {
          e.vx += (S / (P + 0.1)) * i * 14;
          e.vz += (b / (P + 0.1)) * i * 14;
        }
      }
    e.x += e.vx * i;
    e.z += e.vz * i;
    e.y = floorY(e);
    let _ = hypot(e.vx, e.vz),
      M = o ? o.x : a ? boss.x : l ? l.x : null,
      C = o ? o.z : a ? boss.z : l ? l.z : 0,
      A = M !== null ? atan2(e.x - M, e.z - C) : _ > 1 ? atan2(-e.vx, -e.vz) : player.yaw + sin(e.sd * 9) * 0.5;
    e.yaw += wrapAngle(A - e.yaw) * min(1, i * 7);
    let R =
      e.rel > 0
        ? 'reload'
        : M !== null
          ? _ > 1.2
            ? (abs(wrapAngle(atan2(-e.vx, -e.vz) - e.yaw)) < 1.4, 'runfire')
            : e.burst > 0
              ? 'fire'
              : 'aim'
          : _ > 1
            ? 'run'
            : 'idle';
    if (R !== e.clip && !(e.clip === 'hit' && e.t < 1)) {
      e.rB = e.row;
      e.bl = 1;
      e.clip = R;
      e.t = 0;
    }
    if (e.rel > 0) {
      e.rel -= i;
      continue;
    }
    e.cd -= i;
    if (e.role === 'heavy' && o && torch(e, o, i)) continue;
    if (e.role === 'spotter' && M !== null && (e.big = (e.big ?? 2) - i) < 0 && abs(wrapAngle(A - e.yaw)) < 0.3) {
      longShot(e);
      continue;
    }
    if (M !== null && e.cd < 0 && abs(wrapAngle(A - e.yaw)) < 0.3) {
      if (e.burst <= 0) {
        e.burst = 4 + ((rand() * 6) | 0);
      }
      e.burst--;
      e.cd = (e.burst > 0 ? 0.11 : range(0.3, 1)) / (e.stim > 0 ? STIM.rate : 1);
      if (--e.mag < 0) {
        e.mag = 30;
        e.rel = 1.8 * (e.stim > 0 ? STIM.reload : 1);
      }
      let T = kinds.soldier.point(BARREL[e.role], e.row, e.x, e.y, e.z, e.yaw, vec3()),
        S = o
          ? vec3(o.x + range(-0.5, 0.5), o.y + range(0.5, 1.3), o.z + range(-0.5, 0.5))
          : a
            ? vec3(boss.core.x + range(-0.7, 0.7), boss.core.y + range(-0.9, 0.9), boss.core.z + range(-0.7, 0.7))
            : vec3(l.x + range(-0.6, 0.6), l.y + range(0.5, 1.5), l.z);
      fx.tracer(T, S, [4, 1.9, 0.5], 0.04, 240, 8);
      tmpC.subVectors(S, T).normalize();
      fx.muzzle(T, tmpC, 0.9);
      let b = panOf(e.x, e.z);
      if (rand() < 0.6) {
        snd.far(b.k, b.p);
      }
      if (rand() < 0.55) {
        if (o) {
          hurtFoe(o, 6.5, o.T.z[o.type === 'sac' && rand() < 0.85 ? 0 : (rand() * 3) | 0], tmpC.x, tmpC.z);
          fx.blood(S.x, S.y, S.z, tmpC.x, 0.1, tmpC.z, 0.4, o.type === 'spitter' ? [0.24, 0.13, 0.03] : void 0);
        } else {
          if (a) {
            hurtQueen(1.6, null);
          } else {
            hurtNest(l, 5);
          }
        }
      }
    }
  }
}
/** Ban, close: a sheet of cutting flame that everything in front of them has to come through */
function torch(e, o, i) {
  let d = hypot(o.x - e.x, o.z - e.z);
  if (d > 9.5 || o.type === 'flyer') return false;
  let t = kinds.soldier.point('cutter', e.row, e.x, e.y, e.z, e.yaw, vec3()),
    s = -sin(e.yaw),
    c = -cos(e.yaw),
    p = panOf(e.x, e.z);
  for (let k = Math.floor(i * 80 + rand()); k > 0; k--) {
    let v = range(15, 21),
      blue = rand() < 0.3,
      w = range(-0.13, 0.13);
    fx.p({ x: t.x, y: t.y, z: t.z, vx: (s + c * w) * v, vy: range(-1.4, 0.6), vz: (c - s * w) * v, size: 0.14, grow: blue ? 1.4 : 3.4, life: blue ? range(0.12, 0.2) : range(0.3, 0.46), cell: (rand() * 4) | 0, col: blue ? [0.3, 0.55, 1.2] : [1.5, 0.5, 0.1], add: 1, a: 0.42, drag: 1.4 });
  }
  if (rand() < i * 9) fx.p({ x: e.x + s * 7, y: e.y + 0.7, z: e.z + c * 7, vy: 1.8, size: 0.8, grow: 2, life: 0.9, cell: (rand() * 4) | 0, col: [0.07, 0.065, 0.06], a: 0.4, drag: 1 });
  if ((e.cut = (e.cut || 0) - i) < 0) {
    e.cut = 0.12;
    snd.n({ type: 'bandpass', f: 520, f2: 900, d: 0.2, g: 0.16 * p.k, p: p.p });
    foesNear(e.x + s * 5, e.z + c * 5, 5.4, (f) => {
      let x = f.x - e.x,
        z = f.z - e.z,
        l = hypot(x, z) + 0.01;
      if (!f.dead && f.type !== 'flyer' && l < 9.8 && (x * s + z * c) / l > 0.86) hurtFoe(f, 8.5, null, s * 0.5, c * 0.5);
    });
  }
  return true;
}
/** Sera, once a while: one heavy round into whatever is worst for the rest */
function longShot(e) {
  let best = 0,
    t = null;
  for (let f of foes)
    if (!f.dead && !f.wait && f.st !== 'bur') {
      let d = hypot(f.x - e.x, f.z - e.z),
        w = { brute: 9, spitter: 7, lurk: 6, sac: d > 10 ? 5 : 0, flyer: 3, skitter: 1 }[f.type] - d * 0.05;
      if (d < 90 && w > best) {
        best = w;
        t = f;
      }
    }
  let q = !t && boss && boss.on && !boss.end && !boss.hide && boss.horn;
  if (!t && !q) return void (e.big = 0.6);
  e.big = 3.4;
  let a = kinds.soldier.point('long', e.row, e.x, e.y, e.z, e.yaw, vec3()),
    b = q ? q.clone() : vec3(t.x, t.y + (t.type === 'brute' ? 2.1 : 1), t.z),
    p = panOf(e.x, e.z);
  tmpC.subVectors(b, a).normalize();
  fx.beam(a, b, [2.6, 2.9, 3.2], 0.035, 0.22);
  fx.muzzle(a, tmpC, 1.7);
  snd.boom(0.12 + 0.12 * p.k, p.p);
  snd.n({ type: 'highpass', f: 2400, d: 0.1, g: 0.3 * p.k, p: p.p });
  if (q) hurtQueen(110, null);
  else hurtFoe(t, t.type === 'brute' ? 240 : 190, null, tmpC.x, tmpC.z);
}
var aboard = 0,
  inShip = (i) =>
    ship &&
    !aboard &&
    abs(i.x - ship.position.x) < 1.9 &&
    i.z > ship.position.z - 8.2 &&
    i.z < ship.position.z + 5.2 &&
    ship.visible &&
    ship.position.y < world.ground(ship.position.x, ship.position.z) + 3,
  floorY = (i) => {
    let t = world.ground(i.x, i.z);
    if (!inShip(i)) return t;
    let e = i.z - ship.position.z;
    return max(t, ship.position.y + 1.36 * clamp((e + 8) / 3));
  },
  eyePos = (i) => (ride && !player.dead ? rideEye(i) : i.set(player.p.x, player.p.y + 1.95 - player.dead * 0.9, player.p.z));
// The needle. A quarter of a life for nine seconds of being faster than they are.
var STIM = { time: 9, long: 13, cost: 50, floor: 80, rate: 1.6, speed: 1.3, reload: 0.6, crash: 2.6, prick: 0.34, hand: 1.05 },
  canStim = () => player.hp > STIM.floor && player.stim <= 0 && player.tired <= 0 && !player.shot && !aboard && !player.dead;
function takeStim() {
  player.hp -= STIM.cost;
  player.stim = player.up.needle ? STIM.long : STIM.time;
  player.pulse = 1;
  player.beat = 0.3;
  player.breathT = 0.5;
  player.punch = 1;
  slowmo = 0.3;
  snd.inject();
  for (let s of squad)
    if (s.hp > STIM.floor && s.role !== 'medic' && !s.seat && hypot(s.x - player.p.x, s.z - player.p.z) < 18) {
      s.hp -= 47;
      s.stim = STIM.time;
      s.fl = 1;
      s.rel = 0;
    }
}
function updateStim(i) {
  if (input.stim) {
    if (canStim()) {
      player.shot = 0.001;
      tipDone('#bo');
    } else if (player.stim <= 0 && !player.shot) snd.click(260);
  }
  input.stim = 0;
  if (player.shot) {
    let was = player.shot;
    player.shot += i;
    if (was < STIM.prick && player.shot >= STIM.prick) takeStim();
    if (player.shot > STIM.hand) player.shot = 0;
  }
  if (player.stim > 0 && (player.stim -= i) <= 0) {
    player.stim = 0;
    player.tired = STIM.crash;
    snd.breath(0, 1.6, 1);
  }
  player.tired = max(0, player.tired - i);
  player.mist = max(0, (player.mist || 0) * exp(-i * (player.tired > 0 ? 0.7 : 1.1)) - i * 0.02);
  player.pulse = (player.pulse || 0) * exp(-i * 6.5);
  player.punch = (player.punch || 0) * exp(-i * 5);
  player.foam -= i;
  player.load = max(0, (player.load || 0) * exp(-i * 0.9) - i * 6);
  let spent = player.tired > 0,
    low = player.hp < 60;
  if ((player.stim > 0 || spent || low) && !attract) {
    if ((player.beat -= i) < 0) {
      player.beat = player.stim > 0 ? 0.43 : spent ? 0.6 : 0.82;
      player.pulse = player.stim > 0 ? 1 : 0;
      snd.heart(player.stim > 0 ? 1 : 0.6);
    }
    if ((player.breathT -= i) < 0 && !low) {
      player.air_ ^= 1;
      if (!player.air_) player.mist = min(1, player.mist + (spent ? 0.8 : 0.45));
      player.breathT = spent ? 0.62 : 0.44;
      snd.breath(player.air_, spent ? 1.5 : 1, spent ? 1 : 0);
    }
  }
}
/** the scope: power, breath and the drift of a gun held by someone alive */
function updateScope(i) {
  if (aboard || ride || inShip(player.p)) input.tog = input.hold = input.ads = 0;
  player.zx += (POWERS[player.zoom] - player.zx) * min(1, i * 14);
  let up = scoped(),
    still = TOUCH && !lookTouch && !stickTouch,
    want = up && !player.gasp && (keys.ShiftLeft || keys.ShiftRight || still);
  if (want && !player.holding) snd.breath(1, 0.7);
  if (!want && player.holding) snd.breath(0, 0.6);
  player.holding = want;
  player.lungs = clamp(player.lungs + (want ? -i / 4.2 : i / 3));
  if (player.lungs <= 0) {
    player.gasp = 1;
    snd.breath(1, 1.7, 1);
  }
  if (player.lungs > 0.45) player.gasp = 0;
  player.steady += ((want ? 1 : 0) - player.steady) * min(1, i * 7);
}
const f_ = (i) => hypot(player.v.x, player.v.z) > 2.5 && rand() < i * 5;
function updatePlayer(i) {
  if (player.dead) {
    player.dead = min(1, player.dead + i * 1.4);
    gfx.u.fade.value = smooth(0.5, 1, player.dead);
    if (player.dead >= 1) {
      respawn();
    }
    return;
  }
  let walker = ride && ride.kind === 'walker';
  if (hero) hero.act(i);
  if (input.strike && player.strikes > 0 && !(aboard && !ride)) {
    // the carrier is asked for the place looked at
    cam.getWorldDirection(aimDir);
    let a = raycast(cam.position, aimDir, 130),
      d = clamp(a.t, 12, 95);
    if (abs(aimDir.y) < 0.5) {
      player.strikes--;
      tipDone('#bs');
      orbital(cam.position.x + aimDir.x * d, cam.position.z + aimDir.z * d);
    }
  }
  input.strike = 0;
  if (walker) {
    // the same two buttons, by other means
    if (input.gren && player.gr >= 1) {
      player.gr = 0;
      rockets();
    }
    if (input.dash || input.jump) stomp();
    input.gren = input.dash = input.jump = 0;
  }
  player.yaw -= input.lx;
  player.pitch = clamp(player.pitch - input.ly, -1.35, 1.35);
  player.swx += (clamp(input.lx * 5, -0.06, 0.06) - player.swx) * min(1, i * 10);
  player.swy += (clamp(input.ly * 5, -0.05, 0.05) - player.swy) * min(1, i * 10);
  input.lx = input.ly = 0;
  if (ride && ride.kind === 'door') holdDoor();
  let t = sin(player.yaw),
    e = cos(player.yaw),
    n = max(1, hypot(input.mx, input.mz)),
    s = input.mx / n,
    r = input.mz / n,
    o = s * e + r * t,
    a = -s * t + r * e,
    l = input.sprint && r < -0.4 && !input.fire && player.rel <= 0 && player.ads < 0.3 && !input.ads && player.tired <= 0;
  player.sprint += ((l ? 1 : 0) - player.sprint) * min(1, i * 9);
  let c = (walker ? 6.4 + 2.6 * player.sprint : 5.6 + 3.4 * player.sprint) * (1 - player.ads * 0.4) * (player.stim > 0 ? STIM.speed : player.tired > 0 ? 0.72 : 1) * (aboard ? 0 : 1) * (hero ? hero.speed() : 1);
  player.v.x += (o * c - player.v.x) * min(1, i * (walker ? 3.4 : 11));
  player.v.z += (a * c - player.v.z) * min(1, i * (walker ? 3.4 : 11));
  if (input.dash && player.dcd <= 0 && !aboard) {
    player.dash = 0.2;
    player.dcd = 1.1;
    let d = hypot(o, a) > 0.1 ? 1 : 0;
    player.dv.set((d ? o : t) * 21, 0, (d ? a : e) * 21);
    snd.n({
      type: 'bandpass',
      f: 500,
      f2: 1600,
      d: 0.22,
      g: 0.3,
    });
  }
  input.dash = 0;
  player.dash -= i;
  player.dcd -= i;
  player.dv.multiplyScalar(exp(-i * 7));
  if (input.jump && !player.air) {
    player.vy = 6.6;
    player.air = 1;
  }
  input.jump = 0;
  let h = inShip(player.p);
  player.p.x += (player.v.x + player.dv.x) * i;
  player.p.z += (player.v.z + player.dv.z) * i;
  if (h && player.p.z > ship.position.z - 5) {
    player.p.x = clamp(player.p.x, ship.position.x - 0.9, ship.position.x + 0.9);
    player.p.z = min(player.p.z, ship.position.z + 4.2);
  }
  world.clamp(player.p);
  // things that stand, and the pod that has just come down
  for (let d of supply && supply.st > 1 ? [...world.circles, [supply.x, supply.z, 1.15]] : world.circles) {
    let m = player.p.x - d[0],
      x = player.p.z - d[1],
      g = hypot(m, x),
      p = d[2] + (walker ? 1.3 : 0.55);
    if (g < p && g > 0.001) {
      player.p.x = d[0] + (m / g) * p;
      player.p.z = d[1] + (x / g) * p;
    }
  }
  for (let d of foes)
    if (!d.dead && d.type !== 'flyer') {
      let m = player.p.x - d.x,
        x = player.p.z - d.z,
        g = hypot(m, x),
        p = d.T.r + 0.4;
      if (walker) {
        // small things go under it
        if (g < 1.6 && d.type === 'skitter' && f_(i)) hurtFoe(d, 60, null, -m, -x, { pl: 1, gib: 1 });
        continue;
      }
      if (g < p && g > 0.01) {
        player.p.x += (m / g) * (p - g) * 0.6;
        player.p.z += (x / g) * (p - g) * 0.6;
      }
    }
  if (!aboard) {
    let d = floorY(player.p);
    if (player.air) {
      player.vy -= 19 * i;
      player.p.y += player.vy * i;
      if (player.p.y <= d) {
        player.p.y = d;
        player.air = 0;
        player.kv -= 0.03;
        snd.n({
          f: 220,
          d: 0.1,
          g: 0.25,
        });
      }
    } else {
      player.p.y += (d - player.p.y) * min(1, i * 16);
    }
  }
  let f = hypot(player.v.x, player.v.z),
    u = player.bob;
  if (!player.air) {
    player.bob += f * i * 0.62;
  }
  if ((u | 0) !== (player.bob | 0) && f > 2 && !ride) {
    snd.n({
      f: world.wet ? 1500 : 480,
      d: 0.06,
      g: 0.1,
      r: world.indoor ? 0.6 : 0,
    });
    snd.t({
      f: 75,
      f2: 45,
      d: 0.06,
      g: 0.12,
    });
  }
  updateStim(i);
  updateScope(i);
  player.ads += ((input.ads && player.rel <= 0 && !player.shot ? 1 : 0) - player.ads) * min(1, i * 13);
  player.heat = max(0, player.heat - i * (player.last > 0.3 ? 0.6 : 0.05));
  player.cool -= i;
  player.last += i;
  player.spread *= exp(-i * 6);
  player.kick *= exp(-i * 17);
  player.kv *= exp(-i * 11);
  player.shake *= exp(-i * 4.2);
  player.fire = max(0, player.fire - i * 14);
  player.hurtT += i;
  player.hurtA = max(0, player.hurtA - i * 1.6);
  player.dmgV += ((player.hp < 70 ? 0.45 * (1 - player.hp / 90) + 0.1 : 0) - player.dmgV) * min(1, i * 2.2);
  if (player.hurtT > 3.2) {
    player.sh = min(player.shMax, player.sh + i * 34);
  }
  // half a life comes back by itself; the rest is the medic's
  if (player.hurtT > 6 && player.hp < (player.up.foam ? 200 : 100)) {
    player.hp = min(player.up.foam ? 200 : 100, player.hp + i * 8);
  }
  player.gr = min(1, player.gr + i / 8);
  if (player.rel > 0) {
    let d = player.rel;
    player.rel -= i;
    if (d > player.relT * 0.55 && player.rel <= player.relT * 0.55) {
      snd.click(500);
    }
    if (player.rel <= 0) {
      player.ammo = player.mag;
      snd.click(1100);
    }
  }
  if (input.rel) {
    if (!ride) startReload();
    input.rel = 0;
  }
  if (ride) {
    if (input.fire && player.cool <= 0) rideFire();
  } else if (input.fire && player.cool <= 0 && player.rel <= 0 && !aboard && !(player.shot && player.shot < STIM.prick + 0.12) && player.ammo > 0) {
    fireShot();
  }
  if (input.gren && player.gr >= 1 && !aboard) {
    player.gr = 0;
    aimDir.set(0, 0.16, -1).normalize().applyQuaternion(cam.quaternion);
    grenades.push({
      p: eyePos(vec3()).addScaledVector(aimDir, 0.8),
      v: aimDir.clone().multiplyScalar(21).add(player.v),
      t: 0,
    });
    snd.n({
      type: 'bandpass',
      f: 300,
      f2: 900,
      d: 0.15,
      g: 0.3,
    });
  }
  input.gren = 0;
  for (let d = grenades.length - 1; d >= 0; d--) {
    let m = grenades[d];
    m.t += i;
    m.v.y -= 15 * i;
    m.p.addScaledVector(m.v, i);
    fx.p({
      x: m.p.x,
      y: m.p.y,
      z: m.p.z,
      size: 0.3,
      life: 0.1,
      cell: 8,
      col: [3, 1.2, 0.3],
      add: 1,
    });
    let x = world.ground(m.p.x, m.p.z),
      g = m.p.y < x + 0.15;
    foesNear(m.p.x, m.p.z, 1.3, (p) => {
      if (!p.dead && abs(p.y + 1 - m.p.y) < 1.6) {
        g = true;
      }
    });
    if (g || m.t > 2.2) {
      explodeAt(m.p.x, max(x, m.p.y - 0.3), m.p.z, 6.6, 190, {
        pl: 1,
      });
      grenades.splice(d, 1);
    }
  }
}
function updateCamera(i) {
  let t = player.shake * player.shake * (ride ? 0.32 : 0.5) + (aboard && !ride ? 0.012 : 0) + (player.stim > 0 ? 0.0012 : 0),
    e = now;
  eyePos(cam.position);
  let n = player.bob * PI,
    s = hypot(player.v.x, player.v.z) / 9;
  if (!player.dead && !ride) {
    cam.position.y += abs(sin(n)) * 0.06 * s;
    cam.position.x += cos(player.yaw) * sin(n) * 0.03 * s;
    cam.position.z -= sin(player.yaw) * sin(n) * 0.03 * s;
  }
  player.lean += (-input.mx * 0.018 - player.lean) * min(1, i * 7);
  // drift of the aim: breathing and pulse, wider on the move and in the crash, almost gone on a held breath
  let w = player.ads * 0.0034 * (1 + s * 2.2 + player.tired * 0.9) * (1 - player.steady * 0.94) + player.tired * 0.004,
    wx = w * (sin(e * 0.93) + 0.45 * sin(e * 2.1 + 1)),
    wy = w * (sin(e * 1.31 + 2) + 0.35 * sin(e * 2.9));
  cam.rotation.set(
    player.pitch + player.kv + t * sin(e * 71) + wy,
    player.yaw + t * sin(e * 57 + 2) + wx,
    player.lean + t * 0.7 * sin(e * 63 + 4) + player.dead * 0.7,
    'YXZ',
  );
  let r = cam.aspect < 1 ? 84 : 72,
    o =
      r +
      (player.sprint * 6 + (player.dash > 0 ? 9 : 0) - player.kick * 0.6 + (player.stim > 0 ? 4 : 0) + (player.punch || 0) * 9) * (1 - player.ads) -
      (r - zoomFov(r, player.zx)) * smooth(0.2, 1, player.ads);
  if (abs(cam.fov - o) > 0.02) {
    cam.fov += (o - cam.fov) * min(1, i * 18);
    cam.updateProjectionMatrix();
  }
  if (player.tp) {
    cam.updateMatrixWorld();
    cam.position.addScaledVector(vec3(0.75, 0.35, 3.1).applyQuaternion(cam.quaternion), 1);
    cam.position.y = max(cam.position.y, world.ground(cam.position.x, cam.position.z) + 0.4);
  }
  cam.updateMatrixWorld();
  let a = player.ads,
    l = player.rel > 0 ? sin(clamp(1 - player.rel / player.relT) * PI) : 0,
    c = player.sprint,
    h = cam.aspect < 1;
  // recoil: two damped springs, thrown by each round and settling before the next
  let gv = player.gv,
    gp = player.gp;
  for (let k = 0; k < 4; k++) {
    let q = i / 4;
    gv.x += (-gp.x * 1100 - gv.x * 40) * q;
    gv.y += (-gp.y * 900 - gv.y * 36) * q;
    gv.z += (-gp.z * 1300 - gv.z * 46) * q;
    gp.x += gv.x * q;
    gp.y += gv.y * q;
    gp.z += gv.z * q;
  }
  let jab = player.shot ? smooth(0, 0.2, player.shot) * (1 - smooth(0.62, STIM.hand, player.shot)) : 0,
    tr = player.stim > 0 ? 0.0016 : player.tired * 0.002;
  gun.position.set(
    (h ? 0.115 : 0.19) * (1 - a) + player.swx * 0.8 + sin(n) * 0.012 * s + jab * 0.05 + tr * sin(e * 43),
    -0.205 + a * 0.012 - l * 0.1 - c * 0.03 - abs(cos(n)) * 0.014 * s + player.swy * 0.6 - player.air * 0.01 - jab * 0.05 + tr * sin(e * 37 + 1) + (player.tired ? sin(e * 5) * 0.006 : 0),
    -0.4 + gp.z + a * 0.06 + c * 0.05,
  );
  gun.rotation.set(
    gp.x * 0.62 + l * 0.42 - c * 0.22 + player.swy - jab * 0.12,
    player.swx * 1.5 + c * 0.55 + (1 - a) * 0.035 + gp.y * 0.3 - jab * 0.16,
    -player.swx - l * 0.55 + c * 0.25 + gp.y * 0.55 - jab * 0.2,
  );
  poseJab();
  if (hero) hero.pose(i);
  else flash.update(i);
  if (gunFlash) gunFlash.intensity *= exp(-i * 38);
  gunHeat.value = player.heat;
  gunCam.aspect = cam.aspect;
  gunCam.fov = h ? 62 : 50;
  gunCam.updateProjectionMatrix();
  gunHand.position.set(-0.03 * l, -l * 0.2, l * 0.27);
  gunHand.visible = !player.shot;
  gunScene.visible = !player.tp && (hero || a < 0.93) && !player.dead && !ride;
  gfx.u.scope.value = hero || player.tp ? 0 : smooth(0.8, 0.97, a);
  gfx.u.power.value = player.zx;
  gfx.u.eye.value.set(player.swx * 1.1 + gp.y * 0.05, -player.swy * 1.1 + gp.x * 0.16);
  U.uNear.value = gfx.u.scope.value * player.zx;
  if (frameCine(cam)) {
    gunScene.visible = false;
    gfx.u.scope.value = U.uNear.value = 0;
  }
}
/** The left hand with the needle, before the eye: up from the belt, into the neck, away. */
function poseJab() {
  let t = player.shot;
  jabHand.visible = !!t;
  if (!t) return;
  let up = smooth(0, 0.22, t),
    in_ = smooth(0.25, STIM.prick, t),
    out = smooth(0.62, STIM.hand, t),
    h = cam.aspect < 1 ? 0.62 : 1;
  jabHand.position.set((-0.42 + 0.25 * up + 0.05 * in_ - 0.32 * out) * h, -0.4 + 0.29 * up + 0.035 * in_ - 0.36 * out, (-0.42 + 0.02 * up + 0.13 * in_) * (h < 1 ? 1.75 : 1));
  jabHand.rotation.set(0.5 * (1 - up) - 0.12 * in_, 0.25 - 0.2 * in_, 0.25 * up - 0.5 * out);
  injector.set(1 - smooth(STIM.prick, 0.62, t));
}
function launchShuttle(i) {
  shuttleN = i + 1;
  objective('o8', `${shuttleN} / 3`);
  story.ships = max(story.ships, shuttleN);
  let t = shuttles[i];
  if (t && !t.fly) {
    t.fly = 0.01;
    snd.boom(0.5);
    snd.tape.play('thrust', { g: 0.7 });
  }
}
/** what the run had been when this stand began: a death goes back to it, losses and all */
let before = null;
function enterBeat(i) {
  beat = i;
  beatT = 0;
  beatKills = 0;
  before = snapshot();
  let e = beats[i];
  if (e && e.in) e.in();
}
const growNest = (x, z, hp) => {
  if (z > player.p.z + 2) return;
  let y = world.ground(x, z),
    m = new Mesh(world.nestGeo, world.nestMat);
  m.position.set(x, y - 0.1, z);
  m.castShadow = true;
  world.group.add(m);
  nests.push({ x, y, z, hp, m, fl: 0 });
};
/** that much of what is still standing falls */
const dropHorde = (k) => {
  for (let e of foes) if (!e.dead && rand() < k) later(rand() * 0.7, () => !e.dead && hurtFoe(e, 9999, null, range(-1, 1), range(-1, 1)));
};
/** they stop, all of them, and listen */
const quietNow = () => {
  for (let e of foes) if (!e.dead && e.type !== 'flyer' && e.st === 'go') Object.assign(e, { wait: range(5.8, 7), vx: 0, vz: 0 }) && setClip(e, 'idle');
};
const setGoals = (l) => (goals = l);
setGoals.fill = (i, k) => goals[i] && (goals[i].fill = k);
const setGoal = (v) => (goal = v),
  setAboard = (v) => (aboard = v),
  resetBeatT = () => (beatT = 0),
  holdThe = (z) => (world.hold = z),
  goSlow = (t) => (slowmo = max(slowmo, t)),
  clearQueue = () => (queue = []);
function clearAll(gone) {
  foes = [];
  corpses = [];
  quills.clear();
  if (world && world.bulge) for (let t of world.bulge) t.set(0, 9999, 0, 1);
  grenades = [];
  queue = [];
  nests.forEach((i) => world.group.remove(i.m));
  nests = [];
  snd.tape.hold('burn', 0);
  clearHazards();
  clearLate();
  clearBoss();
  leaveRide();
  let w = getWalker();
  if (w) world.group.remove(w.g);
  dropWalker();
  cine.done = null;
  cut();
  radio.clear();
  if (gone) {
    clearGear();
    noBot();
  } else mendAll();
  if (hero) hero.clear(gone);
  goal = null;
  goals = [];
  if (world) world.hold = 0;
  slowmo = 0;
  fx.clearDecals();
  for (let i in fx.K) fx.K[i].L.length = 0;
}
/** what was picked between chapters, and what the rank is worth */
function outfit() {
  player.up = Object.fromEntries(story.up.map((k) => [k, 1]));
  player.mag = player.up.drum ? 60 : 40;
  player.shMax = 100 + rank() * 15 + (player.up.plate ? 50 : 0);
  player.sh = player.shMax;
  player.ammo = player.mag;
}
function respawn() {
  let i = beat,
    kept = Math.floor(beatKills * 0.7),
    t = player.p.clone();
  clearAll();
  Object.assign(story, { lost: { ...before.lost }, choice: before.choice, ships: before.ships });
  player.dead = 0;
  player.hp = 200;
  player.sh = player.shMax;
  player.ammo = player.mag;
  player.rel = 0;
  player.dmgV = 0;
  player.gr = 1;
  player.stim = player.tired = 0;
  player.dv.set(0, 0, 0);
  gfx.u.fade.value = 1;
  fadeTo = 0;
  aboard = 0;
  beats = CHAPTERS[chapter](world.indoor);
  if (hero) hero.respawn(t);
  else if (chapter === 1) {
    player.p.set(world.cx(t.z + 10), 0, t.z + 10);
    world.clamp(player.p);
  } else if (world.grown) {
    player.p.set(0, 0, min(18, t.z + 8));
  } else {
    player.p.set(...world.start);
  }
  player.p.y = world.ground(player.p.x, player.p.z);
  player.air = 0;
  if (hero) enterBeat(i);
  else if (world.indoor) {
    if (hall.ph < 3) CHAPTERS.seat(9);
    makeSquad(8, 0, 11);
    enterBeat(max(1, i));
  } else {
    makeSquad(chapter === 2 ? 10 : 8, player.p.x, player.p.z + 3);
    enterBeat(i);
    // what was already put down stays down
    beatKills = kept;
    for (let n = min(kept, queue.length); n > 0; n--) queue.splice((rand() * queue.length) | 0, 1);
  }
}
var fadeTo = 0,
  picking = null;
async function loadChapter(i, part = 0) {
  busy = true;
  if (world) {
    clearAll(1);
    scene.remove(world.group);
    world.group.traverse((e) => {
      if (e.geometry && e.isMesh) {
        e.geometry.dispose();
        // tubes, signs and sky are made anew each time; the shared sheets stay
        if (e.isInstancedMesh) e.dispose();
      }
    });
  }
  chapter = i;
  if (i > 1) await queenReady;
  world = await (hero ? hero.world(i, gfx, lib.noise) : i === 1 ? worldCanyon(gfx, lib.noise) : i === 2 ? worldCity(gfx, lib.noise) : part ? worldHall(gfx, lib.noise) : worldCity(gfx, lib.noise, 1));
  world.grown = i === 3 && !part;
  world.dust ||= i === 1 ? [0.27, 0.255, 0.235] : [0.14, 0.15, 0.17];
  scene.add(world.group);
  scene.environment = gunScene.environment = world.env;
  scene.environmentIntensity = world.envK;
  gunScene.environmentIntensity = world.envK * 1.2;
  U.uWet.value = world.wet || 0;
  gfx.grade(world.grade);
  fx.ground = world.ground;
  fx.gore = world.gore;
  fx.lit.value.setRGB(...(world.lit ? world.lit : i === 1 ? [0.95, 0.88, 0.76] : [0.45, 0.52, 0.65]));
  fx.amb.value.setRGB(...(world.amb ? world.amb : i === 1 ? [0.30, 0.32, 0.34] : [0.2, 0.24, 0.3]));
  gunSun.color.copy(world.sun.color);
  gunSun.intensity = world.gunK ?? (i === 1 ? 3 : 1.7);
  gunHemi.color.copy(world.hemi.color);
  gunHemi.groundColor.copy(world.hemi.groundColor);
  gunHemi.intensity = world.hemi.intensity * 1.1;
  let t = world.sun.shadow.updateMatrices.bind(world.sun.shadow);
  world.sun.shadow.updateMatrices = (e) => {
    for (let n in crowds) {
      crowds[n].L.forEach((s) => (s.m.visible = false));
      if (crowds[n].S) {
        crowds[n].S.m.visible = crowds[n].S.n > 0;
      }
    }
    t(e);
  };
  shuttles = [];
  ship = null;
  if (lib.shipG) {
    let e = (n, s, r, o = 0) => {
      let a = new Group(),
        l = new Mesh(lib.shipG, lib.shipM),
        c = new Mesh(lib.rampG, lib.shipM);
      l.castShadow = true;
      a.fans = lib.shipJ.fans.map((f, k) => {
        let m = new Mesh(lib.fanG, lib.shipM);
        m.position.set(...f);
        m.turn = k & 1 ? 1 : -1;
        a.add(m);
        return m;
      });
      c.position.set(0, 1.3, -5);
      c.rotation.x = -0.43;
      a.add(l, c);
      a.ramp = c;
      a.gunL = new Mesh(lib.gunG, lib.gunM);
      // on an arm out of the door and low, so that the lintel stays out of the gunner's sight
      a.gunL.position.set(-2.7, 2, lib.shipJ.gunL[2]);
      let arm = new Mesh(new CylinderGeometry(0.05, 0.05, 1, 12).rotateZ(PI / 2), lib.dark);
      arm.position.set(-2.24, 1.42, lib.shipJ.gunL[2]);
      a.add(arm);
      a.add(a.gunL);
      a.position.set(n, s, r);
      a.rotation.y = o;
      world.group.add(a);
      return a;
    };
    if (hero) ship = hero.ship(i, e);
    if (!hero && i === 1) {
      ship = e(0, 0, 46);
      shuttles = [e(-24, world.ground(-24, 34), 34, 0.4), e(25, world.ground(25, 30), 30, -0.5)];
      world.circles.push([-24, 34, 5], [25, 30, 5]);
    }
    if (!hero && i === 2) {
      shuttles = [-15, 0, 15].map((n) => e(n, 0, 40, PI));
      ship = e(0, 0, 200);
      ship.visible = false;
    }
  }
  if (!ship) {
    ship = new Group();
    ship.ramp = new Group();
    ship.visible = !hero && i === 1;
    world.group.add(ship);
  }
  if (!attract && !part) writeStory(i);
  outfit();
  player.hp = 200;
  player.strikes = 0;
  player.stim = player.tired = player.shot = 0;
  player.v.set(0, 0, 0);
  player.dv.set(0, 0, 0);
  player.p.set(...world.start);
  player.yaw = 0;
  player.vy = player.air = 0;
  aboard = 0;
  hall.ph = 1;
  if (hero) hero.load(i);
  SET[i]();
  beats = CHAPTERS[i](part);
  enterBeat(0);
  ambience(i);
  snd.bpm = tune(i) === 3 ? 103 : 162;
  hud.card.innerHTML = `<b>${i}</b><span>${text('c' + i)}</span>`;
  hud.card.className = attract || part ? '' : 'on';
  setTimeout(() => hud.card.className === 'on' && (hud.card.className = ''), 2600);
  gfx.u.fade.value = 1;
  fadeTo = 0;
  busy = false;
}
const glyph = (d) => `<svg viewBox="0 0 36 36"><path d="${d}"/></svg>`;
/** between chapters: the rank, who is missing, and one of three to take */
function choose(done) {
  let l = offered(chapter + 1),
    pickOne = (k) => {
      if (!picking) return;
      picking = null;
      if (k) story.up.push(k);
      snd.ui(1);
      hud.card.className = '';
      hud.hud.classList.remove('done');
      done();
    };
  picking = l.map((k) => () => pickOne(k));
  hud.card.innerHTML = `<p><b>${pick(RANK[rank()])}</b>${NAMED.filter((n) => !alive(n)).map((n) => `<s>${pick(NAMES[n])}</s>`).join('')}</p><div>${l.map((k, i) => `<button data-k="${i}">${glyph(PERKS[k].d)}<span>${pick(PERKS[k].name)}</span><kbd>${i + 1}</kbd></button>`).join('')}</div>`;
  hud.card.className = 'on pick' + (TOUCH ? ' touch' : '');
  hud.hud.classList.add('done');
  if (document.exitPointerLock) document.exitPointerLock();
  hud.card.querySelectorAll('button').forEach((b, i) => (b.onclick = (e) => (e.stopPropagation(), pickOne(l[i]))));
  // looked on, he takes one himself unless he is told
  if (watching) setTimeout(() => watching && picking && pickOne(l[(Math.random() * l.length) | 0]), 3600);
}
function showEnd(good) {
  if (hero) return hero.end(good);
  story.kills = max(story.kills, player.kills);
  let row = (k, v) => `<li><span>${text(k)}</span><b>${v}</b></li>`;
  hud.card.innerHTML = `<h2>${text(good ? 'endA' : 'endB')}</h2><p>${['rin', ...NAMED].map((n) => (n === 'rin' ? good : alive(n)) ? `<em>${pick(NAMES[n])}</em>` : `<s>${pick(NAMES[n])}</s>`).join('')}</p><ul>${row('ships', `${story.ships} / 3`)}${row('tags', `${story.tags.length} / 5`)}<li><span>${pick(RANK[rank()])}</span><b>${story.kills}</b></li></ul><button id=ag>${text('again')}</button>`;
  hud.card.className = 'on end';
  hud.hud.classList.add('done');
  if (document.exitPointerLock) {
    document.exitPointerLock();
  }
  qsel('#ag').onclick = (i) => {
    i.stopPropagation();
    hud.card.className = '';
    hud.hud.classList.remove('done');
    setStory();
    player.kills = 0;
    loadChapter(1);
  };
}
/** to black, then on; the step is asleep while it happens, so the clock is the page's own */
function fade(then) {
  if (simming) return void then();
  let t0 = performance.now(),
    go = () => {
      let k = (performance.now() - t0) / 700;
      gfx.u.fade.value = clamp(k);
      shown(0);
      if (k < 1) requestAnimationFrame(go);
      else then();
    };
  go();
}
function updateBeat(i) {
  if (busy || player.dead) return;
  beatT += i;
  runQueue();
  let t = beats[beat];
  if (!t) return;
  let e = t.up(i);
  if (e === 'end') beats = [];
  else if (e === 'part') {
    busy = true;
    fade(() => loadChapter(3, 1));
  } else if (e === 'next') {
    busy = true;
    let n = chapter + 1;
    if (attract) fade(() => loadChapter(1));
    else if (simming) {
      story.up.push(offered(n)[0]);
      loadChapter(n);
    } else fade(() => choose(() => loadChapter(n)));
  } else if (e) {
    enterBeat(beat + 1);
  }
  if (world.storm && (boltT -= i) < 0 && ((boltT = range(4, 11)), (U.uFlash.value = 1), snd.thunder(range(0.5, 1)), hero || chapter === 2)) {
    let n = range(-120, 120),
      s = -range(90, 200);
    fx.bolt(vec3(n, 130, s), vec3(n + range(-20, 20), 0, s), {
      w: 0.7,
      life: 0.35,
      jag: 0.1,
      br: 5,
      col: [2.4, 2.8, 4.5],
      seg: 26,
    });
  }
  U.uFlash.value *= exp(-i * 6.5);
  if (U.uFlash.value > 0.25 && rand() < 0.08) {
    U.uFlash.value = min(1, U.uFlash.value * 1.7);
  }
  shuttles.forEach((n) => {
    if (n.fly) {
      n.fly += i;
      n.position.y += i * min(16, n.fly * 4);
      n.position.z += i * max(0, n.fly - 2) * 5;
      if (n.fly < 4) {
        fx.p({
          x: n.position.x + range(-5, 5),
          y: 0.4,
          z: n.position.z + range(-5, 5),
          vx: range(-9, 9),
          vz: range(-12, 2),
          vy: 1,
          size: 2,
          grow: 4,
          life: 1,
          cell: (rand() * 4) | 0,
          col: [0.3, 0.32, 0.36],
          a: 0.4,
          drag: 2,
        });
      }
      if (n.fall) {
        n.fallV = (n.fallV || 6) - 13 * i;
        n.position.y += (n.fallV - min(16, n.fly * 4)) * i;
        n.rotation.z += i * 0.42;
        n.rotation.x += i * 0.2;
        if (rand() < i * 26) fx.p({ x: n.position.x + range(-3, 3), y: n.position.y + 2, z: n.position.z + range(-3, 3), vy: 2, size: 2.4, grow: 4, life: 2.6, cell: (rand() * 4) | 0, col: rand() < 0.3 ? [2.4, 0.9, 0.2] : [0.05, 0.05, 0.055], add: 0, a: 0.7, drag: 0.6 });
        if (n.position.y < 0 && n.visible) {
          n.visible = false;
          for (let k = 0; k < 5; k++) explodeAt(n.position.x + range(-6, 6), 1, n.position.z + range(-5, 5), 6, 40, { k: 2 });
          U.uFlash.value = 0.8;
          player.shake = 1;
        }
      }
      if (n.fly > 14) {
        n.visible = false;
      }
    }
  });
  nests.forEach((n) => {
    n.fl *= 0.9;
    n.m.scale.setScalar((world.grown ? 1.5 : 1) + sin(now * 3 + n.z) * 0.015 + n.fl * 0.03);
  });
  snd.mus += (clamp(foesLeft() / 60 + (boss && boss.on ? 0.85 : 0) + 0.18) - snd.mus) * min(1, i * 0.7);
}
var autoT = 0,
  auto = { choice: 'guard' };
var mark = null;
function autopilot(i) {
  if (hero) return hero.auto(i);
  autoT += i;
  let t = null,
    e = 60;
  for (let f of foes)
    if (!f.dead && !(f.wait > 0) && f.st !== 'bur') {
      // stay with the one already picked: in a ring the nearest changes every step and the aim never settles
      let u = hypot(f.x - player.p.x, f.z - player.p.z) * (f.type === 'spitter' ? 0.8 : f.type === 'sac' ? 0.6 : 1) * (f === mark ? 0.3 : 1);
      if (u < e) {
        e = u;
        t = f;
      }
    }
  if (t && t === mark) e = min(60, e / 0.3);
  mark = t;
  let n,
    s,
    r,
    o = goals.length ? (goals[auto.choice === 'signal' ? 1 : 0] || goals[0]).p : goal,
    a = cam.position,
    l = beats[beat] && beats[beat].run,
    c = nests.find((f) => f.hp > 0 && hypot(f.x - player.p.x, f.z - player.p.z) < 36);
  if (t && !(l && e > 7) && !(c && e > 5)) {
    n = t.x;
    s = t.y + (t.type === 'spitter' ? 1.4 : t.type === 'brute' ? 1.5 : t.type === 'flyer' ? 0 : t.type === 'lurk' ? 1.4 : t.type === 'sac' ? 0.65 : 0.9);
    r = t.z;
  } else {
    let f = nests.find((u) => u.hp > 0 && hypot(u.x - player.p.x, u.z - player.p.z) < 45);
    if (boss && boss.on && !boss.end) {
      let u = !boss.hide && (boss.hit.find((d) => d.m > 1.3) || boss.hit[1]);
      if (u) {
        n = u.p.x;
        s = u.p.y;
        r = u.p.z;
        e = 5;
      }
    } else if (f) {
      n = f.x;
      s = f.y + 0.9;
      r = f.z;
      e = 20;
    } else {
      if (o) {
        n = o.x;
        s = a.y - 0.1;
        r = o.z;
        e = 99;
      }
    }
  }
  input.fire = input.ads = 0;
  input.mx = input.mz = 0;
  input.sprint = 0;
  if (n !== void 0) {
    let f = atan2(-(n - a.x), -(r - a.z)),
      u = atan2(s - a.y, hypot(n - a.x, r - a.z)),
      d = wrapAngle(f - player.yaw),
      m = u - player.pitch,
      x = min(1, i * 9);
    input.lx = -d * x;
    input.ly = -m * x;
    if (abs(d) < max(0.06, 0.5 / max(e, 1)) && abs(m) < max(0.08, 0.4 / max(e, 1)) && e < 60) {
      input.fire = 1;
    }
    if (e > 24 && e < 60 && !attract && !ride) {
      input.ads = 1;
    }
  }
  if (goals.length && auto.choice === 'signal') l = 1;
  if (o && (!t || l || e > 14 || (supply && supply.st < 3) || (ride && !(c && hypot(c.x - player.p.x, c.z - player.p.z) < 22)))) {
    let f = atan2(-(o.x - player.p.x), -(o.z - player.p.z)) - player.yaw;
    if (hypot(o.x - player.p.x, o.z - player.p.z) > 1) {
      input.mx = -sin(f);
      input.mz = -cos(f);
      input.sprint = 1;
      if (l) {
        input.dash = rand() < 0.02;
      }
    }
  } else {
    if (t && e < 7 && !aboard) {
      input.mz = 1;
      input.mx = sin(autoT * 0.8);
      if (e < 3.2 && rand() < 0.06) {
        input.dash = 1;
      }
    } else {
      if (!aboard) {
        input.mx = sin(autoT * 0.7) * 0.6;
      }
    }
  }
  for (let u of hazards) {
    if (u.kind === 3) {
      if (abs(hypot(u.x - player.p.x, u.z - player.p.z) - u.r) < 3 && !ride) input.jump = 1;
      continue;
    }
    if (u.hide || !inside(u, player.p.x, player.p.z, 1)) continue;
    // out of it the short way: away from the middle, or across a lane
    let c = player.p.x - u.x,
      d = player.p.z - u.z,
      f = u.kind === 2 ? (c * cos(u.yaw) - d * sin(u.yaw) > 0 ? 1 : -1) : 0,
      w = (f ? atan2(-cos(u.yaw) * f, sin(u.yaw) * f) : atan2(-(c + 0.1), -d)) - player.yaw;
    input.mx = -sin(w);
    input.mz = -cos(w);
    if (u.t < 0.42 && player.dcd <= 0 && !ride) input.dash = 1;
  }
  // one of ours is down near by: go and stand over them
  let fell = squad.find((q) => q.id && q.hp <= 0 && !q.lost && !q.seat && hypot(q.x - player.p.x, q.z - player.p.z) < 16);
  if (fell && !hazards.length && !l) {
    let w = atan2(-(fell.x - player.p.x), -(fell.z - player.p.z)) - player.yaw,
      d = min(1, hypot(fell.x - player.p.x, fell.z - player.p.z) / 2);
    input.mx = -sin(w) * d;
    input.mz = -cos(w) * d;
  }
  if (player.strikes > 0 && t && e > 14 && foesLeft() > 45 && rand() < 0.02) input.strike = 1;
  let h = 0;
  foesNear(n || 0, r || 0, 5, (f) => {
    if (!f.dead) {
      h++;
    }
  });
  if (h > 4 && e < 26 && e > 6) {
    input.gren = 1;
  }
  if ((e < 12 && foesLeft() > 25) || (boss && boss.on && boss.st === 'stag')) {
    if (canStim() && player.hp > 120) input.stim = 1;
  }
}
var keys = {},
  locked = false,
  fireTouch = 0,
  stickTouch = null,
  lookTouch = null,
  readKeys = () => {
    if (!attract) {
      input.mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      input.mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      input.sprint = keys.ShiftLeft;
    }
  };
addEventListener('keydown', (i) => {
  if (!i.repeat) {
    if (picking) {
      let f = picking['123'.indexOf(i.key)];
      if (f) f();
      return;
    }
    if (i.code === 'KeyM') return setQuiet(snd.on && !snd.quiet);
    if (hero && i.code === 'KeyV') return watch(!watching);
    if (watching) {
      if (!/^(Key[WASDEGTCFQ]|Arrow|Space|Shift)/.test(i.code)) return;
      watch(false);
    }
    if (attract) {
      begin();
    }
    keys[i.code] = 1;
    readKeys();
    if (i.code === 'Space') {
      input.jump = 1;
      i.preventDefault();
    }
    if (i.code === 'KeyR') {
      input.rel = 1;
    }
    if (hero && i.code === 'KeyQ') {
      input.flash = 1;
    } else if (i.code === 'KeyG' || i.code === 'KeyQ') {
      input.gren = 1;
    }
    if (i.code === 'KeyT') {
      input.strike = 1;
    }
    if (i.code === 'KeyE') {
      input.stim = 1;
    }
    if (i.code === 'KeyC' || i.code === 'KeyZ') {
      toggleScope();
    }
    if (i.code === 'KeyX') {
      setZoom(player.zoom ^ 1);
    }
    if (i.code === 'KeyF' || i.code === 'ControlLeft') {
      input.dash = 1;
    }
    if (i.code === 'KeyV') {
      player.tp ^= 1;
    }
  }
});
addEventListener('keyup', (i) => {
  keys[i.code] = 0;
  readKeys();
});
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === gfx.r.domElement;
  if (!locked) {
    input.fire = input.hold = 0;
  } else noLock = 0;
});
document.addEventListener('pointerlockerror', () => (noLock = 1));
/** aim speed falls with magnification, so a hand's width is the same distance on the screen */
var aimScale = () => Math.pow(1 / power(cam.aspect < 1 ? 84 : 72, min(cam.fov, cam.aspect < 1 ? 84 : 72)), 0.92),
  noLock = 0,
  edge = { x: 0.5, y: 0.5 };
/** where the pointer cannot be locked, it steers: moving looks, resting on an edge keeps turning */
function steerEdge(i) {
  if (!noLock || locked || TOUCH) return;
  let x = edge.x < 0.08 ? 1 - edge.x / 0.08 : edge.x > 0.92 ? -(edge.x - 0.92) / 0.08 : 0,
    y = edge.y < 0.08 ? 1 - edge.y / 0.08 : edge.y > 0.92 ? -(edge.y - 0.92) / 0.08 : 0;
  input.lx -= x * 2.4 * i * aimScale();
  input.ly -= y * 1.4 * i * aimScale();
}
var wheelAt = 0;
addEventListener(
  'wheel',
  (i) => {
    if (attract) return;
    i.preventDefault();
    if (player.ads < 0.3 || abs(i.deltaY) < 4 || i.timeStamp - wheelAt < 160) return;
    wheelAt = i.timeStamp;
    setZoom(i.deltaY < 0 ? 1 : 0);
  },
  { passive: false },
);
function setZoom(z) {
  if (z !== player.zoom) snd.click(1500);
  player.zoom = z;
}
function toggleScope() {
  if (!hero && (aboard || ride || inShip(player.p))) return;
  input.tog = input.tog || input.hold ? 0 : 1;
  input.hold = 0;
  tipDone('#ba');
}
addEventListener('mousemove', (i) => {
  edge.x = i.clientX / innerWidth;
  edge.y = i.clientY / innerHeight;
  if (!(attract || watching || i.sourceCapabilities?.firesTouchEvents) && (locked || noLock || i.buttons)) {
    let t = 0.0021 * aimScale();
    input.lx += i.movementX * t;
    input.ly += i.movementY * t;
  }
});
/** the chapter tapped while the game was still loading: it starts as soon as it can */
var asked = 0,
  askedTo = 0;
// which piece of music a chapter has, and what its air sounds like
const tune = (i) => (hero ? hero.tune[i] : i), ambience = (i) => (hero ? snd.amb(hero.amb(i), i, tune(i)) : snd.amb(i));
function begin(i, look) {
  if (attract && busy) {
    asked = i || 1;
    askedTo = look;
    snd.still = true;
    snd.start();
    qsel('#mu').setAttribute('aria-pressed', snd.quiet);
    snd.tape.music(tune(asked));
    document.querySelectorAll('#chs button').forEach((b, k) => b.classList.toggle('on', k + 1 === asked));
    return;
  }
  if (attract) {
    attract = false;
    snd.still = false;
    snd.start();
    qsel('#mu').setAttribute('aria-pressed', snd.quiet);
    ambience(chapter);
    snd.ui(1);
    hud.ttl.className = 'off';
    hud.hud.className = TOUCH ? 'touch' : '';
    input.fire = input.ads = input.hold = input.tog = input.mx = input.mz = input.sprint = 0;
    player.deaths = 0;
    player.assist = 1;
    // a chapter chosen by hand takes up the run that had reached it
    let kept = readStory();
    setStory(kept && i > 1 && kept.ch === i ? kept : { ch: i || 1, choice: i > 2 ? 'guard' : '', ships: i > 2 ? 3 : 0 });
    player.kills = story.kills;
    watch(!!look);
    return loadChapter(i || 1);
  }
}
/** hand the game over to itself, or take it back; from the title, start it that way */
function watch(on) {
  if (attract) return begin(1, 1);
  if (busy && on === watching) return;
  watching = on;
  peek = null;
  for (let k of ['mx', 'mz', 'lx', 'ly', 'fire', 'ads', 'hold', 'tog', 'sprint']) input[k] = 0;
  stickTouch = lookTouch = null;
  fireTouch = 0;
  if (on && document.exitPointerLock) document.exitPointerLock();
  else if (!on && !TOUCH) grab();
  if (hero) hero.watch(on);
  hud.hud.classList.toggle('watch', on);
  document.body.classList.toggle('watch', on);
  let b = qsel('#wa');
  if (b) b.setAttribute('aria-pressed', on);
  awake(on);
}
/** a phone nobody touches goes dark: ask it not to, and where the frame around the page may not ask, let a speck of
 *  moving picture play, which a phone does not go dark on either */
var lock = null,
  speck = null;
function awake(on) {
  if (!on) {
    if (lock) lock.release().catch(() => {});
    if (speck) speck.pause();
    lock = null;
    return;
  }
  let may = document.featurePolicy, ask = navigator.wakeLock && (!may || may.allowsFeature('screen-wake-lock')) ? navigator.wakeLock.request('screen') : Promise.reject();
  ask.then((l) => (watching ? (lock = l) : l.release()), () => watching && TOUCH && play());
  function play() {
    if (!speck) {
      let c = document.createElement('canvas'), x = c.getContext('2d'), n = 0;
      if (!c.captureStream) return;
      c.width = c.height = 16;
      x.fillRect(0, 0, 16, 16);
      speck = document.createElement('video');
      speck.muted = speck.playsInline = true;
      speck.setAttribute('aria-hidden', 'true');
      speck.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:.01;pointer-events:none';
      speck.srcObject = c.captureStream(2);
      document.body.append(speck);
      setInterval(() => speck.paused || ((x.fillStyle = ++n & 1 ? '#000' : '#010101'), x.fillRect(0, 0, 16, 16)), 500);
    }
    speck.play().catch(() => {});
  }
}
// what was asked for ends when the page is out of sight
document.addEventListener('visibilitychange', () => !document.hidden && watching && awake(true));
/** the finger or the mouse of someone looking on: a point at something is a word to him, anywhere else turns the picture */
var peek = null;
function point(x, y) {
  if (!hero || busy || cine.on) return;
  if (hero.tell(x, y)) {
    snd.ui(1);
    let p = qsel('#ping');
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    p.className = '';
    void p.offsetWidth;
    p.className = 'on';
  } else hero.turn();
}
for (let [id, f] of [['#wa', () => watch(!watching)], ['#see', () => begin(1, 1)]]) {
  let b = qsel(id);
  if (!b) continue;
  // the click, not the press: a key can do it too, and the sound is let through
  b.addEventListener('click', (e) => (e.stopPropagation(), snd.start(), b.blur(), f()));
}
var canvas = gfx.r.domElement;
/** the mouse looks; where it cannot be held, the edges of the window turn him */
function grab() {
  if (locked) return;
  try {
    let t = canvas.requestPointerLock();
    if (t && t.catch) t.catch(() => (noLock = 1));
  } catch {
    noLock = 1;
  }
}
canvas.addEventListener('mousedown', (i) => {
  if (watching) return point(i.clientX, i.clientY);
  if (attract) {
    begin();
  }
  grab();
  snd.start();
  if (i.button === 0) {
    input.fire = 1;
  }
  if (i.button === 2) {
    input.hold = 1;
    input.tog = 0;
    tipDone('#ba');
  }
});
addEventListener('mouseup', (i) => {
  if (i.button === 0) {
    input.fire = 0;
  }
  if (i.button === 2) {
    input.hold = 0;
  }
});
addEventListener('contextmenu', (i) => i.preventDefault());
var touchStart = (i) => {
    i.preventDefault();
    snd.start();
    if (attract) {
      begin();
      return;
    }
    if (watching) {
      let t = i.changedTouches[0];
      peek = peek || { id: t.identifier, x: t.clientX, y: t.clientY, at: i.timeStamp };
      return;
    }
    takeTouch(i);
  },
  takeTouch = (i) => {
    for (let t of i.changedTouches)
      if (t.clientX < innerWidth * 0.45 && !stickTouch) {
        stickTouch = {
          id: t.identifier,
          x: t.clientX,
          y: t.clientY,
        };
        let e = qsel('#st');
        e.style.cssText = `opacity:1;left:${t.clientX}px;top:${t.clientY}px`;
      } else if (!lookTouch) {
        lookTouch = {
          id: t.identifier,
          x: t.clientX,
          y: t.clientY,
        };
      }
  },
  touchMove = (i) => {
    i.preventDefault();
    if (watching) {
      // a drag takes his hands
      let t = [...i.changedTouches].find((q) => peek && q.identifier === peek.id);
      if (!t || hypot(t.clientX - peek.x, t.clientY - peek.y) < 16 || cine.on) return;
      watch(false);
      takeTouch(i);
    }
    for (let t of i.changedTouches) {
      if (stickTouch && t.identifier === stickTouch.id) {
        let e = (t.clientX - stickTouch.x) / 52,
          n = (t.clientY - stickTouch.y) / 52,
          s = hypot(e, n);
        if (s > 1) {
          e /= s;
          n /= s;
        }
        input.mx = e;
        input.mz = n;
        input.sprint = n < -0.93;
        qsel('#st i').style.transform = `translate(${e * 34}px,${n * 34}px)`;
      }
      if (lookTouch && t.identifier === lookTouch.id) {
        let e = 0.0062 * aimScale() * (player.stick ? 0.55 : 1);
        input.lx += (t.clientX - lookTouch.x) * e;
        input.ly += (t.clientY - lookTouch.y) * e;
        lookTouch.x = t.clientX;
        lookTouch.y = t.clientY;
      }
    }
  },
  touchEnd = (i) => {
    for (let t of i.changedTouches) {
      if (watching && peek && t.identifier === peek.id) {
        if (i.type === 'touchend' && i.timeStamp - peek.at < 450) point(t.clientX, t.clientY);
        peek = null;
        continue;
      }
      if (stickTouch && t.identifier === stickTouch.id) {
        stickTouch = null;
        input.mx = input.mz = input.sprint = 0;
        qsel('#st').style.opacity = 0;
        qsel('#st i').style.transform = '';
      }
      if (lookTouch && t.identifier === lookTouch.id) {
        lookTouch = null;
        fireTouch = 0;
        input.fire = 0;
      }
    }
  };
canvas.addEventListener('touchstart', touchStart, {
  passive: false,
});
canvas.addEventListener('touchmove', touchMove, {
  passive: false,
});
canvas.addEventListener('touchend', touchEnd);
canvas.addEventListener('touchcancel', touchEnd);
var bindButton = (i, t, e) => {
  let n = qsel(i);
  n.addEventListener('pointerdown', (s) => {
    s.preventDefault();
    s.stopPropagation();
    t(s);
  });
  if (e) {
    n.addEventListener('pointerup', e);
    n.addEventListener('pointercancel', e);
  }
};
bindButton('#bg', () => (input.gren = 1));
bindButton('#bo', () => (input.stim = 1));
bindButton('#bs', () => (input.strike = 1));
if (hero) bindButton('#bl', () => (input.flash = 1));
bindButton('#pw', () => setZoom(player.zoom ^ 1));
bindButton('#bd', () => (input.dash = 1));
bindButton('#ba', toggleScope);
var fireBtn = qsel('#bf');
fireBtn.addEventListener(
  'touchstart',
  (i) => {
    i.preventDefault();
    fireTouch = 1;
    let t = i.changedTouches[0];
    lookTouch = {
      id: t.identifier,
      x: t.clientX,
      y: t.clientY,
    };
  },
  {
    passive: false,
  },
);
fireBtn.addEventListener('touchmove', touchMove, {
  passive: false,
});
fireBtn.addEventListener('touchend', touchEnd);
fireBtn.addEventListener('touchcancel', touchEnd);
// Nothing sounds before the first tap, so the title shows it off; tapped there, it is the title's music alone.
function setQuiet(on) {
  if (!on && attract && !snd.on) {
    snd.still = true;
    snd.start();
    snd.tape.music(tune(1));
  }
  snd.mute(on);
  qsel('#mu').setAttribute('aria-pressed', on);
  try {
    localStorage.htsQuiet = on ? 1 : '';
  } catch {}
}
try {
  snd.quiet = !!localStorage.htsQuiet;
} catch {}
qsel('#mu').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  setQuiet(snd.on && !snd.quiet);
});
document.querySelectorAll('#chs button').forEach((i, t) => {
  i.lastChild.textContent = text('c' + (t + 1));
  i.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    begin(t + 1);
  });
});
function touchAssist(i) {
  if (hero) return hero.assist(i, TOUCH && !attract && fireTouch, lookTouch || stickTouch);
  if (!(!TOUCH || attract) && !keys.any) {
    cam.getWorldDirection(tmpC);
    let t = raycast(cam.position, tmpC, 70);
    player.stick = !!(t.e || t.n || t.b);
    input.fire = fireTouch || player.stick ? 1 : 0;
    let e = null,
      n = 0.1 / (1 + (player.zx - 1) * player.ads);
    for (let s of foes)
      if (!s.dead) {
        tmpA.set(s.x, s.y + 0.9, s.z).sub(cam.position);
        if (tmpA.length() > 45) continue;
        let o = tmpA.normalize().angleTo(tmpC);
        if (o < n) {
          n = o;
          e = s;
        }
      }
    if (e && !player.stick && (lookTouch || stickTouch)) {
      let s = e.x - cam.position.x,
        r = e.z - cam.position.z;
      player.yaw += wrapAngle(atan2(-s, -r) - player.yaw) * min(1, i * 2.6);
      player.pitch += (atan2(e.y + 0.9 - cam.position.y, hypot(s, r)) - player.pitch) * min(1, i * 2);
    }
  }
}
var crowds = {},
  gun,
  gunHand,
  jabHand,
  injector,
  flash,
  gunFlash,
  gunHeat = { value: 0 },
  weak,
  gunSun,
  gunHemi,
  simming = false,
  lastYaw = 0,
  lastPitch = 0,
  drawFoe = (i) => {
    if (i.st === 'bur') return;
    let t = crowds[i.type];
    i.row = t.row(i.clip, i.t);
    return t.add(i.x, i.y, i.z, i.yaw, (i.dead ? 0 : -i.tx) + i.rx, i.rl, i.s, i.row, i.rB, i.bl, i.fl, i.mask, i.hb, i.ha, i.sd);
  };
/** a shot is watched, not played */
function still() {
  for (let k of ['mx', 'mz', 'lx', 'ly', 'fire', 'ads', 'gren', 'stim', 'dash', 'jump', 'strike', 'flash', 'sprint', 'rel']) input[k] = 0;
}
function step(i) {
  if (!busy) {
    stepCine(i);
    if (!attract) radio.update(i);
  }
  if (
    busy ||
    (slowmo > 0 && ((slowmo -= i), (i *= 0.12)),
    (now += i),
    window.__byhand ? 0 : attract || simming || watching ? autopilot(i) : ((input.ads = input.hold || input.tog), steerEdge(i), touchAssist(i)),
    cine.on && still(),
    updatePlayer(i),
    updateCamera(i),
    shotFx && showShot(),
    updateFoes(i),
    updateSquad(i),
    hero && hero.step(i),
    updateGear(i),
    stepLate(i),
    updateQueen(i),
    updateHazards(i),
    updateBeat(i),
    busy)
  )
    return;
  for (let t of [ship, ...shuttles])
    if (t && t.fans) {
      t.rpm = (t.rpm ?? 6) + (((t === ship && (aboard || t.lift)) || t.fly ? 34 : 5) - (t.rpm ?? 6)) * min(1, i * 0.7);
      for (let f of t.fans) f.rotation.y += i * t.rpm * f.turn;
    }
  if (world.eggs) updateValley(i);
  world.update(i, player.p);
  fx.update(i, cam.position);
  if (!cine.on && fillT <= 0) U.uFill.value.w = 0;
  stepQueen(i);
  if (fillT > 0 && (fillT -= i) <= 0) {
    U.uFill.value.w = 0;
  }
  let t = gfx.u;
  t.shock.value = max(0, t.shock.value - i * 1.3);
  if (!player.dead) {
    t.fade.value += (fadeTo - t.fade.value) * min(1, i * 3.4);
  }
}
function draw() {
  if (!world || !world.sun) return;
  U.uTime.value = now;
  let i = gfx.u;
  i.time.value = now % 50;
  i.dmg.value = player.dmgV;
  i.stim.value = player.stim > 0 ? min(1, player.stim * 1.4) : 0;
  i.pulse.value = player.pulse || 0;
  i.tired.value = min(1, player.tired / 1.3) * 0.85;
  i.visor.value = cine.on || player.tp || (hero && (hero.out || hero.shoot)) ? 0 : 1 - player.ads;
  i.mist.value = player.mist;
  markWeak();
  i.hurtDir.value = -(player.hurtDir || 0);
  i.hurtAmt.value = player.hurtA;
  i.mv.value.set(
    (clamp(wrapAngle(player.yaw - lastYaw) * 0.42, -0.05, 0.05) + player.shake * 0.004) * (1 - player.ads * 0.7),
    clamp(-(player.pitch - lastPitch) * 0.42, -0.05, 0.05) * (1 - player.ads * 0.7),
  );
  if (hero && (hero.out || hero.shoot)) i.mv.value.set(0, 0);
  lastYaw = player.yaw;
  lastPitch = player.pitch;
  frustum.setFromProjectionMatrix(tmpM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  let t = quality.shR,
    e = world.indoor ? 0 : t * 0.62,
    n = world.indoor ? 0 : player.p.x - sin(player.yaw) * e,
    s = world.indoor ? -6 : player.p.z - cos(player.yaw) * e,
    r = ((2 * t) / quality.shadow) * 4,
    o = world.sun;
  if (o) {
    if (!o.dir) {
      o.dir = vec3(...(world.sunDir || (chapter === 2 ? [0.35, 0.75, 0.45] : [-0.82, 0.58, 0.12]))).normalize();
    }
    o.target.position.set(Math.round(n / r) * r, world.ground(n, s), Math.round(s / r) * r);
    o.position.copy(o.target.position).addScaledVector(o.dir, 90);
    o.target.updateMatrixWorld();
  }
  for (let a in crowds) {
    crowds[a].zoom = max(1, power(72, cam.fov));
    crowds[a].begin(cam.position, frustum, o.target.position, t * 1.2);
  }
  for (let a of foes) drawFoe(a);
  if (hero) hero.draw();
  else if (chapter === 1 && player.p.z > -430) {
    // something the size of a hill walks the cliff top, under the sun, always a stretch further on
    let near = player.p.z > -200,
      w = now * 0.021 + 0.9,
      z = (near ? -262 : -560) + cos(w) * 80,
      x = world.cx(z) - (near ? 58 : 92),
      B = crowds.brute,
      y = 0;
    for (let i = -2; i < 3; i++) y += world.ground(x + i * 3, z + i * 9) / 5;
    B.add(x, y + 3, z, sin(w) > 0 ? 0 : PI, 0, 0, 11, B.row('run', (now * 0.11) % 1), 0, 0, 0, 0, -1, 0, 0.5);
  }
  for (let a of corpses)
    crowds[a.type].add(
      a.x,
      a.y - 0.02 - max(0, a.dt - 3.8) * 0.5,
      a.z,
      a.yaw,
      0,
      0,
      a.s,
      crowds[a.type].row(a.clip, a.clip === 'dieB' && a.type === 'flyer' ? 0.5 : 1),
      0,
      0,
      0,
      a.mask,
      -1,
      0,
      a.sd,
      130,
    );
  for (let a of squad) {
    a.row = kinds.soldier.row(a.clip, a.t);
    kinds.soldier.add(a.x, a.y, a.z, a.yaw, 0, 0, 1, a.row, a.rB, a.bl, a.fl, a.mask, -1, 0, a.sd);
  }
  if (player.tp) {
    kinds.soldier.add(
      player.p.x,
      player.p.y,
      player.p.z,
      player.yaw,
      0,
      0,
      1,
      kinds.soldier.row(
        hypot(player.v.x, player.v.z) > 6 ? 'run' : hypot(player.v.x, player.v.z) > 1 ? 'runfire' : input.fire ? 'fire' : 'aim',
        now * 1.5,
      ),
      0,
      0,
      0,
      0,
      -1,
      0,
      0.4,
    );
  }
  if (world.jun) {
    // what is left of him, held up in the wires, arms out
    let J = world.jun;
    kinds.soldier.add(J.x, J.y, J.z, 0, 0.1, 0, 1, kinds.soldier.row('float', 0.35), 0, 0, 0, maskOf(KIT.grunt), -1, 0, 0.7);
  }
  if (cine.on && !aboard && !ride && hypot(cam.position.x - player.p.x, cam.position.z - player.p.z) > 1.3)
    kinds.soldier.add(player.p.x, player.p.y, player.p.z, player.yaw, 0, 0, 1, kinds.soldier.row('aim', now * 0.4), 0, 0, 0, maskOf(hero ? KIT.medic : KIT.grunt), -1, 0, 0.4);
  drawQueen();
  for (let a in crowds) {
    crowds[a].end();
    if (crowds[a].S) {
      crowds[a].S.m.visible = false;
    }
  }
  scene.environmentIntensity = world.envK;
  gfx.render(scene, gunScene.visible ? gunScene : null, gunCam);
}
/** one picture, from wherever it is being looked at */
function shown(e) {
  if (hero) hero.photo(draw);
  let back = hero && !attract && hero.stand(e);
  draw();
  if (hero) hero.burn();
  if (e) drawHud(e);
  if (back) back();
}
var lastFrame = 0;
function frame(i) {
  requestAnimationFrame(frame);
  let t = min(100, i - lastFrame);
  lastFrame = i;
  if (document.hidden || held || simming) return;
  let e = min(0.045, t / 1e3);
  step(e);
  if (!busy) shown(e);
  snd.tick();
  if (!window.__noadapt) {
    gfx.adapt(t);
  }
}
addEventListener('resize', () => gfx.resize());
document.addEventListener('visibilitychange', () => {
  if (snd.on) {
    if (document.hidden) {
      snd.c.suspend();
    } else {
      snd.c.resume();
    }
  }
});
// a finger going down does not count as leave to sound, coming up does
for (let e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => snd.on && !held && !document.hidden && snd.c.state !== 'running' && snd.c.resume(), true);
addEventListener('tiffinhold', () => {
  held = true;
  if (snd.on) snd.c.suspend();
});
addEventListener('tiffinresume', () => {
  held = false;
  if (snd.on) snd.c.resume();
});
/** The title's first frame, taken beforehand: it is on the canvas while everything else is read. */
async function firstFrame() {
  const [f] = hero.stills.reduce((a, b) => (abs(Math.log(a[1] / gfx.asp)) <= abs(Math.log(b[1] / gfx.asp)) ? a : b)), t = await new TextureLoader().loadAsync('assets/' + f), put = () => busy && gfx.still(t);
  t.generateMipmaps = false;
  t.minFilter = LinearFilter;
  put();
  addEventListener('resize', put);
  return () => { removeEventListener('resize', put); t.dispose(); };
}
async function boot() {
  const shown = hero && hero.stills && firstFrame();
  qsel('#ttl h1').textContent = text('title');
  qsel('#ttl p').textContent = text('sub');
  if (qsel('#see')) qsel('#see span').textContent = text('see');
  qsel('#boss b').textContent = text('boss');
  document.documentElement.lang = isKO ? 'ko' : 'en';
  // A page off its stage is told to wait just after it opens, and its frames stop. Load nothing heavy before a frame that
  // comes after that, or a phone keeps this game in memory twice: once in the card behind and once in front.
  if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
  await new Promise((r) => setTimeout(r, 300));
  for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  lib.dark = new MeshStandardMaterial({
    color: 2106922,
    metalness: 0.6,
    roughness: 0.45,
  });
  lib.noise = await new TextureLoader().loadAsync('assets/noise.png');
  lib.noise.wrapS = lib.noise.wrapT = RepeatWrapping;
  lib.noise.generateMipmaps = true;
  let i = await loadTex('fx');
  fx = new Fx(i, lib.noise, quality, () => 0);
  scene.add(fx.group);
  weak = new WeakMarks();
  scene.add(weak.m);
  quills = new Quills();
  scene.add(quills.m);
  fx.onLand = (k, m) => {
    if (k === 'shell') {
      let p = panOf(m.x, m.z);
      snd.shell(p.k, p.p);
    }
  };
  let t = async (_, M, C, A, R) => {
      let T = await loadBin(_),
        S = await loadCNO(_),
        b = T.J;
      if (_ === 'soldier') whole(T);
      kinds[_] = crowds[_] = new Crowd(T, S, M(b), {
        nb: C,
        piv: A(b),
        max: R.max,
        dist: quality.lodBias ? [R.d0 ? R.d0 * 0.6 : 6, 22] : [R.d0 || 10, 30],
        ...R,
      });
      scene.add(crowds[_].group);
      return [T, S, b];
    },
    e = (_) => vec3(..._),
    n = vec3(0, 0.8, 0),
    s = (_) => [_.FL, _.FR, _.BL, _.BR].flatMap((M) => [e(M[0]), e(M[1])]),
    [r, o, a] = await t(
      'skitter',
      skitterClips,
      20,
      (_) => [
        vec3(0, 0.86, 0.1),
        e(_.abd),
        e(_.head),
        ...s(_),
        e(_.SL[0]),
        e(_.SL[1]),
        e(_.SL[2]),
        e(_.SR[0]),
        e(_.SR[1]),
        e(_.SR[2]),
        e(_.WL),
        e(_.WR),
        e(_.tail),
      ],
      {
        max: 460,
        r: 1.9,
      },
    ),
    l = ormMat(o);
  for (let [_, M, C] of [
    ['scythe', [11, 12, 13], a.SL[1]],
    ['leg', [3, 4], a.FL[1]],
    ['head', [2], a.head],
    ['abd', [1, 19], a.abd],
  ])
    fx.kind(_, boneGeo(r, 1, M, C), l, _ === 'abd' ? 16 : 30, 0.16);
  {
    let _ = new IcosahedronGeometry(0.13, 1),
      M = _.attributes.position;
    for (let C = 0; C < M.count; C++) {
      let A = 1 + 0.45 * sin(M.getX(C) * 41 + M.getY(C) * 57) * cos(M.getZ(C) * 49);
      M.setXYZ(C, M.getX(C) * A * 1.3, M.getY(C) * A * 0.8, M.getZ(C) * A);
    }
    _.computeVertexNormals();
    fx.kind(
      'meat',
      _,
      stdMat({ color: 0x5c1e18, roughness: 0.38, flatShading: true }),
      60,
      0.1,
    );
    fx.kind(
      'rock',
      _.clone(),
      stdMat({ color: 0x7a6f64, roughness: 0.92, flatShading: true }),
      40,
      0.1,
    );
  }
  await t('spitter', spitterClips, 14, (_) => [n, e(_.torso), e(_.head), ...s(_), e(_.AL[0]), e(_.AR[0]), e(_.sac)], {
    max: 70,
    r: 2.2,
    glow: 2.2,
  });
  await t('flyer', flyerClips, 9, (_) => [n, e(_.abd), e(_.head), e(_.W3), e(_.W4), e(_.W5), e(_.W6), e(_.C7), e(_.C8)], {
    max: 60,
    r: 3,
    cy: 0,
    glow: 2.4,
  });
  await t('sac', sacClips, 15, () => Array.from({ length: 15 }, () => n), { max: 40, r: 1.6, cy: 0.6, glow: 1.5 });
  await t('lurk', lurkClips, 10, () => Array.from({ length: 10 }, () => n), { max: 8, r: 3.6, cy: 1.8, d0: 20, glow: 2.2 });
  await t('brute', bruteClips, 11, (_) => [vec3(0, 1.4, 0), e(_.head), ...s(_), e(_.tail)], {
    max: 14,
    r: 4.6,
    cy: 1.5,
    d0: 22,
    glow: 2,
  });
  let [c, h, f] = await t(
    'soldier',
    hero ? hero.poses : soldierClips,
    22,
    () => Array.from({ length: 22 }, () => n),
    {
      max: 24,
      r: 1.7,
      cy: 1.2,
      metal: 0.55,
      glow: 5,
      rim: 0.3,
      attach: null,
      near: 1,
      skin2: 1,
      key: 'n',
    },
  );
  {
    let { muzzle, cutter, foam, long } = gunPoints(f);
    // the same clips in the same order as the crowd was baked with: a row is looked up in both
    crowds.soldier.b.attach = bakeClips((hero ? hero.poses : soldierClips)(f), 22, { bone: 13, pts: { muzzle, cutter, foam, long } }).attach;
  }
  gun = new Group();
  jabHand = new Group();
  if (hero) {
    gunHand = new Group();
    gunScene.add(gun);
    await hero.boot(t);
  } else await loadGun();
  gunSun = new DirectionalLight(16777215, 3);
  gunSun.position.set(-0.6, 0.8, 0.5);
  gunHemi = new HemisphereLight(16777215, 4473924, 1);
  gunScene.add(gunSun, gunHemi);
  try {
    let _ = await loadBin('ship'),
      M = await loadCNO('ship');
    lib.shipM = ormMat(M, {
      metal: 0.4,
      glow: 5,
    });
    // the near gun's lamp is an arm's length from the eye
    lib.gunM = ormMat(M, { metal: 0.4, glow: 0.5 });
    let part = quality.lodBias ? 1 : 0,
      J = (lib.shipJ = _.J);
    // the hull, its four ducts and the far door gun are one piece; the ramp, the rotors and the near gun move
    lib.shipG = mergeGeometries([boneGeo(_, part, [0]), ...J.fans.map((f) => boneGeo(_, part, [4]).translate(...f)), boneGeo(_, part, [3]).rotateY(-PI / 2).translate(...J.gunR)]);
    lib.gunG = boneGeo(_, part, [3]).rotateY(PI / 2);
    lib.rampG = boneGeo(_, part, [1]);
    lib.fanG = boneGeo(_, part, [2]);
  } catch {}
  recallStory();
  await loadGear();
  queenReady = loadQueen();
  await loadChapter(1);
  // the scene takes over from its still without a dip to black
  if (shown) shown.then((off) => off()), (gfx.u.fade.value = 0);
  hud.ttl.classList.remove('wait');
  if (asked) begin(asked, askedTo);
  requestAnimationFrame(frame);
}
var queenReady;
/** the carbine, the hands on it, and the hand with the needle */
async function loadGun() {
  let u = await loadBin('gunfp'),
    d = await loadCNO('gunfp'),
    m = ormMat(d, { metal: 0.45, glow: 4, heat: gunHeat }),
    x = ormMat(d, { metal: 0.12, glow: 3 }),
    y = quality.lodBias ? 1 : 0;
  // the steel, the hand on the grip, the hand on the guard, the hand that holds the needle
  gun.add(new Mesh(boneGeo(u, y, [0]), m), new Mesh(boneGeo(u, y, [2]), x));
  gunHand = new Group();
  gunHand.add(new Mesh(boneGeo(u, y, [1]), x));
  gun.add(gunHand);
  gunScene.add(gun);
  flash = new MuzzleFlash(GUN.muzzle);
  gun.add(flash.g);
  gunFlash = new PointLight(0xffa55a, 0, 2.2, 1.6);
  gunFlash.position.set(GUN.muzzle[0], GUN.muzzle[1] + 0.03, GUN.muzzle[2] + 0.06);
  gun.add(gunFlash);
  injector = makeInjector();
  let g = new Group();
  g.rotation.set(1.02, 0, -0.62);
  g.add(new Mesh(boneGeo(u, y, [3]), x), injector.g);
  jabHand.add(g);
  jabHand.visible = false;
  gunScene.add(jabHand);
}
window.__g = {
  get crowds() {
    return crowds;
  },
  P: player,
  I: input,
  get s() {
    return {
      ch: chapter,
      beat: beat,
      bt: +beatT.toFixed(1),
      cnt: beatKills,
      n: foes.length,
      q: queue.length,
      hp: player.hp | 0,
      deaths: player.deaths,
      kills: player.kills,
      boss: boss && boss.on ? boss.hp | 0 : -1,
      z: player.p.z | 0,
      busy: busy,
      end: !beats.length,
    };
  },
  sim(i) {
    simming = true;
    for (let t = 0; t < i * 30 && !busy; t++) step(1 / 30);
    return this.s;
  },
  stop() {
    simming = false;
  },
  draw: draw,
  shown,
  watch,
  point,
  hero,
  get foes() {
    return foes;
  },
  get camera() {
    return cam;
  },
  get W() {
    return hero && hero.W;
  },
  step: step,
  load: loadChapter,
  take0: begin,
  gfx: gfx,
  hud: drawHud,
  auto,
  story,
  cine,
  cut,
  radio,
  hall,
  setStory,
  snd,
  choose,
  showEnd,
  get gear() {
    return { forts, props, ride, walker: getWalker() };
  },
  get squad() {
    return squad;
  },
  get ship() {
    return ship;
  },
  get boss() {
    return boss;
  },
  get world() {
    return world;
  },
  get nests() {
    return nests;
  },
  keys,
  enter: (i) => {
    if (hero) {
      beat = i;
      before = snapshot();
      return respawn();
    }
    clearAll();
    if (i) aboard = 0;
    enterBeat(i);
  },
  set time(i) {
    now = i;
  },
  get E() {
    return foes;
  },
  spawn,
  nogun() {
    gunScene.visible = false;
  },
  get gun() {
    return gun;
  },
};
boot().catch((i) => {
  console.error(i);
});
export { BARREL, KIT, TOUCH, attract, beat, beatKills, beatT, cam, chapter, clearQueue, corpses, crowds, dropHorde, explodeAt, floorY, foes, foesNear, fx, getUp, gfx, goSlow, growNest, gun, gunCam, gunHand, gunPoint, gunScene, holdThe, hurtFoe, hurtMate, hurtNest, hurtPlayer, input, kinds, launchShuttle, lib, loadChapter, lose, makeSquad, maskOf, nests, now, objective, panOf, player, qsel, tipDone, quality, queue, quietNow, radio, raycast, resetBeatT, reviveSquad, scene, setAboard, setClip, setGoal, setGoals, ship, showEnd, shuttles, simming, snd, spawn, squad, tip, wave, world };
