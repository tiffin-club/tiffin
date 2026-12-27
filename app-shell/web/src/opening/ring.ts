import { arc, lin, Studio, V, type Line, type M4, type Mesh, type Thing, type V3 } from './draw.js';
import { cl, HALF, mix, OBJETS, out, PI, seg, sm, type Made } from './objets.js';
import { BOX } from './name.js';
import type { Cue } from './notes.js';

/*
 * How the sign-in moves. The arc of the name leaves it again and again, and each arc becomes something made; they stand in one
 * ring, and go on being made for as long as the page is open: the one that comes to the front is made anew, in another stone,
 * another metal. The ring turns by itself, by a hand, or by the arrow keys; a tap on what is at the front has it do what it is
 * for. Drawn on WebGL 2 (draw.ts); where there is none, or with less motion asked for, the page stands whole and still.
 */
/** The circle the canopy over the double f of the name is a part of, in the mark's own units (name.ts). */
const ARC = { x: 423.4, y: 170.8, r: 150.6 };
/** Where the name stands on the screen: its top left corner, and how large. */
export interface Place { x: number; y: number; s: number }
/** Where the mark's picture (index.html #opening, the header) has the name: the picture keeps a little air round it. */
export const inPicture = (r: { left: number; top: number; width: number; height: number }): Place => ({ x: r.left + r.width * 4 / 360, y: r.top + r.height * 4 / 156, s: r.width * 351 / 360 / BOX.w });

const ORDER = ['fan', 'sphere', 'lamp', 'jar', 'parasol', 'clock'] as const, N = ORDER.length;
/** The arcs that make the ring, one after another (s): which one, when it leaves the name, how fast it goes. The first takes its time; the last makes the one at the front. */
const BEATS = [{ i: 1, at: .66, pace: .62 }, { i: 5, at: 1.50, pace: .74 }, { i: 2, at: 2.02, pace: .88 }, { i: 4, at: 2.40, pace: 1 }, { i: 3, at: 2.70, pace: 1.1 }, { i: 0, at: 3.06, pace: .92 }];
/** The page is whole (s); from then on each one has the front for HOLD, and a step of the ring takes STEP. */
export const SET = 4.05;
/** How long the whole ring takes from lines to made (s). */
export const MADE_S = 1.4;
const HOLD = 3.9, STEP = .82, NAME_GOES = 3.16, NAME_COMES = .6;

export interface Parts { page: HTMLElement; canvas: HTMLCanvasElement; name: SVGElement; copy: HTMLElement; title: HTMLElement }
export interface Opts {
  /** From the start, for the first screen; or with the ring whole already, where someone asked to sign in. */
  whole: boolean;
  /** The name stands here before it comes to its own place: where the mark was. */
  from?: Place;
  /** And here once the ring is whole: where the app's header has it. */
  top?: () => Place | undefined;
  calm: boolean;
  /** Whether they stand made; where not, as lines alone: something is waited for. Asked each frame; they turn from one to the other one after another. */
  made?: () => boolean;
  /** The first picture can be shown: everything is in the graphics memory. */
  onReady: () => void;
  onCue: (c: Cue, volume: number) => void;
}

