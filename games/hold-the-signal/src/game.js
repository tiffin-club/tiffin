import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DataUtils,
  DirectionalLight,
  Euler,
  Frustum,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  RepeatWrapping,
  RingGeometry,
  Scene,
  SphereGeometry,
  TextureLoader,
  Vector3,
} from 'three';
import { smoothstep, pivot, skitterClips, spitterClips, flyerClips, bruteClips, soldierClips, gunPoints, bakeClips, Rig } from './anim.js';
import { QUALITY, Gfx, U } from './render.js';
import { Sound } from './audio.js';
import { MuzzleFlash, makeInjector } from './viewmodel.js';
import { POWERS, WeakMarks, power, zoomFov } from './optics.js';
import { setAniso, loadTex, loadBin, Crowd, plainGeo } from './crowd.js';
import { text, isKO } from './text.js';
import { worldCity, worldHall, loadCNO, ormMat, boneGeo } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldCanyon } from './canyon.js';
import { sacClips, lurkClips, Quills } from './vesk.js';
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
  pods = [],
  hazards = [],
  queue = [],
  chapter = 1,
  beat = 0,
  beatT = 0,
  beats = [],
  boss = null,
  shuttles = [],
  beacon = null,
  ship = null,
  tokens = 0,
  shuttleN = 0,
  boltT = 6,
  subT = 0,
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
    md: qsel('#mk b'),
    gr: qsel('#bg circle'),
    od: qsel('#bo circle'),
    lens: qsel('#lens'),
    rg: qsel('#rg'),
    pw: qsel('#pw'),
    br: qsel('#br i'),
    tip: qsel('#tip'),
    doc: qsel('#doc'),
    hud: qsel('#hud'),
    ttl: qsel('#ttl'),
    card: qsel('#card'),
  },
  say = (i, t, e = 4.2) => {
    hud.sub.innerHTML = `<i>${text(i)}</i>${text(t)}`;
    hud.sub.className = 'on';
    subT = e;
    if (!attract) {
      snd.beep();
    }
  },
  objective = (i, t = '') => {
    hud.obj.textContent = text(i);
    hud.cnt.textContent = t;
  },
  goal = null,
  tmpA = vec3(),
  tmpB = vec3(),
  tmpC = vec3(),
  frustum = new Frustum(),
  tmpM = new Matrix4();
function drawHud(i) {
  hud.hp.style.transform = `scaleX(${clamp(player.hp / 200)})`;
  hud.sh.style.transform = `scaleX(${clamp(player.sh / player.shMax)})`;
  hud.hp.parentNode.className = player.foam > 0 ? 'foam' : '';
  hud.am.textContent = player.rel > 0 ? '' : player.ammo;
  hud.mg.style.transform = `scaleX(${player.rel > 0 ? 1 - player.rel / player.relT : player.ammo / player.mag})`;
  hud.gr.style.strokeDashoffset = 100 - 100 * clamp(player.gr);
  hud.od.style.strokeDashoffset = 100 - 100 * clamp(player.stim > 0 ? player.stim / STIM.time : player.tired > 0 ? 1 - player.tired / STIM.crash : 1);
  qsel('#bg').classList.toggle('rdy', player.gr >= 1);
  qsel('#bo').className = 'ab' + (player.stim > 0 ? ' hot' : canStim() ? ' rdy' : ' low');
  drawLens(i);
  drawTip(i);
  drawMedic();
  let t = 7 + player.spread * 90 + player.kick * 12;
  hud.x.style.setProperty('--s', t + 'px');
  hud.x.style.opacity = player.ads > 0.7 || player.sprint > 0.6 ? 0 : 1;
  if (subT > 0 && (subT -= i) <= 0) {
    hud.sub.className = '';
  }
  if (boss) {
    hud.bb.style.transform = `scaleX(${clamp(boss.hp / boss.max)})`;
  }
  hud.boss.style.opacity = boss && boss.on ? 1 : 0;
  if (goal && !attract) {
    tmpA.copy(goal);
    let e = tmpA.distanceTo(player.p);
    tmpA.project(cam);
    let n = tmpA.x,
      s = tmpA.y;
    if (tmpA.z > 1) {
      n = -n;
      s = -1;
    }
    let r = max(abs(n) / 0.86, abs(s) / 0.72, 1);
    n /= r;
    s /= r;
    hud.mk.style.transform = `translate(${(n * 0.5 + 0.5) * innerWidth}px,${(-s * 0.5 + 0.5) * innerHeight}px)`;
    hud.md.textContent = e > 6 ? Math.round(e) : '';
    hud.mk.style.opacity = e > 4 ? 1 : 0;
  } else hud.mk.style.opacity = 0;
  for (let e of pods) {
    tmpA.set(e.x, e.y + 2.1, e.z).project(cam);
    e.el.style.opacity = tmpA.z < 1 ? 1 : 0;
    e.el.style.transform = `translate(${(tmpA.x * 0.5 + 0.5) * innerWidth}px,${(-tmpA.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-50%)`;
  }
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
    if (boss && boss.on) for (let h of boss.hit) if (h.m > 1.3) list.push([h.p.x, h.p.y, h.p.z, h.r]);
  }
  weak.set(list, k, gfx.h);
}
// first use of a key is shown by its icon and its key, once, when it is first worth using
var tips = {},
  tipNow = null,
  tipT = 0;