const inout = (x: number): number => { x = cl(x); return x < .5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4; };
/** Quick off the mark, then settling: a swish. */
const ease = (u: number): number => { u = cl(u); const a = .18, k = 3.4, m = a / 2 + (1 - a) / k; return u < a ? u * u / (2 * a) / m : (a / 2 + (1 - a) / k * (1 - Math.pow(1 - (u - a) / (1 - a), k))) / m; };
/** How many steps it is from the front, the nearer way round. */
const near = (d: number): number => { d = ((d % N) + N) % N; return d > N / 2 ? d - N : d; };
/** Shut and opened again, by a touch. */
const foldOf = (x: number): number => (x < .35 ? 1 - sm(x / .35) : sm((x - .35) / .65));
/** One line, the same number of points for all, so that the arc of the name can become any outline. */
function even(P: V3[], n = 96): V3[] {
  const L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1]! + Math.hypot(...V.sub(P[i]!, P[i - 1]!)));
  const o: V3[] = [], all = L[L.length - 1]!;
  let j = 0;
  for (let i = 0; i < n; i++) {
    const l = all * i / (n - 1);
    while (j < P.length - 2 && L[j + 1]! < l) j++;
    const a = P[j]!, b = P[j + 1]!, k = (l - L[j]!) / ((L[j + 1]! - L[j]!) || 1);
    o.push([mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]);
  }
  return o;
}
const ARCS = even(arc(0, 0, 1, PI / 2 + HALF, PI / 2 - HALF, 64).map(([x, y]): V3 => [x, y, 0]));
/** Whether a point is inside an outline, its ends taken as joined. */
export function within([x, y]: [number, number], P: [number, number][]): boolean {
  let yes = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i]!, [c, d] = P[j]!; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) yes = !yes; }
  return yes;
}
function thread(P: V3[]): Mesh {
  const v: number[] = [], ix: number[] = [];
  P.forEach((p, i) => {
    const a = P[Math.max(0, i - 1)]!, b = P[Math.min(P.length - 1, i + 1)]!, t = i / (P.length - 1), ahead = [0, 1, 2].map((k) => p[k as 0] + (b[k as 0] - a[k as 0]));
    v.push(...p, ...ahead, -1, t, ...p, ...ahead, 1, t);
    if (i) { const q = i * 2; ix.push(q - 2, q - 1, q, q, q - 1, q + 1); }
  });
  return { v, ix, lathe: 0 };
}

/** One of the ring: what it is, the look it has now, and how long ago it was made. */
class Objet {
  o: Made; line: V3[]; look = 0; age = -9; fade = -1; pace = 1; w = 1; h = 1; t: number; start: V3[] | null = null; play: number | null = null; /** 0 its line alone, 1 made. */ real = 1;
  constructor(k: (typeof ORDER)[number], readonly i: number, S: Studio) { this.o = OBJETS[k](S); this.line = even(this.o.line()); this.t = i * 1.7; }
  /** Made again: another stone, another metal, a little taller or wider. Never the same one twice running. */
  make(look = this.look + 1): void {
    const r = (n: number): number => (Math.sin((look + 1) * 12.9 + this.i * 78.2 + n) * 43758.5) % 1;
    this.look = look; this.w = 1 + r(1) * .06; this.h = 1 + r(2) * .05; this.age = 0; this.fade = -1; this.start = null; this.pace = 1;
  }
  /** How much of it is there; null, nothing yet. */
  state(): { grow: number; made: number; line: number; act: number; morph: number } | null {
    if (this.fade >= 0) { const u = cl(this.fade / .30); return { grow: 1 - u, made: 1 - sm(u * 1.15), line: sm(u * 2), act: 1 - u * .6, morph: 1 }; }
    const a = this.age;
    if (a < 0) return null;
    return { grow: seg(a, .34, 1.22), made: sm(seg(a, .36, .70)), line: a < .34 ? 1 : 1 - sm(seg(a, .50, 1.0)), act: seg(a, 1.0, 2.15), morph: sm(seg(a, 0, .5)) };
  }
}

interface Cam { D: number; F: number; cx: number; cy: number; rx: number; rz: number; tilt: number; small: number; rest: Place; top: Place; eye: V3; f: V3; s: V3; u: V3; vp: M4 }

/** Runs the sign-in on its parts until `stop`. */
export function ring({ page, canvas, name, copy, title }: Parts, { whole, from, top, calm, made = () => true, onReady, onCue }: Opts): { stop: () => void; isWhole: () => boolean } {
  let S: Studio | null = null, items: Objet[] = [];
  try { const s = S = new Studio(canvas); items = ORDER.map((k, i) => new Objet(k, i, s)); } catch { S = null; canvas.hidden = true; }

  let W = 0, H = 0, wide = false, dpr = 1, scaleBy = 1, cam = {} as Cam, live = false, T = 0, clock = 0, dirty = true;
  /** The ring's turn, in steps: where it is, where it goes, and since when; `heldAt`, when the one at the front came there. */
  let pos = 0, goal = 0, was = 0, stepAt = -9, heldAt = SET + .2;
  let asMade = made(), madeAt = -9;
  let sway = 0, lean = 0, leanTo = 0, bar = 0, drag: { x: number; at: number; id: number; moved: boolean } | null = null;

  /* ---------- where things stand ---------- */
  /** Where the ring goes when only the words under it have changed their height. */
  let to: Pick<Cam, 'F' | 'cy' | 'rx'> | null = null;
  function size(): void {
    const was = live && !calm && cam.F && page.clientWidth === W && page.clientHeight === H ? cam : null;
    W = page.clientWidth; H = page.clientHeight; wide = W >= 760 && W > H;
    const own = devicePixelRatio || 1; dpr = Math.max(Math.min(own, wide ? 1.5 : 2), Math.min(own, wide ? 2 : 3) * scaleBy);
    const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const safe = parseFloat(getComputedStyle(page).paddingTop) || 0, text = copy.offsetHeight + parseFloat(getComputedStyle(copy).bottom);
    // The floor line of the one in front, and the room above it.
    const base = H - text - (wide ? 48 : 84) * Math.min(1, H / 844), room = base - (wide ? 96 : 84) - safe;
    const unit = Math.min(room * (wide ? .54 : .42), W * (wide ? .28 : .53)), D = wide ? 6.4 : 5.2;
    const big = wide ? Math.min(340, W * .26) : Math.min(248, W * .60), tall = big * BOX.h / BOX.w, hw = 55;
    cam = { ...cam, D, F: unit * D, cx: W / 2, cy: base, rx: wide ? Math.min(3.3, W / unit * .40) : W / unit * .425, rz: wide ? 2.4 : 3.1, tilt: wide ? .25 : .47, small: wide ? .84 : .70,
      rest: { s: big / BOX.w, x: W / 2 - big / 2, y: base - (wide ? .52 * unit + tall / 2 : .02 * unit + tall) },
      top: top?.() ?? { s: hw / BOX.w, x: 24, y: Math.max(8, safe) + 26 - hw * BOX.h / BOX.w / 2 } };
    to = null;
    if (was) { to = { F: cam.F, cy: cam.cy, rx: cam.rx }; cam = { ...cam, F: was.F, cy: was.cy, rx: was.rx }; }
    // Too little room over the words for things to be seen: they are left out.
    canvas.style.visibility = room < 100 ? 'hidden' : '';
    aim(); dirty = true;
  }
  /** The eye, a little to one side or the other: the room has depth, and it is never quite still. */
  function aim(): void {
    const { D, F, tilt, cx, cy } = cam, n = 1, r = 24, eye: V3 = [Math.sin(sway) * Math.cos(tilt) * D, Math.sin(tilt) * D, Math.cos(sway) * Math.cos(tilt) * D];
    const f = V.norm([-eye[0], -eye[1], -eye[2]]), s = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(s, f);
    const view = [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -V.dot(s, eye), -V.dot(u, eye), V.dot(f, eye), 1];
    cam = { ...cam, eye, f, s, u, vp: V.mul([2 * F / W, 0, 0, 0, 0, 2 * F / H, 0, 0, 1 - 2 * cx / W, 2 * cy / H - 1, -(r + n) / (r - n), -1, 0, 0, -2 * r * n / (r - n), 0], view) };
  }
  /** A point of the screen, on the sheet that faces the eye at a depth of k. */
  const lift = (x: number, y: number, k: number): V3 => { const { eye, f, s, u, F, D, cx, cy } = cam, a = (x - cx) / F * D * k, b = -(y - cy) / F * D * k, at = (i: 0 | 1 | 2): number => eye[i] + f[i] * D * k + s[i] * a + u[i] * b; return [at(0), at(1), at(2)]; };
  /** Its place on the ring: d is how many steps it is from the front. */
  const slot = (d: number): { x: number; z: number; fog: number; turn: number; k: number } => { const a = d / N * 2 * PI; return { x: cam.rx * Math.sin(a), z: -cam.rz * (1 - Math.cos(a)), fog: .36 * Math.pow((1 - Math.cos(a)) / 2, 1.2), turn: -Math.sin(a) * .34, k: cam.small + (1 - cam.small) * Math.pow((1 + Math.cos(a)) / 2, 2) }; };

  /* ---------- the name ---------- */
  let now: Place = { x: 0, y: 0, s: 1 };
  function put(p: Place): void { now = p; name.style.transform = `translate(${p.x}px,${p.y}px) scale(${p.s})`; }
  /** From its own place (0) to the header's (1). */
  const mark = (k: number): void => { const a = cam.rest, b = cam.top; put({ s: Math.exp(mix(Math.log(a.s), Math.log(b.s), inout(k * 1.12))), x: mix(a.x, b.x, inout((k - .14) / .86)), y: mix(a.y, b.y, inout(k * 1.2)) }); };
  /** The arc of the name as it is now on the screen, in the room. */
  const nameArc = (): V3[] => { const { s, x, y } = now, cx = x + (ARC.x - BOX.x) * s, cy = y + (ARC.y - BOX.y) * s; return ARCS.map(([a, b]) => lift(cx + a * ARC.r * s, cy - b * ARC.r * s, .98)); };
  const say = (k: number): void => { title.style.opacity = String(k); title.style.transform = k < 1 ? `translateY(${(1 - k) * 12}px)` : ''; };

  /* ---------- the picture ---------- */
  function draw(): void {
    if (!S) return;
    const dark = document.documentElement.dataset.look !== 'light', ink: V3 = dark ? [.949, .949, .937] : [.086, .086, .078], things: Thing[] = [], drawn: { P: V3[]; z: number; w: number; a: number; alone: boolean }[] = [];
    for (const it of items) {
      const st = it.state(); if (!st) continue;
      if (it.real < 1) { st.made *= sm(seg(it.real, .25, 1)); st.line = Math.max(st.line, 1 - sm(seg(it.real, .45, 1))); }
      const d = near(it.i - pos), p = slot(d), o = it.o, k = o.size ?? 1, act = it.play === null ? st.act : st.act * foldOf(it.play), on = o.lampAt ? sm(cl(act * 1.4 - .2)) : 0;
      const M = V.mul(V.at(p.x, 0, p.z), V.size(p.k)), R = V.all(V.rz(-(o.lean ?? 0)), V.ry(o.face + p.turn), V.size(it.w * k, it.h * k, it.w * k));
      if (st.made > .004) things.push({ M, R, fog: p.fog * (1 - st.line * .5), made: st.made, foot: o.foot, glow: on, lamp: o.lampAt ? [...o.lampAt, on * 2.2] : null, warm: o.warm, parts: o.parts(it.look, { now: new Date(), act: o.lampAt ? on : act, grow: st.grow, t: it.t }) });
      if (st.line <= .004) continue;
      const m = V.mul(M, R), leaving = it.start && it.age < .5 && it.fade < 0 ? it.start : null, e = st.morph, sw = Math.sin(e * PI) * .34 * Math.sign(d), up = Math.sin(e * PI) * .30;
      const P = it.line.map(([x, y, z], i): V3 => { const q = (r: number): number => m[r]! * x + m[4 + r]! * y + m[8 + r]! * z + m[12 + r]!, a = leaving?.[i]; return a ? [mix(a[0], q(0), e) + sw, mix(a[1], q(1), e) + up, mix(a[2], q(2), e)] : [q(0), q(1), q(2)]; });
      drawn.push({ P, z: p.z, w: Math.max(.9, 1.15 * dpr) * (it.start && it.age < .5 ? mix(2.8, 1, cl(it.age / .4)) : 1), a: st.line * (1 - p.fog * .7), alone: it.real < 1 });
    }
    // Lines alone hide what is behind them, as the things they stand for do.
    const shape = (P: V3[]): [number, number][] => P.map(([x, y, z]) => { const m = cam.vp, w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!; return [(m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w, (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w]; });
    const alone = drawn.filter((l) => l.alone).map((l) => ({ l, on: shape(l.P) }));
    const lines = drawn.flatMap((l): Line[] => {
      const front = l.alone ? alone.filter((o) => o.l.z > l.z + .01) : [], on = front.length ? shape(l.P) : [], runs: V3[][] = [[]];
      l.P.forEach((q, i) => { if (front.some((o) => within(on[i]!, o.on))) { if (runs[runs.length - 1]!.length) runs.push([]); } else runs[runs.length - 1]!.push(q); });
      return runs.filter((run) => run.length > 1).map((run) => ({ ...thread(run), w: l.w, c: ink, a: l.a }));
    });
    things.sort((a, b) => a.M[14]! - b.M[14]!);
    S.draw({ vp: cam.vp, eye: cam.eye, dark: dark ? 1 : 0, floor: lin(dark ? '#111112' : '#f6f6f4'), things, lines });
  }

  /* ---------- time ---------- */
  /** The page as it stands once the ring is whole. */
  function set(): void { live = true; T = SET; for (const it of items) { it.make(it.look); it.age = 9; } mark(S ? 1 : 0); say(1); }
  const front = (n: number): Objet | undefined => items[((n % N) + N) % N];
  /** The ring goes to its nth step; the one that comes to the front goes back to a line on the way, and is made again. */
  function turnTo(n: number): void { const it = front(n); if (n !== goal && it && it.fade < 0) it.fade = 0; was = pos; goal = n; stepAt = heldAt = T; }
  function tick(dt: number): void {
    const t0 = T; T += dt; clock += dt;
    lean += (leanTo - lean) * Math.min(1, dt * 4);
    if (to) { const k = Math.min(1, dt * 9), n = { F: mix(cam.F, to.F, k), cy: mix(cam.cy, to.cy, k), rx: mix(cam.rx, to.rx, k) }, there = Math.abs(n.cy - to.cy) < .5; cam = { ...cam, ...(there ? to : n) }; if (there) to = null; dirty = true; }
    sway = Math.sin(clock * .42) * .028 + lean * .07; aim();
    for (const it of items) {
      if (it.age >= 0) it.age += dt * (!live && it.age < 1.2 ? it.pace : 1);
      if (it.fade >= 0) it.fade += dt;
      if (it.play !== null) { it.play += dt / 1.5; if (it.play >= 1) it.play = null; }
      it.t += dt;
      // The one at the front first, then the others, further and further round.
      if (T - madeAt > Math.abs(near(it.i - pos)) * .16) it.real = cl(it.real + (asMade ? dt / .9 : -dt / .7));
    }
    if (!live) {
      const k = from ? ease(T / NAME_COMES) : 1;
      if (from && k < 1) put({ s: mix(from.s, cam.rest.s, k), x: mix(from.x, cam.rest.x, k), y: mix(from.y, cam.rest.y, k) }); else mark(seg(T, NAME_GOES, SET - .16));
      BEATS.forEach((b, n) => { const it = items[b.i]; if (t0 >= b.at || T < b.at || !it) return; it.make(it.look); it.pace = b.pace; it.start = nameArc(); onCue(b.i ? n as Cue : 'home', b.i ? .7 : .8); });
      say(out(seg(T, SET - .42, SET + .30)));
      if (T >= SET + .32) { live = true; mark(1); say(1); }
      return;
    }
    if (!drag && !calm && T - heldAt > HOLD) turnTo(goal + 1);
    if (!drag?.moved) pos = mix(was, goal, ease((T - stepAt) / STEP));
    for (const it of items) if (it.fade >= STEP * .4) { it.make(); it.age = .24; if (it === front(goal)) onCue(`b${bar++ % 6}` as Cue, .62); }
  }

  /* ---------- by hand ---------- */
  const reach = (): number => (wide ? 420 : 210);
  const down = (e: PointerEvent): void => { if (!live || calm || !S) return; drag = { x: e.clientX, at: pos, id: e.pointerId, moved: false }; canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') leanTo = e.clientX / W * 2 - 1;
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6 && !drag.moved) { drag.moved = true; drag.at = pos + dx / reach(); }
    if (drag.moved) pos = drag.at - dx / reach();
  };
  const drop = (e: PointerEvent): void => {
    if (!drag || e.pointerId !== drag.id) return;
    const g = drag; drag = null;
    if (g.moved) { turnTo(Math.abs(pos - g.at) > .18 ? (pos > g.at ? Math.ceil(pos - .18) : Math.floor(pos + .18)) : Math.round(g.at)); return; }
    if (e.type === 'pointercancel') return;
    let best: { it: Objet; z: number } | null = null;
    for (const it of items) {
      const p = slot(near(it.i - pos)), m = cam.vp, c: V3 = [p.x, it.o.h * .5 * p.k, p.z], at = (r: number): number => m[r]! * c[0] + m[4 + r]! * c[1] + m[8 + r]! * c[2] + m[12 + r]!, w = at(3);
      const x = (at(0) / w * .5 + .5) * W, y = (.5 - at(1) / w * .5) * H;
      if (Math.hypot(e.clientX - x, e.clientY - y) < cam.F / w * .62 * p.k && (!best || p.z > best.z)) best = { it, z: p.z };
    }
    if (!best) return;
    const d = Math.round(near(best.it.i - pos)); heldAt = T;
    if (d) turnTo(goal + d); else if (best.it.play === null && best.it.age > 2) { best.it.play = 0; onCue(2, .5); }
  };
  const key = (e: KeyboardEvent): void => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!live || !d || !S) return; turnTo(goal + d); if (calm) { pos = was = goal; const it = front(goal); if (it) { it.make(); it.age = 9; } dirty = true; } };

  /* ---------- the frames ---------- */
  let raf = 0, last = 0, warm = false, odd = false, slow = 0, seen = 0;
  function frame(n: number): void {
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = n; return; }
    if (!warm) {
      // Everything is drawn once, unseen, before the first moment counts: its light is worked out then, not in the middle of the first arc.
      warm = true; canvas.style.opacity = '0';
      if (!live) for (const it of items) it.age = 9;
      draw();
      if (!live) for (const it of items) it.age = -9;
      return;
    }
    if (!last) { last = n; canvas.style.opacity = ''; onReady(); }
    const dt = Math.min(.05, (n - last) / 1000); last = n;
    if (made() !== asMade) { asMade = !asMade; madeAt = T; dirty = true; if (calm) for (const it of items) it.real = asMade ? 1 : 0; }
    if (calm && live) { if (dirty) { draw(); dirty = false; } return; }
    tick(dt);
    // At rest, every other frame is enough.
    const busy = Boolean(drag) || !live || T - stepAt < 3 || T - madeAt < MADE_S; odd = !odd;
    if (!busy && odd && !dirty) return;
    // Fewer points only where it really cannot keep up.
    if (busy && dt > 0) { slow = slow * .94 + dt * .06; if (++seen > 60 && slow > .042 && scaleBy > .5) { scaleBy *= .8; seen = 0; size(); } }
    draw(); dirty = false;
  }
  const again = (): void => { size(); if (live) mark(S ? 1 : 0); };
  /** The graphics are gone (the system took them): the page stands without its ring. */
  const lost = (): void => { S = null; canvas.hidden = true; set(); };
  const look = new MutationObserver(() => { dirty = true; });
  look.observe(document.documentElement, { attributeFilter: ['data-look'] });
  const fits = new ResizeObserver(again); fits.observe(page); fits.observe(copy);
  const at: [EventTarget, string, (e: never) => void][] = [[canvas, 'pointerdown', down], [window, 'pointermove', move], [canvas, 'pointerup', drop], [canvas, 'pointercancel', drop], [page, 'keydown', key], [canvas, 'webglcontextlost', lost]];
  for (const [t, k, f] of at) t.addEventListener(k, f as (e: Event) => void);

  for (const it of items) it.real = asMade ? 1 : 0;
  size();
  if (whole || calm || !S) set(); else { if (from) put(from); else mark(0); say(0); }
  raf = requestAnimationFrame(frame);
  return { isWhole: () => live, stop: () => { cancelAnimationFrame(raf); look.disconnect(); fits.disconnect(); for (const [t, k, f] of at) t.removeEventListener(k, f as (e: Event) => void); const s = S; S = null; s?.end(); } };
}