function tip(id) {
  if (tips[id] || attract) return;
  tips[id] = 1;
  tipNow = id;
  tipT = 7;
  let from = qsel(id).cloneNode(true);
  from.removeAttribute('id');
  from.className = 'ab rdy';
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
function drawMedic() {
  let e = squad.find((s) => s.role === 'medic');
  if (!e || attract || aboard || e.seat || scoped()) {
    hud.doc.style.opacity = 0;
    return;
  }
  tmpA.set(e.x, e.y + 2.35, e.z);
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
  let r = max(abs(n) / 0.88, abs(s) / 0.7, 1);
  hud.doc.style.transform = `translate(${((n / r) * 0.5 + 0.5) * innerWidth}px,${((-s / r) * 0.5 + 0.5) * innerHeight}px)`;
  hud.doc.style.opacity = r > 1 || far < 34 || e.hp <= 0 ? 1 : 0.5;
  hud.doc.className = e.hp <= 0 ? 'down' : e.hp < 90 ? 'hurt' : '';
  hud.doc.firstElementChild.firstElementChild.style.strokeDashoffset = 100 - 100 * clamp(e.hp <= 0 ? e.help || 0 : e.hp / 190);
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
  if (boss && boss.on && hypot(boss.x - i, boss.z - e) < n) {
    hurtBoss(s * 0.5, null);
  }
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
  for (let o of pods) {
    let a = raySphere(i, t, r.set(o.x, o.y + 1, o.z), 0.9);
    if (a > 0 && a < s.t) {
      s = {
        t: a,
        pod: o,
      };
    }
  }
  if (boss && boss.on)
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
    s = player.up.u1 ? 3 : 1,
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
      if (player.up.u3 && rand() < 0.3) {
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
      if (a.pod) {
        takePod(a.pod);
      } else {
        if (a.b) {
          hurtBoss(c * a.b.m, a.b);
          fx.blood(l.x, l.y, l.z, aimDir.x, 0.2, aimDir.z, 0.8, [0.1, 0.02, 0.16]);
          snd.hit(0.8);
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
  let g = fx.gib('shell', tmpD.x, tmpD.y, tmpD.z, sideDir.x * range(1.6, 2.6) - aimDir.x * range(0.2, 0.9) + player.v.x, range(1.5, 2.5), sideDir.z * range(1.6, 2.6) - aimDir.z * range(0.2, 0.9) + player.v.z, 1, null, 6);
  if (g) g.w = range(18, 34);
}
var startReload = () => {
  if (!(player.rel > 0 || player.ammo >= player.mag)) {
    player.rel = player.relT = (player.up.u4 ? 1.05 : 1.7) * (player.stim > 0 ? STIM.reload : 1);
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
  if (player.dead || (attract && player.hp < 60)) return;
  if (player.dash > 0) {
    i *= 0.15;
  }
  i *= player.assist;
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
function takePod(i) {
  player.up[i.k] = 1;
  if (i.k === 'u2') {
    player.mag = 60;
  }
  if (i.k === 'u6') {
    player.shMax = player.sh = 150;
  }
  player.ammo = player.mag;
  player.hp = 200;
  snd.ui(1);
  fx.p({
    x: i.x,
    y: i.y + 1,
    z: i.z,
    size: 1,
    grow: 9,
    life: 0.4,
    cell: 10,
    col: [1, 2.6, 3],
    add: 1,
    a: 1,
  });
  pods.forEach((t) => {
    t.el.remove();
    world.group.remove(t.m);
  });
  pods = [];
}
function offerPods(i, t, e, n) {
  [i, t].forEach((s, r) => {
    let o = new Group(),
      a = world.ground(e + (r ? 2.2 : -2.2), n),
      l = new Mesh(
        new OctahedronGeometry(0.42),
        new MeshBasicMaterial({
          color: new Color(0.5, 2.2, 2.8),
          fog: false,
        }),
      ),
      c = new Mesh(new CylinderGeometry(0.75, 0.95, 0.5, 6), lib.dark);
    l.position.y = 1.25;
    c.position.y = 0.25;
    o.add(l, c);
    o.position.set(e + (r ? 2.2 : -2.2), a, n);
    world.group.add(o);
    let h = document.createElement('b');
    h.className = 'pod';
    h.textContent = text(s);
    hud.hud.append(h);
    pods.push({
      k: s,
      x: o.position.x,
      y: a,
      z: n,
      m: o,
      el: h,
      g: l,
    });
  });
}
var grid = new Map(),
  gridKey = (i, t) => ((i + 512) >> 1) * 1024 + ((t + 1024) >> 1);
function updateFoes(i) {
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
    let o = player.p.x,
      a = player.p.z,
      l = player.p.y,
      c = hypot(o - e.x, a - e.z),
      h = null;
    for (let T of squad)
      if (T.hp > 0) {
        let S = hypot(T.x - e.x, T.z - e.z) * (T.role === 'medic' && e.type === 'flyer' ? 0.45 : 1);
        if (S < c * 0.62) {
          c = S;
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
            h.hp -= n.dmg * 0.8;
            if (h.hp <= 0) {
              downMate(h);
            } else {
              h.hit = 0.4;
            }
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
      x = n.sp * (e.crawl ? 0.22 : 1) * (e.type === 'skitter' ? 0.80 + e.sd * 0.52 : 0.9 + e.sd * 0.25) * (e.st === 'stag' ? 0.15 : 1) * (e.slow > 0 ? 0.6 : 1);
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
        if (c < 4 && !e.bump) {
          e.bump = 1;
          if (h) {
            h.hp -= 80;
            if (h.hp <= 0) {
              downMate(h);
            }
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
        t.hp -= 11;
        t.hit = 0.4;
        fx.blood(p.x, p.y, p.z, s.v.x * 0.03, 0.2, s.v.z * 0.03, 0.5, [0.2, 0.01, 0.01]);
        if (t.hp <= 0) downMate(t);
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
  if (e.pl) player.kills++;
  let near = hypot(player.p.x - e.x, player.p.z - e.z);
  explodeAt(e.x, e.y + 0.5, e.z, 6, 190, { k: 0.85, pl: e.pl });
  fx.acid(e.x, e.y + 0.6, e.z, 2);
  if (near < 5) hurtPlayer(KIND.sac.dmg * (1 - near / 7), e.x, e.z);
  for (let t of squad)
    if (t.hp > 0 && hypot(t.x - e.x, t.z - e.z) < 3.6) {
      t.hp -= 60;
      if (t.hp <= 0) downMate(t);
      else t.hit = 0.4;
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
          t.hp -= 70;
          if (t.hp <= 0) downMate(t);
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
          t.hp -= 55;
          if (t.hp <= 0) downMate(t);
          else t.hit = 0.4;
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
      ...(s === 2 ? { role: 'medic', tank: 1, ox: 2.4, oz: 2.8 } : s === 1 ? { role: 'heavy', ox: 3.4, oz: -3.4 } : s === 3 ? { role: 'spotter', ox: -4.6, oz: 3.6 } : {}),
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
      if (s !== e && !s.float && !s.thrown) {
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
        e.hp = 0;
        e.down = 0;
        downMate(e);
        snd.boom(0.25);
      }
      continue;
    }
    if (e.hp <= 0) {
      e.y = world.ground(e.x, e.z);
      e.dead = (e.dead || 0) + i;
      if (e.role === 'medic') {
        // only you can lift the one who lifts the rest
        let by = hypot(player.p.x - e.x, player.p.z - e.z) < 2.3 && !player.dead;
        e.help = clamp((e.help || 0) + (by ? i / 1.7 : -i * 0.5));
        if (e.help >= 1) {
          getUp(e);
          snd.ui(1);
        }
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
        if (!T.dead && !T.wait && T.st !== 'bur') {
          let S = hypot(T.x - e.x, T.z - e.z);
          if (S < r) {
            r = S;
            s = T;
          }
        }
      e.tg = s;
    }
    let o = e.tg && !e.tg.dead && e.tg.st !== 'bur' ? e.tg : null,
      a = !o && boss && boss.on,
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
            ? vec3(boss.x + range(-0.6, 0.6), boss.y + range(1, 2.6), boss.z)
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
            hurtBoss(1.6, null);
          } else {
            hurtNest(l, 5);
          }
        }
      }
    }
  }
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
  eyePos = (i) => i.set(player.p.x, player.p.y + 1.95 - player.dead * 0.9, player.p.z);
// The needle. A quarter of a life for nine seconds of being faster than they are.
var STIM = { time: 9, cost: 50, floor: 80, rate: 1.6, speed: 1.3, reload: 0.6, crash: 2.6, prick: 0.34, hand: 1.05 },
  canStim = () => player.hp > STIM.floor && player.stim <= 0 && player.tired <= 0 && !player.shot && !aboard && !player.dead;
function takeStim() {
  player.hp -= STIM.cost;
  player.stim = STIM.time;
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
      player.breathT = spent ? 0.62 : 0.44;
      snd.breath(player.air_, spent ? 1.5 : 1, spent ? 1 : 0);
    }
  }
}
/** the scope: power, breath and the drift of a gun held by someone alive */
function updateScope(i) {
  if (aboard || inShip(player.p)) input.tog = input.hold = input.ads = 0;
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
function updatePlayer(i) {
  if (player.dead) {
    player.dead = min(1, player.dead + i * 1.4);
    gfx.u.fade.value = smooth(0.5, 1, player.dead);
    if (player.dead >= 1) {
      respawn();
    }
    return;
  }
  player.yaw -= input.lx;
  player.pitch = clamp(player.pitch - input.ly, -1.35, 1.35);
  player.swx += (clamp(input.lx * 5, -0.06, 0.06) - player.swx) * min(1, i * 10);
  player.swy += (clamp(input.ly * 5, -0.05, 0.05) - player.swy) * min(1, i * 10);
  input.lx = input.ly = 0;
  let t = sin(player.yaw),
    e = cos(player.yaw),
    n = max(1, hypot(input.mx, input.mz)),
    s = input.mx / n,
    r = input.mz / n,
    o = s * e + r * t,
    a = -s * t + r * e,
    l = input.sprint && r < -0.4 && !input.fire && player.rel <= 0 && player.ads < 0.3 && !input.ads && player.tired <= 0;
  player.sprint += ((l ? 1 : 0) - player.sprint) * min(1, i * 9);
  let c = (5.6 + 3.4 * player.sprint) * (1 - player.ads * 0.4) * (player.stim > 0 ? STIM.speed : player.tired > 0 ? 0.72 : 1) * (aboard ? 0 : 1);
  player.v.x += (o * c - player.v.x) * min(1, i * 11);
  player.v.z += (a * c - player.v.z) * min(1, i * 11);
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
  for (let d of world.circles) {
    let m = player.p.x - d[0],
      x = player.p.z - d[1],
      g = hypot(m, x),
      p = d[2] + 0.55;
    if (g < p) {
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
  if ((u | 0) !== (player.bob | 0) && f > 2) {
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
  if (player.hurtT > 6 && player.hp < 100) {
    player.hp = min(100, player.hp + i * 8);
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
    startReload();
    input.rel = 0;
  }
  if (input.fire && player.cool <= 0 && player.rel <= 0 && !aboard && !(player.shot && player.shot < STIM.prick + 0.12) && player.ammo > 0) {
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
      explodeAt(m.p.x, max(x, m.p.y - 0.3), m.p.z, player.up.u5 ? 8.5 : 6.6, 190, {
        pl: 1,
      });
      grenades.splice(d, 1);
    }
  }
}
function updateCamera(i) {
  let t = player.shake * player.shake * 0.5 + (aboard ? 0.012 : 0) + (player.stim > 0 ? 0.0012 : 0),
    e = now;
  eyePos(cam.position);
  let n = player.bob * PI,
    s = hypot(player.v.x, player.v.z) / 9;
  if (!player.dead) {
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
  flash.update(i);
  gunFlash.intensity *= exp(-i * 38);
  gunHeat.value = player.heat;
  gunCam.aspect = cam.aspect;
  gunCam.fov = h ? 62 : 50;
  gunCam.updateProjectionMatrix();
  gunHand.position.set(-0.03 * l, -l * 0.2, l * 0.27);
  gunHand.visible = !player.shot;
  gunScene.visible = !player.tp && a < 0.93 && !player.dead;
  gfx.u.scope.value = player.tp ? 0 : smooth(0.8, 0.97, a);
  gfx.u.power.value = player.zx;
  gfx.u.eye.value.set(player.swx * 1.1 + gp.y * 0.05, -player.swy * 1.1 + gp.x * 0.16);
  U.uNear.value = gfx.u.scope.value * player.zx;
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
var nerah = {
    on: 0,
  },
  queenCrowd,
  queenRig;
function poseQueen(i) {
  let t = kinds.qJ,
    e = queenRig,
    n = now,
    s = (g, p, y) => new Quaternion().setFromEuler(new Euler(g, p, y, 'YXZ')),
    r = (g) => vec3(...g),
    o = r(t.hips),
    a = sin(n * 1.7),
    l = i.hover * (0.35 + sin(n * 1.3) * 0.08),
    c = i.kneel;
  e.G[0].copy(pivot(s(i.lean + c * 0.35, 0, i.roll), o, vec3(0, o.y + l - c * 0.75, 0)));
  e.fk(1, e.G[0], s(-0.05 + a * 0.02 + c * 0.3, i.tw * 0.5, 0), r(t.spine));
  e.fk(2, e.G[1], s(-0.06 - a * 0.02 - i.up * 0.22 + i.stab * 0.35 + c * 0.2, i.tw * 0.5, 0), r(t.chest));
  e.fk(3, e.G[2], s(0.08, 0, 0), r(t.neck));
  e.fk(4, e.G[3], s(-0.02 + i.up * 0.25 + c * -0.5, sin(n * 0.7) * 0.12, 0), r(t.head));
  for (let [g, p, y] of [
    [-1, 5, 'L'],
    [1, 8, 'R'],
  ]) {
    let _ = i.up,
      M = i.stab;
    e.fk(p, e.G[2], s(0.1 + M * 0.9 + (g > 0 ? i.cast * 1.4 : 0), g * _ * 0.2, g * (-0.35 + _ * 1.75 + a * 0.03)), r(t['ua' + y]));
    e.fk(p + 1, e.G[p], s(0.55 + M * 0.4 - _ * 0.1, 0, g * (0.1 + _ * 0.35)), r(t['fa' + y]));
    e.fk(p + 2, e.G[p + 1], s(0.1 + sin(n * 2.3 + g) * 0.1, 0, 0), r(t['ha' + y]));
    let C = g < 0 ? 11 : 14,
      A = i.walk,
      R = n * 5 + (g > 0 ? PI : 0);
    e.fk(C, e.G[0], s(sin(R) * 0.5 * A + 0.12 * (1 - A) + c * 1.2 * (g > 0 ? 1 : 0.2), 0, g * 0.06), r(t['th' + y]));
    e.fk(C + 1, e.G[C], s(-max(0, cos(R)) * 0.8 * A - 0.3 * (1 - A) - c * 1.5, 0, 0), r(t['sh' + y]));
    e.fk(C + 2, e.G[C + 1], s(-0.35 * (1 - A) * i.hover + 0.1, 0, 0), r(t['fo' + y]));
  }
  for (let g = 0; g < 3; g++)
    for (let p = 0; p < 2; p++) {
      let y = p ? 1 : -1,
        _ = 17 + (g * 2 + p) * 3,
        M = t['w' + g + (p ? 'R' : 'L')],
        C = sin(n * 1.9 - g * 0.7) * 0.07,
        A = i.open,
        R = i.stab * (g < 2 ? 1 : 0.4),
        T = i.wh[g * 2 + p] <= 0 ? 0.6 : 0;
      e.fk(_, e.G[2], s(C - R * 0.9 + A * 0.1 + T, y * (0.45 - A * 0.55 + C), y * (A * 0.22 - 0.12 + C + R * 0.3)), r(M[0]));
      e.fk(_ + 1, e.G[_], s(-C - R * 1 + i.coil * 0.5 + T, y * (0.3 - A * 0.35), y * (A * 0.12 - C)), r(M[1]));
      e.fk(_ + 2, e.G[_ + 1], s(C - R * 0.7 + i.coil * 0.7, y * (0.2 - A * 0.25), 0), r(M[2]));
    }
  let h = queenCrowd.b.tex.image,
    f = h.data,
    u = h.width,
    d = DataUtils.toHalfFloat;
  for (let g = 0; g < h.height; g++)
    for (let p = 0; p < 35; p++) {
      let y = e.G[p].elements,
        _ = (g * u + p * 3) * 4;
      for (let M = 0; M < 3; M++) {
        f[_ + M * 4] = d(y[M]);
        f[_ + M * 4 + 1] = d(y[4 + M]);
        f[_ + M * 4 + 2] = d(y[8 + M]);
        f[_ + M * 4 + 3] = d(y[12 + M]);
      }
    }
  queenCrowd.b.tex.needsUpdate = true;
  let m = new Matrix4().makeRotationY(i.yaw).setPosition(i.x, i.y, i.z);
  i.hit = [];
  let x = (g, p, y, _, M) =>
    i.hit.push({
      p: r(p).applyMatrix4(e.G[g]).applyMatrix4(m),
      r: y,
      m: _,
      wi: M,
    });
  x(4, t.head, 0.3, 2);
  x(2, t.chest, 0.42, 1);
  x(1, t.spine, 0.36, 1);
  x(0, t.hips, 0.4, 0.9);
  for (let g = 0; g < 3; g++)
    for (let p = 0; p < 2; p++)
      if (i.wh[g * 2 + p] > 0) {
        let y = 17 + (g * 2 + p) * 3,
          _ = t['w' + g + (p ? 'R' : 'L')];
        x(y + 1, _[1], 0.34, 1.4, g * 2 + p);
        x(y + 2, _[2], 0.34, 1.4, g * 2 + p);
      }
}
function summonBoss() {
  boss = Object.assign(nerah, {
    on: 1,
    x: 0,
    y: 0,
    z: -36,
    yaw: PI,
    hp: 9e3,
    max: 9e3,
    wh: [420, 420, 420, 420, 420, 420],
    st: 'enter',
    t: 0,
    hover: 0,
    up: 0,
    stab: 0,
    coil: 0,
    cast: 0,
    open: 0,
    tw: 0,
    lean: 0,
    roll: 0,
    kneel: 0,
    walk: 1,
    fl: 0,
    vis: 1,
    ph: 1,
    n: 0,
    mask: 0,
    hit: [],
    end: 0,
  });
}
function hurtBoss(i, t) {
  if (!boss || !boss.on || boss.st === 'enter' || boss.st === 'tele' || boss.end) return;
  if (boss.st === 'stag') {
    i *= 1.8;
  }
  boss.hp -= i;
  boss.fl = 1;
  if (t && t.wi !== void 0 && ((boss.wh[t.wi] -= i), boss.wh[t.wi] <= 0)) {
    let n = 17 + t.wi * 3;
    boss.mask |= (1 << (n + 1)) | (1 << (n + 2));
    fx.blood(t.p.x, t.p.y, t.p.z, range(-1, 1), 0.5, range(-1, 1), 4, [0.1, 0.02, 0.16]);
    for (let s = 0; s < 5; s++) fx.gib('scythe', t.p.x, t.p.y, t.p.z, range(-6, 6), range(3, 8), range(-6, 6), range(0.7, 1.3));
    boss.st = 'stag';
    boss.t = 0;
    snd.roar(1);
    slowmo = 0.09;
    player.shake = 0.5;
  }
  let e = boss.hp < boss.max * 0.33 ? 3 : boss.hp < boss.max * 0.66 ? 2 : 1;
  if (e > boss.ph) {
    boss.ph = e;
    boss.st = 'phase';
    boss.t = 0;
  }
  if (boss.hp <= boss.max * 0.02) {
    boss.hp = boss.max * 0.02;
    boss.end = 1;
    boss.st = 'kneel';
    boss.t = 0;
  }
}
var ease = (i, t, e, n, s = 6) => (i[t] += (e - i[t]) * min(1, n * s));
function addHazard(i, t, e, n, s = {}) {
  hazards.push({
    x: i,
    z: t,
    r: e,
    t: n,
    T: n,
    ...s,
  });
}
function updateBoss(i) {
  let t = boss;
  if (!t || !t.on) return;
  t.t += i;
  t.fl = max(0, t.fl - i * 8);
  let e = player.p.x - t.x,
    n = player.p.z - t.z,
    s = hypot(e, n),
    r = atan2(-e, -n),
    o = t.st,
    a = (y) => {
      t.st = y;
      t.t = 0;
      t.did = 0;
    };
  if (o !== 'kneel' && o !== 'stag') {
    t.yaw += wrapAngle(r - t.yaw) * min(1, i * (o === 'stab' && t.t > 0.55 ? 1 : 6));
  }
  let l = 0,
    c = 0,
    h = 0,
    f = 0.4,
    u = 1,
    d = 0,
    m = 0,
    x = 0,
    g = 0,
    p = (y, _) => {
      for (let M = 0; M < 14; M++)
        fx.p({
          x: t.x + range(-0.5, 0.5),
          y: t.y + range(0.4, 3),
          z: t.z + range(-0.5, 0.5),
          vx: range(-2, 2),
          vy: range(0, 3),
          vz: range(-2, 2),
          size: range(0.6, 1.2),
          grow: 2,
          life: range(0.3, 0.6),
          cell: (rand() * 4) | 0,
          col: [0.3, 0.05, 0.55],
          add: 0.5,
          a: 0.7,
        });
      t.x = clamp(y, -17, 17);
      t.z = clamp(_, -27, 15);
      for (let M = 0; M < 4; M++)
        fx.bolt(vec3(t.x + range(-1, 1), 5, t.z + range(-1, 1)), vec3(t.x + range(-1, 1), 0.1, t.z + range(-1, 1)), {
          w: 0.06,
        });
      snd.zap(0.8);
    };
  if (o === 'enter') {
    world.open = smooth(0.3, 1.6, t.t);
    if (t.t < 0.1) {
      snd.boom(0.9);
      player.shake = 0.5;
    }
    if (t.t < 2.5 && rand() < 0.5) {
      fx.p({
        x: range(-5, 5),
        y: range(0, 2),
        z: -29,
        vz: 5,
        vx: range(-1, 1),
        vy: range(0, 1),
        size: 2,
        grow: 2,
        life: 1.6,
        cell: (rand() * 4) | 0,
        col: [0.16, 0.1, 0.12],
        a: 0.5,
        drag: 1,
      });
    }
    u = 0;
    d = t.z < -19 ? 1 : 0;
    f = smooth(2.4, 3.8, t.t) * 1.1;
    if (t.t > 0.8 && t.z < -19) {
      t.z += i * 4.6;
    }
    if (t.t > 3.6 && !t.did) {
      t.did = 1;
      snd.roar(1);
      player.shake = 0.6;
      say('marta', 'm3c');
    }
    if (t.t > 5) {
      a('idle');
    }
  } else if (o === 'idle') {
    let y = now * 0.35,
      _ = 11,
      M = player.p.x + sin(y) * _,
      C = player.p.z + cos(y) * _;
    t.x += (clamp(M, -15, 15) - t.x) * i * 0.55;
    t.z += (clamp(C, -25, 12) - t.z) * i * 0.55;
    t.roll = sin(now) * 0.05;
    if (t.t > [0, 3.4, 2.7, 2][t.ph]) {
      let A =
        t.ph === 1
          ? ['storm', 'stab', 'shock', 'lift']
          : t.ph === 2
            ? ['stab', 'storm', 'call', 'shock', 'stab']
            : ['storm', 'stab', 'stab', 'shock', 'call', 'lift'];
      a(A[t.n++ % A.length]);
    }
  } else if (o === 'storm') {
    l = 1;
    f = 1;
    u = 2.4;
    if (t.t < 0.1 && t.n < 3) {
      say('marta', 'm3d');
    }
    let y = [0, 7, 10, 14][t.ph];
    if (!t.did) {
      t.did = 1;
      for (let _ = 0; _ < y; _++) {
        let M = _ < 3;
        addHazard(
          clamp(player.p.x + (M ? player.v.x * 0.35 * _ : range(-11, 11)), -18, 18),
          clamp(player.p.z + (M ? player.v.z * 0.35 * _ : range(-11, 11)), -28, 16),
          2.3,
          1 + _ * 0.13,
          {
            bolt: 1,
          },
        );
      }
      snd.t({
        f: 90,
        f2: 520,
        d: 1.1,
        g: 0.2,
        w: 'sawtooth',
      });
    }
    if (rand() < i * 9) {
      fx.bolt(vec3(t.x, t.y + 3.6, t.z), vec3(t.x + range(-6, 6), 12.5, t.z + range(-6, 6)), {
        w: 0.07,
      });
    }
    if (t.t > 1.3 + y * 0.13) {
      a('idle');
    }
  } else if (o === 'stab') {
    if (!t.did) {
      t.did = 1;
      let y = player.yaw + range(-0.7, 0.7);
      p(player.p.x - sin(y) * 4.6, player.p.z - cos(y) * 4.6);
    }
    h = smooth(0, 0.5, t.t) * (1 - smooth(0.62, 0.7, t.t));
    c = smooth(0.62, 0.72, t.t) * (1 - smooth(0.95, 1.5, t.t));
    f = 0.8;
    u = 0.4;
    g = c * 0.3;
    if (t.t > 0.1 && t.t < 0.62) {
      t.warn = 1;
    } else {
      t.warn = 0;
    }
    if (t.t > 0.7 && t.did === 1) {
      t.did = 2;
      snd.n({
        type: 'bandpass',
        f: 2600,
        f2: 500,
        d: 0.2,
        g: 0.6,
      });
      let y = (-sin(t.yaw) * e - cos(t.yaw) * n) / (s + 0.01);
      if (s < 6 && y > 0.45) {
        hurtPlayer(62, t.x, t.z);
        player.dv.set((e / s) * 9, 0, (n / s) * 9);
      }
      for (let _ = 0; _ < 5; _++) fx.sparks(t.x - sin(t.yaw) * range(2, 5), 0.1, t.z - cos(t.yaw) * range(2, 5), 0, 1.5, 0, 5);
      player.shake = max(player.shake, 0.3);
    }
    if (t.t > 1.7) {
      a('idle');
    }
  } else if (o === 'shock') {
    l = smooth(0, 0.7, t.t) * (1 - smooth(0.8, 0.95, t.t));
    u = t.t < 0.85 ? 1.6 : 0.1;
    f = 1;
    if (!t.did) {
      t.did = 1;
      addHazard(t.x, t.z, 3, 0.85, {
        warn: 1,
      });
    }
    if (t.t > 0.88 && t.did === 1) {
      t.did = 2;
      hazards.push({
        x: t.x,
        z: t.z,
        wave: 1,
        r: 1,
        t: 1.7,
        T: 1.7,
      });
      gfx.u.shock.value = 1;
      snd.boom(1);
      player.shake = 0.7;
      fx.explode(t.x, 0, t.z, 0.8, {
        smoke: [0.1, 0.08, 0.14],
      });
      for (let y of squad)
        if (y.hp > 0 && !y.float && hypot(y.x - t.x, y.z - t.z) < 9) {
          let _ = hypot(y.x - t.x, y.z - t.z) + 0.1;
          y.thrown = 1;
          y.vx = ((y.x - t.x) / _) * 12;
          y.vz = ((y.z - t.z) / _) * 12;
          y.vy = 6;
          y.clip = 'float';
        }
    }
    if (t.t > 1.9) {
      a('idle');
    }
  } else if (o === 'lift') {
    m = 1;
    l = 0.35;
    if (!t.did) {
      t.did = 1;
      t.held = squad
        .filter((y) => y.hp > 0)
        .sort(() => rand() - 0.5)
        .slice(0, 2);
      t.held.forEach((y) => (y.float = 3.4));
      snd.t({
        f: 220,
        f2: 90,
        d: 1.8,
        g: 0.2,
        w: 'triangle',
        fm: 7,
        fa: 30,
      });
    }
    if (rand() < i * 12)
      for (let y of t.held)
        fx.bolt(vec3(t.x, t.y + 2.6, t.z), vec3(y.x, y.y + 1.4, y.z), {
          w: 0.035,
          br: 0,
          col: [0.9, 0.3, 2.4],
        });
    if (t.t > 2 && t.did === 1) {
      t.did = 2;
      t.held.forEach((y) => {
        y.float = 0;
        y.thrown = 1;
        let _ = hypot(player.p.x - y.x, player.p.z - y.z) + 0.1;
        y.vx = ((player.p.x - y.x) / _) * 13;
        y.vz = ((player.p.z - y.z) / _) * 13;
        y.vy = 2;
      });
      snd.zap(0.7);
    }
    if (t.t > 2.6) {
      a('idle');
    }
  } else if (o === 'call') {
    l = 0.8;
    f = 1;
    if (!t.did) {
      t.did = 1;
      snd.roar(0.8);
      wave(t.ph === 3 ? 16 : 12, {
        over: 2.5,
        at: () => [range(-4, 4), -34 - range(0, 5)],
      });
    }
    if (t.t > 1.6) {
      a('idle');
    }
  } else {
    if (o === 'phase') {
      l = 1;
      f = 1.2;
      u = 2;
      if (!t.did) {
        t.did = 1;
        p(0, -8);
        snd.roar(1);
        gfx.u.shock.value = 1;
        player.shake = 0.8;
        slowmo = 0.12;
        U.uFlash.value = 1;
        world.red.color.setRGB(t.ph === 3 ? 5 : 3.2, t.ph === 3 ? 0.12 : 0.3, t.ph === 3 ? 0.1 : 0.14);
        squad.forEach((y) => {
          if (y.hp <= 0 && y.dead > 2) {
            Object.assign(y, {
              hp: 190,
              down: 0,
              dead: 0,
              x: range(-8, 8),
              z: 14,
              clip: 'run',
            });
          }
        });
      }
      if (t.t > 1.8) {
        a(t.ph === 3 ? 'storm' : 'call');
      }
    } else {
      if (o === 'stag') {
        x = 0.7;
        u = 0;
        f = -0.3;
        if (t.t > 3) {
          a('idle');
        }
      } else {
        if (o === 'kneel') {
          x = 1;
          u = 0;
          f = -0.6;
          t.y = 0;
        }
      }
    }
  }
  ease(t, 'up', l, i);
  ease(t, 'stab', c, i, 22);
  ease(t, 'coil', h, i, 12);
  ease(t, 'open', f, i, 5);
  ease(t, 'hover', u, i, 4);
  ease(t, 'walk', d, i);
  ease(t, 'cast', m, i);
  ease(t, 'kneel', x, i, 5);
  ease(t, 'lean', g, i, 10);
}
var ringGeo = new RingGeometry(0.86, 1, 48).rotateX(-PI / 2),
  discGeo = new CircleGeometry(1, 40).rotateX(-PI / 2),
  hazardMeshes = [];
function updateHazards(i) {
  for (let t = hazards.length - 1; t >= 0; t--) {
    let e = hazards[t];
    e.t -= i;
    if (e.wave) {
      e.r += i * 15;
      let n = hypot(player.p.x - e.x, player.p.z - e.z);
      if (!e.h && abs(n - e.r) < 1 && player.p.y < 0.7) {
        e.h = 1;
        hurtPlayer(38, e.x, e.z);
        player.dv.set(((player.p.x - e.x) / n) * 13, 0, ((player.p.z - e.z) / n) * 13);
      }
    }
    if (e.t <= 0) {
      if (e.bolt) {
        fx.bolt(vec3(e.x + range(-2, 2), 12.6, e.z + range(-2, 2)), vec3(e.x, 0, e.z), {
          w: 0.22,
          life: 0.28,
          br: 4,
          col: [1.8, 0.9, 4.6],
        });
        fx.p({
          x: e.x,
          y: 0.6,
          z: e.z,
          size: 7,
          life: 0.14,
          cell: 8,
          col: [2.4, 1.2, 5],
          add: 1,
        });
        fx.sparks(e.x, 0.1, e.z, 0, 2, 0, 8, [3, 1.6, 6]);
        fx.decal(e.x, e.z, 3, 14, [0.01, 0.01, 0.014]);
        snd.zap(0.7);
        U.uFlash.value = max(U.uFlash.value, 0.35);
        if (hypot(player.p.x - e.x, player.p.z - e.z) < e.r) {
          hurtPlayer(36, e.x, e.z);
        }
        for (let n of squad)
          if (n.hp > 0 && hypot(n.x - e.x, n.z - e.z) < e.r) {
            n.hp -= 50;
            if (n.hp <= 0) {
              downMate(n);
            }
          }
      }
      hazards.splice(t, 1);
    }
  }
  for (; hazardMeshes.length < 20; ) {
    let t = new MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        fog: false,
      }),
      e = new Group();
    e.add(new Mesh(ringGeo, t), new Mesh(discGeo, t.clone()));
    scene.add(e);
    hazardMeshes.push(e);
  }
  hazardMeshes.forEach((t, e) => {
    let n = hazards[e];
    t.visible = !!n;
    if (!n) return;
    let s = 1 - n.t / n.T;
    t.position.set(n.x, world.ground(n.x, n.z) + 0.06, n.z);
    t.children[0].scale.setScalar(n.r);
    t.children[1].scale.setScalar(n.wave ? 0.001 : n.r * s);
    t.children[0].material.color.setRGB(n.wave ? 2 : 1.6, n.wave ? 1 : 0.3, n.wave ? 4 : 1.8);
    t.children[1].material.color.setRGB(0.6, 0.12, 0.9);
    t.children[1].material.opacity = 0.35;
    t.children[0].material.opacity = n.wave ? n.t / n.T : 0.9;
  });
}
var alongPath =
    (i, t = 1) =>
    () => {
      let e = i + range(-14, 8);
      return [world.cx(e) + range(-1, 1) * world.half(e) * 0.85 * t, e];
    },
  foesLeft = () => {
    let i = 0;
    for (let t of foes)
      if (!t.dead) {
        i++;
      }
    return i + queue.length;
  },
  /** a line of them on a crest, black against the haze, that calls before it comes */
  ridgeLine = (z, n, wait) => {
    for (let i = 0; i < n; i++) {
      let e = z + range(-1.6, 1.6),
        o = spawn('skitter', world.cx(z) + (i - (n - 1) / 2) * range(3.4, 5.2), e, { clip: i % 3 === 1 ? 'howl' : 'idle', wait: wait + rand() * 0.8, yaw: PI + range(-0.3, 0.3) });
      if (o) o.t = -rand();
    }
    for (let i = 0; i < 3; i++) setTimeout(() => !busy && snd.howl(0.4, range(-0.6, 0.6)), 300 + i * 900);
  },
  /** a marksman on a shelf of the cliff: the nearest one that is flat enough to stand on */
  perched = (z, side) => {
    let c = world.cx(z),
      floor = world.ground(c + side * world.half(z) * 0.7, z),
      best = null;
    for (let d = world.half(z) - 4; d < world.half(z) + 22; d += 0.8)
      for (let k = -8; k <= 8; k += 4) {
        let x = c + side * d,
          y = world.ground(x, z + k),
          s = abs(world.ground(x + 1, z + k) - y) + abs(world.ground(x, z + k + 1) - y),
          v = s * 3 + abs(y - floor - 7.5) * 0.35;
        if (y > floor + 3 && (!best || v < best[2])) best = [x, z + k, v];
      }
    return best && spawn('spitter', best[0], best[1], { perch: 1 });
  },
  reviveSquad = (i) => {
    squad.forEach((t) => {
      if (t.hp <= 0) {
        Object.assign(t, {
          hp: 190,
          down: 0,
          dead: 0,
          float: 0,
          thrown: 0,
          x: player.p.x + range(-8, 8),
          z: player.p.z + 14,
          clip: 'run',
        });
      }
      t.hp = 190;
    });
  },
  clearBeat = (i, t) => ({
    up() {
      objective(t, max(0, Math.ceil(i * quality.crowd) - beatKills));
      return beatKills >= i * quality.crowd * 0.92 || !foesLeft();
    },
  }),
  CHAPTERS = {
    1: () => [
      {
        in() {
          aboard = 1;
          world.hold = 0;
          makeSquad(8, 0, 46, 1);
          player.p.set(0, 0, 47.5);
          player.yaw = 0;
          player.pitch = 0.02;
          objective('o1');
          say('marta', 'm1a', 5.5);
        },
        up(i) {
          let e = clamp(beatT / 6.2),
            n = world.ground(0, 46),
            s = 1 - (1 - e) ** 2.4;
          ship.position.set(0, n + 95 * (1 - s), 46 + 40 * (1 - e));
          ship.rotation.x = (1 - e) * -0.1 + sin(now * 3) * 0.012 * (1 - e);
          squad.forEach((r, o) => {
            r.z = ship.position.z + (o >> 1) * 1.75 - 3;
          });
          player.p.set(0, ship.position.y + 1.36, ship.position.z + 1.6);
          player.shake = max(player.shake, 0.28 + 0.3 * (1 - e));
          if (rand() < 0.5) {
            snd.n({
              f: 180,
              d: 0.3,
              g: 0.22 * (1.2 - e),
            });
          }
          if (e > 0.55)
            for (let r = 0; r < 2; r++) {
              let o = range(0, 6.3);
              fx.p({
                x: ship.position.x + cos(o) * 5,
                y: n + 0.3,
                z: ship.position.z + sin(o) * 6,
                vx: cos(o) * 15,
                vz: sin(o) * 15,
                vy: range(0, 2),
                size: 2,
                grow: 4,
                life: 1.1,
                cell: (rand() * 4) | 0,
                col: [0.30, 0.285, 0.26],
                a: 0.5,
                drag: 2,
                soft: 1,
              });
            }
          ship.ramp.rotation.x = (PI / 2) * 0.96 - smooth(0.8, 0.98, e) * 1.96;
          if (e >= 1 && !this.l) {
            this.l = 1;
            player.shake = 0.9;
            snd.boom(0.9);
            aboard = 0;
            say('marta', 'm1b');
            for (let r = 0; r < 14; r++) {
              let o = (r / 14) * 6.28;
              fx.dust(cos(o) * 6, n, 46 + sin(o) * 8, 4);
            }
          }
          return beatT > 6.2 + 0.4;
        },
      },
      {
        in() {
          this.l = 0;
          // a few of them stand up on the first crest and call; then the rest come over it
          ridgeLine(-60, 6, 3.4);
          wave(16, {
            over: 6,
            at: () => [world.cx(-66) + range(-24, 24), range(-78, -62)],
          });
          goal = vec3(0, 4, 18);
        },
        ...clearBeat(17, 'o1'),
      },
      {
        in() {
          objective('o2');
          goal = vec3(world.cx(-86), world.ground(world.cx(-86), -86) + 1.5, -86);
          wave(26, {
            over: 14,
            at: alongPath(-128, 0.7),
          });
          perched(-104, 1);
          this.k = 0;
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
          say('marta', 'm1c');
          ridgeLine(-134, 11, 6.2);
          perched(-128, 1);
          perched(-136, -1);
          snd.roar(0.7);
          this.s = 0;
          goal = null;
          tip('#ba');
        },
        up() {
          if (beatT > 12 && player.hp > STIM.floor) tip('#bo');
          // the storm of spores comes in over the ridge with them
          world.spores = this.s === 0 ? 0 : beatT < 34 ? 1 : 0.25;
          if (beatT > 6 && !this.s) {
            this.s = 1;
            say('marta', 'm1d', 3);
            wave(9, {
              over: 26,
              type: 'sac',
              at: () => [world.cx(-150) + range(-20, 20), range(-160, -146)],
            });
            wave(2, {
              over: 20,
              type: 'lurk',
              at: () => [player.p.x + range(-16, 16), player.p.z - 26],
            });
            wave(5, {
              over: 18,
              do: () => perched(player.p.z - range(20, 44), rand() < 0.5 ? 1 : -1),
            });
            snd.roar(1);
            wave(170, {
              over: 24,
              pow: 0.8,
              sp: 0.03,
              at: () => [world.cx(-150) + range(-32, 32), range(-172, -146)],
            });
            wave(14, {
              over: 16,
              type: 'flyer',
              at: alongPath(-160),
            });
          }
          objective('o3', max(0, Math.ceil(150 * quality.crowd) - beatKills));
          return this.s && (beatKills >= 150 * quality.crowd || (beatT > 15 && !foesLeft()));
        },
      },
      {
        in() {
          reviveSquad();
          world.spores = 0;
          objective('o0');
          this.t = 0;
          let i = player.p.z - 8;
          offerPods('u1', 'u2', world.cx(i), i);
        },
        up() {
          return !pods.length;
        },
      },
      {
        in() {
          say('marta', 'm1e');
          nests = [];
          world.nestAt.forEach(([off, i]) => {
            let e = world.cx(i) + off,
              n = world.ground(e, i),
              s = new Mesh(world.nestGeo, world.nestMat);
            s.position.set(e, n - 0.1, i);
            s.castShadow = true;
            world.group.add(s);
            nests.push({
              x: e,
              y: n,
              z: i,
              hp: 620,
              m: s,
              fl: 0,
            });
            for (let r = 0; r < 2; r++) spawn('spitter', e + range(-7, 7), i - 8 - range(0, 6));
          });
          this.c = 0;
        },
        up(i) {
          let t = nests.filter((e) => e.hp > 0);
          objective('o4', t.length);
          if (t[0]) {
            player.p.z = max(player.p.z, t[0].z - 9);
          }
          if ((this.c -= i) < 0 && foesLeft() < 34 * quality.crowd) {
            this.c = 2;
            let e = t[0];
            if (e && abs(e.z - player.p.z) < 62)
              for (let n = 0; n < 4; n++)
                spawn('skitter', e.x + range(-3, 3), e.z + range(-3, 3), {
                  emerge: 1,
                });
            if (e && abs(e.z - player.p.z) < 62 && rand() < 0.3) spawn('sac', e.x + range(-3, 3), e.z - 5);
            if (e && e.z < -240 && !e.lk && abs(e.z - player.p.z) < 40) e.lk = spawn('lurk', e.x + 4, e.z + 8);
          }
          if (t[0]) {
            goal = vec3(t[0].x, t[0].y + 2.5, t[0].z);
          }
          return !t.length;
        },
      },
      {
        in() {
          nests = [];
          say('marta', 'm1f', 5);
          objective('o5');
          goal = vec3(world.cx(-352), world.ground(world.cx(-352), -352) + 1.5, -352);
          this.s = this.b = 0;
        },
        up(i) {
          if (player.p.z < -334 && !this.s) {
            this.s = 1;
            beatT = 0;
            goal = null;
            reviveSquad();
            snd.roar(1);
            wave(150, {
              over: 15,
              pow: 0.75,
              sp: 0.05,
              at: () => [world.cx(-402) + range(-34, 34), range(-424, -396)],
            });
            wave(8, {
              over: 14,
              type: 'sac',
              at: () => [world.cx(-402) + range(-22, 22), range(-416, -396)],
            });
            perched(-380, 1);
            perched(-376, -1);
          }
          if (this.s && beatT > 9) {
            this.b += i;
            let t = this.b;
            if (t < 6 && (this.c = (this.c || 0) - i) < 0) {
              this.c = 0.3;
              let e = world.cx(-384) + sin(t * 1.9) * 27,
                n = -386 + cos(t * 1.3) * 9,
                s = world.ground(e, n);
              fx.beam(vec3(e, s + 160, n), vec3(e, s, n), [0.6, 2.6, 6], 3.4, 0.42);
              fx.beam(vec3(e, s + 160, n), vec3(e, s, n), [3, 5, 7], 1, 0.3);
              explodeAt(e, s, n, 9, 420, {
                k: 1.5,
              });
              U.uFlash.value = max(U.uFlash.value, 0.4);
            }
          }
          if (this.s) {
            objective('o5', max(0, Math.ceil(130 * quality.crowd) - beatKills));
          }
          return this.s && beatT > 14 && (beatKills >= 130 * quality.crowd || !foesLeft());
        },
      },
      {
        in() {
          queue = [];
          reviveSquad();
          say('marta', 'm1g', 5);
          objective('o6');
          let i = world.cx(-556),
            t = -556,
            e = world.ground(i, t);
          beacon = makeBeacon();
          beacon.position.set(i, e, t);
          goal = vec3(i, e + 1.6, t);
          offerPods('u3', 'u4', player.p.x, player.p.z - 9);
          this.c = 2;
          ship.position.set(world.cx(-468), world.ground(world.cx(-468), -468), -468);
          ship.rotation.y = 0;
          ship.ramp.rotation.x = -0.43;
        },
        up(i) {
          if ((this.c -= i) < 0 && foesLeft() < 26 * quality.crowd) {
            this.c = 3.4;
            let t = player.p.z - 34;
            for (let e = 0; e < 7; e++) {
              let n = world.cx(t) + range(-1, 1) * world.half(t) * 0.7;
              spawn(rand() < 0.2 ? 'flyer' : 'skitter', n, t + range(-6, 6), {
                emerge: 1,
              });
            }
          }
          if (rand() < i * 1.2) {
            snd.beep();
          }
          return hypot(player.p.x - beacon.position.x, player.p.z - beacon.position.z) < 3;
        },
      },
      {
        in() {
          pods.forEach((i) => {
            i.el.remove();
            world.group.remove(i.m);
          });
          pods = [];
          beacon.visible = false;
          snd.ui(1);
          say('marta', 'm1h', 3);
          objective('o7');
          this.s = 0;
          this.t = 46;
          goal = vec3(ship.position.x, ship.position.y + 2.5, ship.position.z);
          player.shake = 1;
          snd.roar(1);
          wave(230, {
            over: 13,
            pow: 0.7,
            sp: 0.03,
            at: () => {
              let i = range(-2.7, -0.45);
              return [world.cx(-640) + cos(i) * range(50, 70), -600 + sin(i) * 36];
            },
          });
          wave(20, {
            over: 10,
            type: 'flyer',
            at: alongPath(-620),
          });
          wave(12, {
            over: 16,
            type: 'sac',
            at: () => [world.cx(-600) + range(-26, 26), range(-612, -596)],
          });
          for (let i = 0; i < 3; i++)
            wave(1, {
              over: 1,
              type: 'brute',
              at: () => [world.cx(-625) + range(-30, 30), -628],
            });
        },
        up(i) {
          if (beatT > 3.4 && !this.s) {
            this.s = 1;
            say('marta', 'm1i', 5);
            wave(70, {
              over: 30,
              at: () => [player.p.x + range(-26, 26), player.p.z - range(26, 40)],
            });
          }
          this.t -= i;
          objective('o7', Math.ceil(max(0, this.t)));
          if (this.t < 0) {
            hurtPlayer(9 * i * 4, player.p.x, player.p.z - 5);
          }
          if (abs(player.p.x - ship.position.x) < 2 && player.p.z > ship.position.z - 5 && player.p.z < ship.position.z + 6) return 'next';
        },
      },
    ],
    2: () => [
      {
        in() {
          world.hold = 1.5;
          makeSquad(10, 0, 5);
          player.p.set(0, 0, 6);
          player.yaw = 0;
          player.pitch = 0;
          say('marta', 'm2a', 5);
          objective('o8', '0 / 3');
          shuttleN = 0;
          let i = () => [range(-15, 15), range(-108, -86)];
          wave(8, {
            over: 1,
            at: () => [range(-12, 12), -64],
          });
          wave(120, {
            over: 26,
            pow: 0.85,
            sp: 0.06,
            at: i,
          });
          this.s = 0;
        },
        up() {
          if (beatT > 6 && !this.s) {
            this.s = 1;
            say('marta', 'm2b');
          }
          let i = 104 * quality.crowd;
          return beatKills >= i || (beatT > 30 && !foesLeft());
        },
      },
      {
        in() {
          launchShuttle(0);
          reviveSquad();
          say('marta', 'm2c', 3);
          wave(52, {
            over: 15,
            sp: 0.05,
            at: () => [-34 - range(0, 12), range(-18, 2)],
          });
          this.r = 0;
          wave(30, {
            over: 14,
            at: () => [range(-14, 14), range(-100, -80)],
          });
          wave(16, {
            over: 14,
            type: 'flyer',
            at: () => [range(-30, 30), -60],
          });
        },
        up() {
          if (beatT > 9 && !this.r) {
            // the second side opens once the first is known
            this.r = 1;
            wave(52, {
              over: 17,
              sp: 0.05,
              at: () => [34 + range(0, 12), range(-18, 2)],
            });
          }
          return beatKills >= 124 * quality.crowd || (beatT > 26 && !foesLeft());
        },
      },
      {
        in() {
          reviveSquad();
          objective('o0');
          offerPods('u5', 'u6', 0, player.p.z - 6 < -7 ? player.p.z + 7 : -3);
        },
        up() {
          return !pods.length;
        },
      },
      {
        in() {
          launchShuttle(1);
          say('marta', 'm2d', 5);
          snd.roar(1);
          wave(3, {
            over: 14,
            type: 'brute',
            at: () => [range(-10, 10), -80],
          });
          wave(80, {
            over: 26,
            sp: 0.08,
            at: () => [range(-15, 15), range(-104, -80)],
          });
        },
        up() {
          return (beatKills >= 72 * quality.crowd && !foes.some((i) => !i.dead && i.type === 'brute')) || (beatT > 20 && !foesLeft());
        },
      },
      {
        in() {
          reviveSquad();
          player.hp = 200;
          say('marta', 'm2e', 4);
          this.t = this.left ? min(55, this.left + 6) : 55;
          this.c = 0;
          this.f = 0;
        },
        up(i) {
          this.left = this.t -= i;
          objective('o8', `${shuttleN} / 3  ${Math.ceil(max(0, this.t))}`);
          if ((this.c -= i) < 0 && this.t > 5 && foesLeft() < 190 * quality.crowd) {
            this.c = 0.32;
            let t = (rand() * 4) | 0,
              e = t === 0 ? [-34, range(-18, 4)] : t === 1 ? [34, range(-18, 4)] : [range(-15, 15), range(-100, -78)];
            for (let n = 0; n < 2; n++)
              spawn(rand() < 0.07 ? 'spitter' : rand() < 0.08 ? 'flyer' : 'skitter', e[0] + range(-3, 3), e[1] + range(-3, 3));
            if (rand() < 0.012) {
              spawn('brute', range(-8, 8), -84);
            }
          }
          if (this.t < 0 && !this.f) {
            this.f = 0.001;
            launchShuttle(2);
            queue = [];
            snd.roar(1);
            U.uFlash.value = 1;
            snd.thunder(1);
            say('marta', 'm2f', 5);
            for (let t of foes)
              if (!t.dead && rand() < 0.8) {
                hurtFoe(t, 1e4, null, range(-1, 1), range(-1, 1));
              }
            nerah.sil = 1;
          }
          if (this.f && ((this.f += i), rand() < i * 2 && (U.uFlash.value = 1), this.f > 6)) return ((nerah.sil = 0), 'next');
        },
      },
    ],
    3: () => [
      {
        in() {
          world.hold = 0;
          world.open = 0;
          makeSquad(8, 0, 10);
          player.p.set(0, 0, 9);
          player.yaw = 0;
          player.pitch = 0;
          say('marta', 'm3a', 5);
          objective('o9');
          U.uFlash.value = 0.6;
          player.sh = player.shMax;
        },
        up() {
          if (beatT > 2 && rand() < 0.06) {
            player.shake = max(player.shake, 0.2);
            snd.n({
              f: 120,
              d: 0.25,
              g: 0.5,
            });
          }
          return beatT > 5.5;
        },
      },
      {
        in() {
          summonBoss();
          say('marta', 'm3b', 2.5);
        },
        up() {
          return boss.end;
        },
      },
      {
        in() {
          queue = [];
          for (let i of foes)
            if (!i.dead) {
              hurtFoe(i, 1e4, null, 0, 0);
            }
          hazards = [];
          beacon = makeBeacon();
          beacon.position.set(boss.x * 0.6, 0, clamp(boss.z + 5, -20, 13));
          goal = beacon.position.clone().setY(1.6);
          say('marta', 'm3e', 6);
          objective('o10');
          this.k = 0;
        },
        up(i) {
          if (rand() < i * 3) {
            snd.beep();
          }
          if (hypot(player.p.x - beacon.position.x, player.p.z - beacon.position.z) < 3.2) {
            this.k += i;
          }
          objective('o10', this.k ? Math.round(clamp(this.k / 2) * 100) : '');
          if (this.k > 0 && rand() < i * 10) {
            fx.bolt(beacon.position.clone().setY(1.4), vec3(boss.x, 2, boss.z), {
              col: [0.4, 2.4, 3],
              w: 0.06,
            });
          }
          return this.k > 2;
        },
      },
      {
        in() {
          goal = null;
          slowmo = 0.5;
          U.uFlash.value = 1;
          gfx.u.shock.value = 1;
          snd.boom(1);
          snd.roar(1);
          player.shake = 1;
          for (let i = 0; i < 26; i++)
            fx.gib(i % 3 ? 'meat' : 'scythe', boss.x, range(1, 2.6), boss.z, range(-9, 9), range(3, 11), range(-9, 9), range(1, 2.4));
          for (let i = 0; i < 6; i++) fx.blood(boss.x, range(1, 2.5), boss.z, range(-1, 1), 0.6, range(-1, 1), 4, [0.1, 0.02, 0.16]);
          boss.on = 0;
          boss.gone = 1;
          objective('end');
          this.s = 0;
        },
        up() {
          if (beatT > 3 && !this.s) {
            this.s = 1;
            say('jun', 'm3f', 7);
          }
          if (beatT > 9.5) return (showEnd(), 'end');
        },
      },
    ],
  };
function makeBeacon() {
  let i = new Group(),
    t = new Mesh(new CylinderGeometry(0.16, 0.26, 1.1, 8), lib.dark),
    e = new Mesh(
      new SphereGeometry(0.13, 16, 12),
      new MeshBasicMaterial({
        color: new Color(0.6, 3.2, 4),
        fog: false,
      }),
    );
  t.position.y = 0.55;
  e.position.y = 1.25;
  i.add(t, e);
  i.b = e;
  world.group.add(i);
  return i;
}
function launchShuttle(i) {
  shuttleN = i + 1;
  objective('o8', `${shuttleN} / 3`);
  let t = shuttles[i];
  if (t) {
    t.fly = 0.01;
  }
  snd.boom(0.5);
}
function enterBeat(i, t) {
  beat = i;
  beatT = 0;
  beatKills = 0;
  let e = beats[i];
  if (e.in) {
    e.in();
  }
  if (!attract && i) {
    save();
  }
}
function clearAll() {
  foes = [];
  corpses = [];
  quills.clear();
  if (world && world.bulge) for (let t of world.bulge) t.set(0, 9999, 0, 1);
  grenades = [];
  hazards = [];
  queue = [];
  pods.forEach((i) => {
    i.el.remove();
    world.group.remove(i.m);
  });
  pods = [];
  nests.forEach((i) => world.group.remove(i.m));
  nests = [];
  if (beacon) {
    world.group.remove(beacon);
  }
  beacon = null;
  boss = null;
  goal = null;
  fx.clearDecals();
  for (let i in fx.K) fx.K[i].L.length = 0;
}
function respawn() {
  let i = beat,
    kept = Math.floor(beatKills * 0.7),
    t = player.p.clone();
  clearAll();
  player.dead = 0;
  player.hp = 200;
  player.sh = player.shMax;
  player.ammo = player.mag;
  player.rel = 0;
  player.dmgV = 0;
  player.gr = 1;
  gfx.u.fade.value = 1;
  fadeTo = 0;
  if (chapter === 1) {
    player.p.set(world.cx(t.z + 10), 0, t.z + 10);
    world.clamp(player.p);
  } else {
    player.p.set(...world.start);
  }
  reviveSquad();
  if (chapter === 3) {
    beats = CHAPTERS[3]();
    enterBeat(1);
  } else {
    enterBeat(i);
    // what was already put down stays down
    beatKills = kept;
    for (let n = min(kept, queue.length); n > 0; n--) queue.splice((rand() * queue.length) | 0, 1);
  }
}
var fadeTo = 0,
  saved = {},
  save = () => {
    saved = {
      ch: chapter,
    };
    try {
      localStorage.hts = JSON.stringify(saved);
    } catch {}
    try {
      if (window.tiffin) {
        tiffin.action({
          ch: chapter,
        });
      }
    } catch {}
  };
async function loadChapter(i) {
  busy = true;
  if (world) {
    clearAll();
    scene.remove(world.group);
    world.group.traverse((e) => {
      if (e.geometry && e.isMesh) {
        e.geometry.dispose();
      }
    });
  }
  chapter = i;
  if (i === 3) await queenReady;
  world = await [worldCanyon, worldCity, worldHall][i - 1](gfx, lib.noise);
  world.dust = i === 1 ? [0.27, 0.255, 0.235] : [0.14, 0.15, 0.17];
  scene.add(world.group);
  scene.environment = gunScene.environment = world.env;
  scene.environmentIntensity = world.envK;
  gunScene.environmentIntensity = world.envK * 1.2;
  U.uWet.value = world.wet || 0;
  gfx.grade(world.grade);
  fx.ground = world.ground;
  fx.gore = world.gore;
  fx.lit.value.setRGB(...(i === 1 ? [0.95, 0.88, 0.76] : [0.45, 0.52, 0.65]));
  fx.amb.value.setRGB(...(i === 1 ? [0.30, 0.32, 0.34] : [0.2, 0.24, 0.3]));
  gunSun.color.copy(world.sun.color);
  gunSun.intensity = i === 1 ? 3 : 1.7;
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
      a.position.set(n, s, r);
      a.rotation.y = o;
      world.group.add(a);
      return a;
    };
    if (i === 1) {
      ship = e(0, 0, 46);
      shuttles = [e(-24, world.ground(-24, 34), 34, 0.4), e(25, world.ground(25, 30), 30, -0.5)];
      world.circles.push([-24, 34, 5], [25, 30, 5]);
    }
    if (i === 2) {
      shuttles = [-15, 0, 15].map((n) => e(n, 0, 40, PI));
    }
  }
  if (!ship) {
    ship = new Group();
    ship.ramp = new Group();
    ship.visible = i === 1;
    world.group.add(ship);
  }
  player.ammo = player.mag;
  player.hp = 200;
  player.sh = player.shMax;
  player.v.set(0, 0, 0);
  player.p.set(...world.start);
  player.yaw = 0;
  player.vy = player.air = 0;
  aboard = 0;
  beats = CHAPTERS[i]();
  enterBeat(0);
  snd.amb(i);
  snd.bpm = i === 3 ? 103 : 162;
  hud.card.innerHTML = `<b>${i}</b><span>${text('c' + i)}</span>`;
  hud.card.className = attract ? '' : 'on';
  setTimeout(() => (hud.card.className = ''), 2600);
  gfx.u.fade.value = 1;
  fadeTo = 0;
  busy = false;
  if (!attract) {
    save();
  }
}
function showEnd() {
  hud.card.innerHTML = `<span>${text('end')}</span><button id=ag>${text('again')}</button>`;
  hud.card.className = 'on end';
  if (document.exitPointerLock) {
    document.exitPointerLock();
  }
  qsel('#ag').onclick = (i) => {
    i.stopPropagation();
    hud.card.className = '';
    player.up = {};
    player.mag = 40;
    player.shMax = 100;
    loadChapter(1);
  };
}
function updateBeat(i) {
  if (busy || player.dead) return;
  beatT += i;
  runQueue();
  let t = beats[beat];
  if (!t) return;
  let e = t.up(i);
  if (e === 'end') beats = [];
  else if (e === 'next') {
    busy = true;
    fadeTo = 1;
    let n = chapter + 1;
    if (simming) {
      loadChapter(n);
    } else {
      setTimeout(() => loadChapter(n), 900);
    }
  } else if (e) {
    enterBeat(beat + 1);
  }
  if (world.storm && (boltT -= i) < 0 && ((boltT = range(4, 11)), (U.uFlash.value = 1), snd.thunder(range(0.5, 1)), chapter === 2)) {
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
      if (n.fly > 14) {
        n.visible = false;
      }
    }
  });
  if (beacon && beacon.visible) {
    beacon.b.scale.setScalar(1 + 0.5 * max(0, sin(now * 6)));
  }
  pods.forEach((n) => {
    n.g.rotation.y += i * 2;
    if (hypot(n.x - player.p.x, n.z - player.p.z) < 1.5 && !n.tk) {
      n.tk = 1;
      takePod(n);
    }
  });
  nests.forEach((n) => {
    n.fl *= 0.9;
    n.m.scale.setScalar(1 + sin(now * 3 + n.z) * 0.015 + n.fl * 0.03);
  });
  snd.mus += (clamp(foesLeft() / 60 + (boss && boss.on ? 0.85 : 0) + 0.18) - snd.mus) * min(1, i * 0.7);
}
var autoT = 0;
var mark = null;
function autopilot(i) {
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
    o = goal && !pods.length ? goal : null,
    a = cam.position,
    l = beats[beat] && chapter === 1 && beat === 8,
    c = nests.find((f) => f.hp > 0 && hypot(f.x - player.p.x, f.z - player.p.z) < 36);
  if (t && !(l && e > 7) && !(c && e > 5)) {
    n = t.x;
    s = t.y + (t.type === 'spitter' ? 1.4 : t.type === 'brute' ? 1.5 : t.type === 'flyer' ? 0 : t.type === 'lurk' ? 1.4 : t.type === 'sac' ? 0.65 : 0.9);
    r = t.z;
  } else {
    let f = nests.find((u) => u.hp > 0 && hypot(u.x - player.p.x, u.z - player.p.z) < 45);
    if (boss && boss.on && !boss.end) {
      let u = boss.hit.find((d) => d.m > 1.3) || boss.hit[1];
      if (u) {
        n = u.p.x;
        s = u.p.y;
        r = u.p.z;
        e = 5;
      }
    } else if (pods.length) {
      let u = pods[0];
      n = u.x;
      s = u.y + 1;
      r = u.z;
      e = 8;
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
    if (e > 24 && e < 60 && !attract) {
      input.ads = 1;
    }
  }
  if (o && (!t || l || e > 14)) {
    let f = atan2(-(o.x - player.p.x), -(o.z - player.p.z)) - player.yaw;
    if (hypot(o.x - player.p.x, o.z - player.p.z) > 1) {
      input.mx = -sin(f);
      input.mz = -cos(f);
      input.sprint = 1;
      if (l) {
        input.dash = rand() < 0.02;
      }
    }
  } else if (pods.length) {
    input.mz = -0.6;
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
  if (boss && boss.on && hazards.length) {
    let f = hazards.find((u) => !u.wave && hypot(u.x - player.p.x, u.z - player.p.z) < u.r + 1);
    if (f) {
      let u = atan2(-(player.p.x - f.x + 0.1), -(player.p.z - f.z)) - player.yaw;
      input.mx = -sin(u);
      input.mz = -cos(u);
      if (f.t < 0.4) {
        input.dash = 1;
      }
    }
    if (hazards.some((u) => u.wave && abs(hypot(u.x - player.p.x, u.z - player.p.z) - u.r) < 3)) {
      input.jump = 1;
    }
  }
  if (boss && boss.st === 'stab' && boss.t > 0.5 && boss.t < 0.6) {
    input.dash = 1;
  }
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
    if (i.code === 'KeyG' || i.code === 'KeyQ') {
      input.gren = 1;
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
  if (aboard || inShip(player.p)) return;
  input.tog = input.tog || input.hold ? 0 : 1;
  input.hold = 0;
  tipDone('#ba');
}
addEventListener('mousemove', (i) => {
  edge.x = i.clientX / innerWidth;
  edge.y = i.clientY / innerHeight;
  if (!(attract || i.sourceCapabilities?.firesTouchEvents) && (locked || noLock || i.buttons)) {
    let t = 0.0021 * aimScale();
    input.lx += i.movementX * t;
    input.ly += i.movementY * t;
  }
});
function begin(i) {
  if (!(!attract || (busy && !world))) {
    attract = false;
    snd.start();
    snd.amb(chapter);
    snd.ui(1);
    hud.ttl.className = 'off';
    hud.hud.className = TOUCH ? 'touch' : '';
    input.fire = input.ads = input.hold = input.tog = input.mx = input.mz = input.sprint = 0;
    player.deaths = 0;
    player.assist = 1;
    if (i && i !== chapter) {
      loadChapter(i);
    }
  }
}
var canvas = gfx.r.domElement;
canvas.addEventListener('mousedown', (i) => {
  if (attract) {
    begin();
  }
  if (!locked)
    try {
      let t = canvas.requestPointerLock();
      if (t && t.catch) {
        t.catch(() => (noLock = 1));
      }
    } catch {
      noLock = 1;
    }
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
document.querySelectorAll('#chs button').forEach((i, t) => {
  i.lastChild.textContent = text('c' + (t + 1));
  i.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    begin(t + 1);
  });
});
function touchAssist(i) {
  if (!(!TOUCH || attract) && !keys.any) {
    cam.getWorldDirection(tmpC);
    let t = raycast(cam.position, tmpC, 70);
    player.stick = !!(t.e || t.n || t.b);
    input.fire = fireTouch || player.stick || t.pod ? 1 : 0;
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
function step(i) {
  if (
    busy ||
    (slowmo > 0 && ((slowmo -= i), (i *= 0.12)),
    (now += i),
    attract || simming ? autopilot(i) : ((input.ads = input.hold || input.tog), steerEdge(i), touchAssist(i)),
    updatePlayer(i),
    updateCamera(i),
    shotFx && showShot(),
    updateFoes(i),
    updateSquad(i),
    updateBoss(i),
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
  if (boss && boss.on) {
    poseQueen(boss);
  }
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
  markWeak();
  i.hurtDir.value = -(player.hurtDir || 0);
  i.hurtAmt.value = player.hurtA;
  i.mv.value.set(
    (clamp(wrapAngle(player.yaw - lastYaw) * 0.42, -0.05, 0.05) + player.shake * 0.004) * (1 - player.ads * 0.7),
    clamp(-(player.pitch - lastPitch) * 0.42, -0.05, 0.05) * (1 - player.ads * 0.7),
  );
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
      o.dir = vec3(...(chapter === 1 ? world.sunDir : chapter === 2 ? [0.35, 0.75, 0.45] : [-0.82, 0.58, 0.12])).normalize();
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
  if (chapter === 1 && player.p.z > -430) {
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
  if (nerah.sil && queenCrowd) {
    if (!nerah.wh) {
      Object.assign(nerah, {
        x: -31,
        y: 25.5,
        z: -34,
        yaw: PI * 0.75,
        wh: [1, 1, 1, 1, 1, 1],
        hover: 0,
        up: 0.6,
        stab: 0,
        coil: 0,
        cast: 0,
        open: 1.1,
        tw: 0,
        lean: 0,
        roll: 0,
        kneel: 0,
        walk: 0,
        mask: 0,
        fl: 0,
      });
    }
    poseQueen(nerah);
    queenCrowd.add(nerah.x, nerah.y, nerah.z, nerah.yaw, 0, 0, 2.2, 0, 0, 0, 0, 0, -1, 0, 0.3);
  }
  if (boss && boss.on && boss.st !== void 0) {
    queenCrowd.add(boss.x, boss.y, boss.z, boss.yaw, 0, 0, 1, 0, 0, 0, boss.fl * 0.5 + (boss.warn ? 0.5 : 0), boss.mask, -1, 0, 0.3);
  }
  for (let a in crowds) {
    crowds[a].end();
    if (crowds[a].S) {
      crowds[a].S.m.visible = false;
    }
  }
  scene.environmentIntensity = world.envK;
  gfx.render(scene, gunScene.visible ? gunScene : null, gunCam);
}
var lastFrame = 0;
function frame(i) {
  requestAnimationFrame(frame);
  let t = min(100, i - lastFrame);
  lastFrame = i;
  if (document.hidden || held || simming) return;
  let e = min(0.045, t / 1e3);
  step(e);
  if (!busy) {
    draw();
    drawHud(e);
  }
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
addEventListener('tiffinhold', () => (held = true));
addEventListener('tiffinresume', () => (held = false));
async function boot() {
  qsel('#ttl h1').textContent = text('title');
  qsel('#ttl p').textContent = text('sub');
  qsel('#boss b').textContent = text('boss');
  document.documentElement.lang = isKO ? 'ko' : 'en';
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
      new MeshStandardMaterial({
        color: 3803656,
        roughness: 0.55,
      }),
      60,
      0.1,
    );
    fx.kind(
      'rock',
      _.clone(),
      new MeshStandardMaterial({
        color: 4862502,
        roughness: 0.95,
      }),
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
    soldierClips,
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
    crowds.soldier.b.attach = bakeClips(soldierClips(f), 22, { bone: 13, pts: { muzzle, cutter, foam, long } }).attach;
  }
  let u = await loadBin('gunfp'),
    d = await loadCNO('gunfp'),
    m = ormMat(d, { metal: 0.45, glow: 4, heat: gunHeat }),
    x = ormMat(d, { metal: 0.12, glow: 3 }),
    y = quality.lodBias ? 1 : 0;
  gun = new Group();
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
  jabHand = new Group();
  injector = makeInjector();
  let g = new Group();
  g.rotation.set(1.02, 0, -0.62);
  g.add(new Mesh(boneGeo(u, y, [3]), x), injector.g);
  jabHand.add(g);
  jabHand.visible = false;
  gunScene.add(jabHand);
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
    let part = quality.lodBias ? 1 : 0,
      J = (lib.shipJ = _.J);
    // the hull, its four ducts and the two door guns are one piece; the ramp and the rotors move
    lib.shipG = mergeGeometries([boneGeo(_, part, [0]), ...J.fans.map((f) => boneGeo(_, part, [4]).translate(...f)), boneGeo(_, part, [3]).translate(...J.gunR), boneGeo(_, part, [3]).rotateY(PI).translate(...J.gunL)]);
    lib.rampG = boneGeo(_, part, [1]);
    lib.fanG = boneGeo(_, part, [2]);
  } catch {}
  await loadChapter(1);
  requestAnimationFrame(frame);
  queenReady = loadQueen();
}
var queenReady;
async function loadQueen() {
  try {
    let i = await loadBin('queen'),
      t = await loadCNO('queen');
    kinds.qJ = i.J;
    queenRig = new Rig(35);
    queenCrowd = crowds.queen = new Crowd(
      i,
      t,
      {
        idle: {
          n: 1,
          dur: 1,
          f: () => {},
        },
      },
      {
        nb: 35,
        piv: Array.from(
          {
            length: 35,
          },
          (e, n) => {
            let s = i.J;
            if (n < 17) return vec3(...s.hips);
            let r = n - 17,
              o = s['w' + ((r / 6) | 0) + (((r / 3) | 0) % 2 ? 'R' : 'L')];
            return vec3(...o[r % 3]);
          },
        ),
        max: 1,
        r: 4.5,
        cy: 1.6,
        skin2: 1,
        dist: [40, 80],
        glow: 3.4,
        rim: 0.8,
        key: 'q',
        shLod: 1,
      },
    );
    scene.add(queenCrowd.group);
  } catch (i) {
    console.error('queen', i);
  }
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
  step: step,
  load: loadChapter,
  take0: begin,
  gfx: gfx,
  hud: drawHud,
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
