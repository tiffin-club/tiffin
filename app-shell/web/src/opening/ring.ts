import { arc, lin, Studio, V, type Card, type Line, type M4, type Mesh, type Thing, type V3 } from './draw.js';
import { eyeAt, far, feet, frame as framed, high, LOW, off, spot, type Frame, type Spot } from './aisle.js';
import { EYE, HIDDEN, opened, placed, ROUND, STAND } from './stand.js';
import { cl, HALF, mix, OBJETS, out, PI, seg, sm, type Made } from './objets.js';
import { BOX } from './name.js';
import { GRADES, gradeFor, pace, points } from './pace.js';
import type { Cue } from './notes.js';
import { Float, LEAN_CARD, Spin } from './spin.js';
import { Water } from './water.js';
import { within } from './within.js';

/*
 * How the sign-in moves. The arc of the name leaves it again and again, and each arc becomes something made; they stand on one
 * floor in two rows (aisle.ts), or in a ring round a card (stand.ts), and whoever looks goes along them as somebody with a camera
 * does: by itself, by a hand, or by the arrow keys, and up and down too. The one that comes to the front by itself is made
 * anew, in another stone, another metal; a tap on what is at the front has it do what it is for. Drawn on WebGL 2 (draw.ts); where
 * there is none, or with less motion asked for, the page stands whole and still.
 */
/** The circle the canopy over the double f of the name is a part of, in the mark's own units (name.ts). */
const ARC = { x: 423.4, y: 170.8, r: 150.6 };
/** Where the name stands on the screen: its top left corner, and how large. */
export interface Place { x: number; y: number; s: number }
/** Where the mark's picture (index.html #opening, the header) has the name: the picture keeps a little air round it. */
export const inPicture = (r: { left: number; top: number; width: number; height: number }): Place => ({ x: r.left + r.width * 4 / 360, y: r.top + r.height * 4 / 156, s: r.width * 351 / 360 / BOX.w });

const ORDER = ['fan', 'sphere', 'lamp', 'jar', 'parasol', 'clock'] as const;
/** The arcs that make the ring, one after another (s): which one, when it leaves the name, how fast it goes. The first takes its time; the last makes the one at the front. */
const BEATS = [{ i: 1, at: .66, pace: .62 }, { i: 5, at: 1.50, pace: .74 }, { i: 2, at: 2.02, pace: .88 }, { i: 4, at: 2.40, pace: 1 }, { i: 3, at: 2.70, pace: 1.1 }, { i: 0, at: 3.06, pace: .92 }];
/** The page is whole (s); from then on each one has the front for HOLD, and a step of the ring takes STEP. */
export const SET = 4.05;
/** Sooner made, too: someone was on their way to something. The two behind the card are there from the start. */
const BEATS_ROUND = [{ i: 1, at: .24, pace: 1.25 }, { i: 4, at: .50, pace: 1.3 }, { i: 0, at: .82, pace: 1.3 }], SET_ROUND = 1.75;
/** What a picture in the finest grade takes, for one in the grade the unseen ones are drawn in. */
const WHOLE = 3;
/** How long one of them takes to be whole, and at what it is for (s). */
const WHOLE_S = 2.15;
/** How long the whole ring takes from lines to made (s). */
export const MADE_S = 1.4;
const HOLD = 3.9, STEP = 1.5, STEP_ROUND = 1.2, NAME_GOES = 3.16, NAME_COMES = .6;

export interface Parts { page: HTMLElement; canvas: HTMLCanvasElement; name: SVGElement; copy: HTMLElement; title: HTMLElement }
export interface Opts {
  /** From the start, for the first screen; or with the ring whole already, where someone asked to sign in. */
  whole: boolean;
  /** The name stands here before it comes to its own place: where the mark was. */
  from?: Place;
  /** And here once the ring is whole: where the app's header has it. */
  top?: () => Place | undefined;
  calm: boolean;
  /** Someone's work as a card, which the ring goes round: it stands in the middle, as wide as there is room for (`--w`), and the arcs leave the name on it. */
  round?: HTMLElement;
  /** The colour of that work: the card gives its light back. */
  tint?: string;
  /** That card was pressed. */
  onRound?: () => void;
  /** Whether they stand made; where not, as lines alone: something is waited for. Asked each frame; they turn from one to the other one after another. */
  made?: () => boolean;
  /** The first picture can be shown: everything is in the graphics memory. */
  onReady: () => void;
  onCue: (c: Cue, volume: number) => void;
}

const inout = (x: number): number => { x = cl(x); return x < .5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4; };
/** Quick off the mark, then settling: a swish. */
const ease = (u: number): number => { u = cl(u); const a = .18, k = 3.4, m = a / 2 + (1 - a) / k; return u < a ? u * u / (2 * a) / m : (a / 2 + (1 - a) / k * (1 - Math.pow(1 - (u - a) / (1 - a), k))) / m; };
/** Something with weight: it takes its time to start, and longer to stand still. */
const heavy = (u: number): number => { u = cl(u); return u < .38 ? 1.7 * u * u : 1 - (1 - 1.7 * .1444) * Math.pow((1 - u) / .62, 2.6); };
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
  o: Made; line: V3[]; look = 0; age = -9; fade = -1; pace = 1; w = 1; h = 1; t: number; start: V3[] | null = null; play: number | null = null; /** Has been given its next look, behind the card. */ anew = false; /** It stands in the far row; null, not seen to yet. */ back: boolean | null = null; /** 0 its line alone, 1 made. */ real = 1; /** How it floats, and where it stood last. */ float: Float; stood: { x: number; z: number } | null = null;
  constructor(k: (typeof ORDER)[number], readonly i: number, S: Studio, lean?: number) { this.float = new Float(lean); this.o = OBJETS[k](S); this.line = even(this.o.line()); this.t = i * 1.7; }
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
    return { grow: seg(a, .34, 1.22), made: sm(seg(a, .36, .70)), line: a < .34 ? 1 : 1 - sm(seg(a, .50, 1.0)), act: seg(a, 1.0, WHOLE_S), morph: sm(seg(a, 0, .5)) };
  }
}

interface Cam extends Frame { F: number; cx: number; cy: number; rest: Place; top: Place; eye: V3; f: V3; s: V3; u: V3; vp: M4 }

/** Runs the sign-in on its parts until `stop`. */
export function ring({ page, canvas, name, copy, title }: Parts, { whole, from, top, calm, round, tint, onRound, made = () => true, onReady, onCue }: Opts): { stop: () => void; still: () => void; isWhole: () => boolean } {
  const order = round ? ROUND : ORDER, N = order.length, beats = round ? BEATS_ROUND : BEATS, whenSet = round ? SET_ROUND : SET, step = round ? STEP_ROUND : STEP;
  /** How many steps it is from the front, the nearer way round. */
  const near = (d: number): number => off(d, N);
  let S: Studio | null = null, items: Objet[] = [];
  try { const s = S = new Studio(canvas); items = order.map((k, i) => new Objet(k, i, s, round ? LEAN_CARD : undefined)); } catch { S = null; canvas.hidden = true; }

  let W = 0, H = 0, wide = false, dpr = 1, /** How finely it is drawn (pace.ts): the pictures nobody sees, as coarsely as one that never rests. */ grade = GRADES.length - 2, /** Nothing moves, and nothing is drawn until something does. */ rest = false, cam = {} as Cam, live = false, T = 0, clock = 0, dirty = true;
  /** The ring's turn, in steps: where it is, where it goes, and since when; `heldAt`, when the one at the front came there. */
  let pos = 0, goal = 0, was = 0, stepAt = -9, heldAt = whenSet + .2;
  let asMade = made(), madeAt = -9;
  /** The water they stand in, how the ring goes when it is stirred, and the hand that does: where it is on the screen, how far it came since the last frame. */
  let water: Water | null = null, hand: { x: number; y: number; dx: number; dy: number; t: number } | null = null;
  const spin = new Spin();
  /** How fast the ring goes by itself (steps a second). */
  let goes = 0;
  let bar = 0, /** The one at the front was brought there by hand: its tune is still to come. */ due = false, drag: { x: number; y: number; at: number; high: number; id: number; moved: boolean; /** How fast it goes (steps a second), when that was seen, and how far the finger went in all. */ v: number; t: number; far: number } | null = null;
  /** The eye: to the side and up for the mouse, ahead of the ring while it goes, and as far up or down as a hand has put it; each with where it is going. */
  const look = { side: 0, sideTo: 0, up: 0, upTo: 0, ahead: 0, high: 0, highTo: 0 };
  let /** How much the eye moves by itself. */ drift = 1, sway = 0, tilt = 0, roll = 0, least = 0, most = 0, went = 0;

  /* ---------- where things stand ---------- */
  /** Where the ring goes when only the words under it have changed their height. */
  let to: Pick<Cam, 'F' | 'cy' | 'step'> | null = null;
  let card: Card & { x: number; y: number; wide: number; tall: number; s: number } | null = null;
  function size(): void {
    const was = live && !calm && cam.F && page.clientWidth === W && page.clientHeight === H ? cam : null;
    W = page.clientWidth; H = page.clientHeight; wide = W >= 760 && W > H;
    const own = devicePixelRatio || 1; dpr = points(grade, Math.min(own, wide ? 2 : 3), W, H, rest);
    const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const safe = parseFloat(getComputedStyle(page).paddingTop) || 0, text = copy.offsetHeight + parseFloat(getComputedStyle(copy).bottom);
    // The floor line of the one in front, and the room above it.
    const under = (wide ? 48 : 84) * Math.min(1, H / 844), room = H - text - under - (wide ? 96 : 84) - safe;
    const see = framed(W, room, wide), { unit, D } = see, base = H - text - Math.max(under, feet(see) + 14);
    const big = wide ? Math.min(340, W * .26) : Math.min(248, W * .60), tall = big * BOX.h / BOX.w, hw = 55;
    cam = { ...cam, ...see, F: unit * D, cx: W / 2, cy: base,
      rest: { s: big / BOX.w, x: W / 2 - big / 2, y: base - (wide ? .52 * unit + tall / 2 : .02 * unit + tall) },
      top: top?.() ?? { s: hw / BOX.w, x: 24, y: Math.max(8, safe) + 26 - hw * BOX.h / BOX.w / 2 } };
    if (round) about(round, base, safe);
    // As low as the floor, and as high as the furthest stay under what is at the top; round a card less, which hides the two behind it.
    least = round ? cam.tilt - EYE.down : LOW; most = round ? cam.tilt + EYE.up : high(see, base - Math.max(8, safe) - 56);
    tilt = Math.max(least, Math.min(most, cam.tilt + look.high)); to = null;
    if (was && (was.F !== cam.F || was.cy !== cam.cy || was.step !== cam.step)) { to = { F: cam.F, cy: cam.cy, step: cam.step }; cam = { ...cam, F: was.F, cy: was.cy, step: was.step }; }
    // Too little room over the words for things to be seen: they are left out.
    canvas.style.visibility = room < 100 && !round ? 'hidden' : '';
    if (!calm && S && (!water || water.on.w !== (wide ? 4.6 : 3.4))) water = new Water({ x: 0, z: round ? .3 : -cam.deep * .4, w: wide ? 4.6 : 3.4, d: round ? 3.4 : 4.2 }, card ? { from: -card.w / 2, to: card.w / 2, z: 0 } : undefined);
    aim(); dirty = true;
  }
  /** The card where there is the most room for it and what stands round it, and the eye that sees both. */
  function about(el: HTMLElement, base: number, safe: number): void {
    const low = H <= 560 && W > H, cx = low ? W * .27 : W / 2, over = safe + (low ? 20 : wide ? 56 : 76), under = (low ? H - 24 : base + (wide ? 16 : 44) * Math.min(1, H / 844)), { D, tilt, w, h, drop, side } = STAND;
    // Pixels for one of the room's own size, at the card.
    const s = Math.max(24, Math.min((under - over) / (h + drop), Math.min(cx, W - cx) / side, 112)), foot = over + (under - over - (h + drop) * s) * .56 + h * s, k = w * s / 208, x = cx - w * s / 2, y = foot - h * s;
    const at: Place = { s: 14 * k / BOX.h, x: x + w * s - 14 * k - 14 * k * BOX.w / BOX.h, y: y + h * s - 27 * k };
    el.style.setProperty('--w', w * s + 'px'); el.style.left = x + 'px'; el.style.top = y + 'px';
    cam = { ...cam, D, F: s * D, cx, cy: foot, tilt, rest: at, top: at };
    const c = lin(/^#[0-9a-f]{6}$/i.test(tint ?? '') ? tint! : '#d8d8d4');
    card = { x, y, wide: w * s, tall: h * s, s, w, h, lean: tilt, c: [mix(.62, c[0], .62), mix(.62, c[1], .62), mix(.62, c[2], .62)], shape: { v: [], ix: [], lathe: 0 } };
  }
  /** The card as it stands in the room now, for the canvas and for the page: the same board, seen by the same eye. */
  function stand(el: HTMLElement): void {
    if (!card) return;
    const { w, h, lean, s, x, y } = card, m = cam.vp, up: V3 = [0, Math.cos(lean), -Math.sin(lean)], r = 22 * w / 208, P: number[] = [], ix: number[] = [];
    // Of a point of the board, so far to the right of its middle and so far up from the floor: its place on the screen (before it is divided by the last).
    const see = (a: number, b: number): number[] => { const p: V3 = [a, up[1] * b, up[2] * b]; return [0, 1, 2, 3].map((q) => m[q]! * p[0] + m[4 + q]! * p[1] + m[8 + q]! * p[2] + m[12 + q]!); };
    for (const [a, b, t] of [[w / 2 - r, h - r, 0], [r - w / 2, h - r, 1], [r - w / 2, r, 2], [w / 2 - r, r, 3]] as V3[]) for (let i = 0; i <= 8; i++) { const g = (t + i / 8) * PI / 2, c = see(a + Math.cos(g) * r, b + Math.sin(g) * r); P.push(c[0]! / c[3]!, c[1]! / c[3]!, c[2]! / c[3]!, 0, 0, 0, 0, 0); const n = P.length / 8 - 1; if (n > 1) ix.push(0, n - 1, n); }
    card.shape = { v: P, ix, lathe: 0 };
    // The same as a transform of the element, from its own top left corner: how a pixel to the right, a pixel down, and the corner itself are seen.
    const o = see(-w / 2, h), a = see(-w / 2 + 1 / s, h).map((v, q) => v - o[q]!), b = see(-w / 2, h - 1 / s).map((v, q) => v - o[q]!);
    const on = (c: number[]): [number, number, number] => [(c[0]! + c[3]!) * W / 2 - x * c[3]!, (c[3]! - c[1]!) * H / 2 - y * c[3]!, c[3]!], A = on(a), B = on(b), O = on(o), q = O[2];
    el.style.transformOrigin = '0 0'; el.style.transform = `matrix3d(${[A[0], A[1], 0, A[2], B[0], B[1], 0, B[2], 0, 0, q, 0, O[0], O[1], 0, O[2]].map((v) => (v / q).toFixed(8)).join(',')})`;
  }
  /** The eye, a little to one side or the other: the room has depth, and it is never quite still. */
  function aim(): void {
    const { F, cx, cy } = cam, { D, z } = round ? { D: cam.D, z: 0 } : eyeAt(cam, tilt), n = 1, r = 24, from: V3 = [Math.sin(sway) * Math.cos(tilt) * D, Math.sin(tilt) * D, Math.cos(sway) * Math.cos(tilt) * D], eye: V3 = [from[0], from[1], from[2] + z];
    const f = V.norm([-from[0], -from[1], -from[2]]), a = V.norm(V.cross(f, [0, 1, 0])), b = V.cross(a, f), c = Math.cos(roll), q = Math.sin(roll), s = [0, 1, 2].map((i) => a[i]! * c + b[i]! * q) as V3, u = V.cross(s, f);
    const view = [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -V.dot(s, eye), -V.dot(u, eye), V.dot(f, eye), 1];
    cam = { ...cam, eye, f, s, u, vp: V.mul([2 * F / W, 0, 0, 0, 0, 2 * F / H, 0, 0, 1 - 2 * cx / W, 2 * cy / H - 1, -(r + n) / (r - n), -1, 0, 0, -2 * r * n / (r - n), 0], view) };
  }
  /** A point of the screen, on the sheet that faces the eye at a depth of k. */
  const lift = (x: number, y: number, k: number): V3 => { const { eye, f, s, u, F, D, cx, cy } = cam, a = (x - cx) / F * D * k, b = -(y - cy) / F * D * k, at = (i: 0 | 1 | 2): number => eye[i] + f[i] * D * k + s[i] * a + u[i] * b; return [at(0), at(1), at(2)]; };
  /** Its place on the ring: d is how many steps it is from the front. */
  const slot = (d: number): Spot => (round ? { ...placed(d), fog: .10 * (1 - Math.cos(d / N * 2 * PI)), k: 1, there: 1, open: opened(d) } : spot(d, cam));

  /* ---------- the name ---------- */
  let now: Place = { x: 0, y: 0, s: 1 };
  function put(p: Place): void { now = p; if (!round) name.style.transform = `translate(${p.x}px,${p.y}px) scale(${p.s})`; }
  /** From its own place (0) to the header's (1). */
  const mark = (k: number): void => { const a = cam.rest, b = cam.top; put({ s: Math.exp(mix(Math.log(a.s), Math.log(b.s), inout(k * 1.12))), x: mix(a.x, b.x, inout((k - .14) / .86)), y: mix(a.y, b.y, inout(k * 1.2)) }); };
  /** The arc of the name as it is now on the screen, in the room. */
  const nameArc = (): V3[] => { const { s, x, y } = now, cx = x + (ARC.x - BOX.x) * s, cy = y + (ARC.y - BOX.y) * s; return ARCS.map(([a, b]) => lift(cx + a * ARC.r * s, cy - b * ARC.r * s, .98)); };
  const say = (k: number): void => { title.style.opacity = String(k); title.style.transform = k < 1 ? `translateY(${(1 - k) * 12}px)` : ''; };

  /* ---------- the picture ---------- */
  function draw(): void {
    if (!S) return;
    if (round) stand(round);
    const dark = document.documentElement.dataset.look !== 'light', ink: V3 = dark ? [.949, .949, .937] : [.086, .086, .078], things: Thing[] = [], drawn: { P: V3[]; z: number; w: number; a: number; alone: boolean }[] = [];
    for (const it of items) {
      const st = it.state(); if (!st) continue;
      if (it.real < 1) { st.made *= sm(seg(it.real, .25, 1)); st.line = Math.max(st.line, 1 - sm(seg(it.real, .45, 1))); }
      const f = it.float, d = near(it.i - pos - f.slip), p = slot(d); st.made *= p.there; st.line *= p.there;
      const o = it.o, k = o.size ?? 1, act = (it.play === null ? st.act : st.act * foldOf(it.play)) * (order[it.i] === 'fan' ? p.open : 1), on = o.lampAt ? sm(cl(act * 1.4 - .2)) : 0;
      const M = V.mul(V.at(p.x, f.up, p.z), V.size(p.k)), R = V.all(V.rz(-(o.lean ?? 0) - f.leanX), V.rx(f.leanZ), V.ry(o.face + p.turn), V.size(it.w * k, it.h * k, it.w * k));
      if (st.made > .004) things.push({ at: it.i, M, R, fog: p.fog * (1 - st.line * .5), made: st.made, foot: o.foot, glow: on, lamp: o.lampAt ? [...o.lampAt, on * 2.2] : null, warm: o.warm, /* Whole behind the card, only its light on the floor is seen. */ parts: round && Math.abs(d) >= HIDDEN ? [] : o.parts(it.look, { now: new Date(), act: o.lampAt ? on : act, grow: st.grow, t: it.t }) });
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
    S.draw({ vp: cam.vp, eye: cam.eye, dark: dark ? 1 : 0, floor: lin(dark ? '#111112' : '#f6f6f4'), things, lines, taps: GRADES[grade]!.taps, ...(water ? { water } : {}), ...(card ? { card } : {}) });
  }

  /* ---------- time ---------- */
  /** The page as it stands once the ring is whole. */
  function set(): void { live = true; T = whenSet; for (const it of items) { it.make(it.look); it.age = 9; } mark(S ? 1 : 0); say(1); }
  const front = (n: number): Objet | undefined => items[((n % N) + N) % N];
  /** To the nth of them. By itself, the one that comes to the front goes back to a line on the way and is made again; brought there by hand it only comes, and so it does round a card. */
  function turnTo(n: number, hand = true): void { if (hand) due ||= n !== goal; else { const it = front(n); if (it && it.fade < 0 && !round) it.fade = 0; } was = pos; goal = n; stepAt = heldAt = T; spin.held(pos); }
  function tick(dt: number): void {
    const t0 = T; T += dt; clock += dt;
    if (to) { const k = Math.min(1, dt * 9), n = { F: mix(cam.F, to.F, k), cy: mix(cam.cy, to.cy, k), step: mix(cam.step, to.step, k) }, there = Math.abs(n.cy - to.cy) < .5; cam = { ...cam, ...(there ? to : n) }; if (there) to = null; dirty = true; }
    // Whoever goes along looks a little ahead, leans into it, and comes to rest after it does.
    const at = (k: 'side' | 'up' | 'high', q: number): void => { const n = `${k}To` as const; look[k] += (look[n] - look[k]) * Math.min(1, dt * q); };
    at('side', 3); at('up', 3); at('high', round && !drag ? 4 : 11); look.ahead += (Math.max(-1, Math.min(1, (pos - went) / Math.max(dt, .001) / 2)) - look.ahead) * Math.min(1, dt * 3.2);
    const rests = GRADES[grade]!.rests; drift += ((rests ? 0 : 1) - drift) * Math.min(1, dt * 2);
    sway = Math.sin(clock * .42) * drift * (round ? .012 : .022) + look.side * (round ? .04 : .07) + look.ahead * (round ? .07 : .05); if (round) sway = Math.max(-EYE.side, Math.min(EYE.side, sway)); roll = round ? 0 : look.ahead * -.012;
    tilt = Math.max(least, Math.min(most, cam.tilt + look.high + (calm ? 0 : -look.up * (round ? .04 : .08) + Math.sin(clock * .31) * drift * .006))); aim();
    flow(dt); went = pos;
    for (const it of items) {
      if (it.age >= 0) it.age += dt * (!live && it.age < 1.2 ? it.pace : 1);
      if (it.fade >= 0) it.fade += dt;
      if (it.play !== null) { it.play += dt / 1.5; if (it.play >= 1) it.play = null; }
      if (!rest) it.t += dt;
      // Round a card each stays what it is for as long as it is seen, and has its next stone or metal while the card hides it.
      if (live && round) { const far = Math.abs(near(it.i - pos)); if (far > 2.2 && !it.anew) { it.make(); it.age = 9; it.anew = true; } else if (far < 1) it.anew = false; }
      // In the rows, while it goes from one to the other in the dark at their ends.
      if (live && !round) { const back = far(it.i - pos); if (it.back !== null && back !== it.back) { it.make(); it.age = 9; } it.back = back; }
      // The one at the front first, then the others, further and further round.
      if (T - madeAt > Math.abs(near(it.i - pos)) * .16) it.real = cl(it.real + (asMade ? dt / .9 : -dt / .7));
    }
    if (!live) {
      const k = from ? ease(T / NAME_COMES) : 1;
      if (from && k < 1) put({ s: mix(from.s, cam.rest.s, k), x: mix(from.x, cam.rest.x, k), y: mix(from.y, cam.rest.y, k) }); else mark(seg(T, NAME_GOES, SET - .16));
      beats.forEach((b, n) => { const it = items[b.i]; if (t0 >= b.at || T < b.at || !it) return; it.make(it.look); it.pace = b.pace; it.start = nameArc(); onCue(b.i ? n as Cue : 'home', b.i ? .7 : .8); });
      if (!round) say(out(seg(T, SET - .42, SET + .30)));
      if (T >= whenSet + .32) { live = true; mark(1); say(1); }
      return;
    }
    if (!drag && !calm && !spin.on && T - heldAt > HOLD * (GRADES[grade]!.rests ? 2 : 1)) turnTo(goal + 1, false);
    if (spin.on && !drag?.moved) {
      const end = spin.tick(dt); pos = spin.at; heldAt = T;
      if (spin.to !== null && spin.to !== goal) { goal = spin.to; due = true; }
      if (end) { was = pos = goal; stepAt = T - step; }
    } else if (!drag?.moved) { const at = mix(was, goal, heavy((T - stepAt) / step)); goes = dt > 0 ? (at - pos) / dt : 0; pos = at; }
    if (due && !drag && Math.abs(pos - goal) < .3) { due = false; if (!round) onCue(`b${bar++ % 6}` as Cue, .62); }
    for (const it of items) if (it.fade >= step * .4) { it.make(); it.age = .24; if (it === front(goal)) onCue(`b${bar++ % 6}` as Cue, .62); }
  }

  /* ---------- the water ---------- */
  /** The one of them that is seen at a point of the screen; of two, the nearer. */
  function seen(x: number, y: number): Objet | null {
    let best: { it: Objet; z: number } | null = null;
    for (const it of items) {
      if (it.age < 0) continue;
      const p = slot(near(it.i - pos)), m = cam.vp, c: V3 = [p.x, it.o.h * .5 * p.k, p.z], at = (r: number): number => m[r]! * c[0] + m[4 + r]! * c[1] + m[8 + r]! * c[2] + m[12 + r]!, w = at(3);
      if (Math.hypot(x - (at(0) / w * .5 + .5) * W, y - (.5 - at(1) / w * .5) * H) < cam.F / w * .62 * p.k && (!best || p.z > best.z)) best = { it, z: p.z };
    }
    return best?.it ?? null;
  }
  /** The card as it is seen now is there. */
  const onCard = (x: number, y: number): boolean => { const v = card?.shape.v ?? [], P: [number, number][] = []; for (let i = 0; i < v.length; i += 8) P.push([v[i]!, v[i + 1]!]); return P.length > 2 && within([x / W * 2 - 1, 1 - y / H * 2], P); };
  /** Where that is on the floor: of one of them, its foot; of the card, the floor before it; above the floor's far end, that end, and less and less (`k`). */
  function floor(x: number, y: number): { x: number; z: number; k: number } {
    const { eye, F, D, cx } = cam, it = seen(x, y);
    if (it) { const p = slot(near(it.i - pos)); return { x: p.x, z: p.z + .12, k: 1 }; }
    if (onCard(x, y)) return { x: (x - cx) / F * D, z: .25, k: .6 };
    const end = round ? -STAND.Z : -cam.deep, q = lift(x, y, 1), dy = q[1] - eye[1], t = dy < -1e-3 ? -eye[1] / dy : 1e9, z = eye[2] + (q[2] - eye[2]) * t;
    if (z > end && t < 1e8) return { x: eye[0] + (q[0] - eye[0]) * t, z, k: 1 };
    // How far off that end is, and where it is seen.
    const off = Math.cos(tilt) * (eye[2] - end) + Math.sin(tilt) * eye[1], line = cam.cy - (Math.sin(tilt) * ((round ? 0 : eyeAt(cam, tilt).z) - end)) / off * F;
    return { x: (x - cx) / F * off, z: end, k: Math.exp(-Math.max(0, line - y) / (H * .35)) };
  }
  /** The hand goes through the water, the ring goes with it, and each of them is carried by what comes to it; as they go, they stir it too. */
  function flow(dt: number): void {
    if (!water || dt <= 0) return;
    const turns = N / (2 * PI), /** Where nothing is drawn at rest, only a hand stirs the water, and it is soon still again: it would never rest while the ring goes by itself. */ stirs = !live || !GRADES[grade]!.rests;
    // The floor goes by with all that stands on it.
    if (!round) water.slide(-(pos - went) * cam.step);
    /** So fast over the floor at a place of it is so many steps of the ring a second. */
    const steps = (x: number, z: number, vx: number, vz: number): [number, number] => { if (!round) return [-vx / cam.step, 1]; const { R, Z } = STAND, p = x / R, q = z / Z, far = Math.hypot(p, q), r = Math.max(.7, far); return [-(vx / R * q - vz / Z * p) / (r * r) * turns, far]; };
    let by: { x: number; z: number; vx: number; vz: number; k: number } | null = null;
    if (hand && (hand.dx || hand.dy)) {
      const to = floor(hand.x, hand.y), { eye, f, F } = cam, off = V.dot(V.sub([to.x, 0, to.z], eye), f) / F, most = 7, vx = hand.dx * off / dt, vz = hand.dy * off / Math.max(.5, Math.sin(tilt)) / dt, over = Math.max(1, Math.hypot(vx, vz) / most);
      hand.dx = hand.dy = 0; by = { ...to, vx: vx / over, vz: vz / over };
      water.wake(by.x - by.vx * dt, by.z - by.vz * dt, by.x, by.z, dt, .12, by.k * .5);
      const [speed, far] = steps(by.x, by.z, by.vx, by.vz);
      // Only a sweep takes them along, and none that goes by under them, where the words are.
      if (live && !drag && Math.abs(speed) > .5 && hand.y < cam.cy + 24) { if (!spin.on) spin.held(pos, goes, T - stepAt < step ? goal : null); spin.take(speed, 2.6 * by.k * Math.exp(-(((far - 1) / .7) ** 2)), dt); }
    }
    for (const it of items) {
      if (it.age < 0) { it.stood = null; continue; }
      const fl = it.float, d = near(it.i - pos - fl.slip), p = slot(d), n = slot(d - .02), l = Math.hypot(n.x - p.x, n.z - p.z) || 1, [sx, sz, h] = water.here(p.x, p.z);
      if (by) { const g = Math.exp(-((by.x - p.x) ** 2 + (by.z - p.z) ** 2) / .3) * by.k; if (g > .02) fl.push(steps(p.x, p.z, by.vx, by.vz)[0], by.vx * .16, by.vz * .16, 9 * g, dt); }
      fl.tick(dt, sx, sz, h, -(sx * (n.x - p.x) + sz * (n.z - p.z)) / l * 14);
      // What it stirs is its going over the floor; along the rows it is the floor that goes by, and only its being pushed is seen there.
      if (round) { if (stirs && it.stood) water.wake(it.stood.x, it.stood.z, p.x, p.z, dt, Math.max(.13, it.o.foot * .5), .16); }
      else if (stirs && it.stood) water.wake(p.x + (fl.slip - it.stood.x) * cam.step, p.z, p.x, p.z, dt, Math.max(.13, it.o.foot * .5), .16);
      // One that has just been made comes to stand in it.
      if (stirs && it.age >= .5 && it.age - dt < .5 && it.fade < 0) water.drop(p.x, p.z, Math.max(.16, it.o.foot * .8), .5);
      it.stood = round ? { x: p.x, z: p.z } : { x: fl.slip, z: 0 };
    }
    water.tick(dt, stirs ? 1 : 2);
  }

  /* ---------- by hand ---------- */
  /** So many points of the screen are one step: along the rows, what is at the front stays under the finger. */
  const reach = (): number => (!round ? cam.step * cam.F / cam.D : wide ? 420 : 210);
  const raise = (v: number): void => { look.highTo = Math.max(least, Math.min(most, cam.tilt + v)) - cam.tilt; };
  const down = (e: PointerEvent): void => {
    if (round ? !S : !live || calm || !S) return;
    drag = { x: e.clientX, y: e.clientY, at: pos, high: look.highTo, id: e.pointerId, moved: false, v: 0, t: e.timeStamp, far: 0 }; canvas.setPointerCapture(e.pointerId);
    if (spin.on) spin.v *= .3;
    hand = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: e.timeStamp };
    if (water) { const p = floor(e.clientX, e.clientY); water.drop(p.x, p.z, .13, 1.7 * p.k); }
  };
  const move = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') { look.sideTo = e.clientX / W * 2 - 1; look.upTo = e.clientY / H * 2 - 1; }
    const mine = drag?.id === e.pointerId;
    // A mouse stirs wherever it goes; a finger, where it is down.
    if (e.pointerType === 'mouse' || mine) {
      const on = hand && e.timeStamp - hand.t < 200 ? hand : { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      hand = { x: e.clientX, y: e.clientY, dx: on.dx + e.clientX - on.x, dy: on.dy + e.clientY - on.y, t: e.timeStamp };
      if (drag) drag.far += Math.hypot(e.clientX - on.x, e.clientY - on.y);
    }
    if (!drag || !mine) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6 && !drag.moved) { drag.moved = true; drag.at = pos + dx / reach(); }
    if (!drag.moved) return;
    // Pulled down, they are seen from higher up; pushed up, from the floor. It stays where the hand leaves it.
    raise(drag.high + dy * 1.1 / Math.min(H, 700));
    const to = drag.at - dx / reach(), dt = Math.max(1, e.timeStamp - drag.t) / 1000, k = Math.min(1, dt / .05);
    drag.v += ((to - pos) / dt - drag.v) * k; drag.t = e.timeStamp; pos = to;
  };
  const drop = (e: PointerEvent): void => {
    if (!drag || e.pointerId !== drag.id) return;
    const g = drag; drag = null;
    // The card is made to be seen from where the eye was.
    if (round) look.highTo = 0;
    if (e.pointerType !== 'mouse') hand = null;
    if (g.moved) {
      // Let go while it goes, it goes on by itself; held still first, or pulled up or down much more than aside, to the next or back.
      const v = e.timeStamp - g.t < 80 && Math.abs(e.clientY - g.y) < 2 * Math.abs(e.clientX - g.x) ? g.v : 0;
      spin.loose(pos, v, Math.abs(v) > .3 ? null : Math.abs(pos - g.at) > .18 ? (pos > g.at ? Math.ceil(pos - .18) : Math.floor(pos + .18)) : Math.round(g.at)); return;
    }
    // One that only stirred the water touched nothing.
    if (e.type === 'pointercancel' || g.far > 12) return;
    const it = seen(e.clientX, e.clientY);
    if (!it) { if (onCard(e.clientX, e.clientY)) onRound?.(); return; }
    const d = Math.round(near(it.i - pos)); heldAt = T;
    if (d) turnTo(Math.round(pos + near(it.i - pos))); else if (it.play === null && it.age > 2) { it.play = 0; onCue(2, .5); }
  };
  const key = (e: KeyboardEvent): void => {
    const up = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
    if (up && live && S) { raise(look.highTo + up * .14); if (calm) { look.high = look.highTo; tilt = cam.tilt + look.high; aim(); dirty = true; } return; }
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!live || !d || !S) return; turnTo((spin.on ? Math.round(pos) : goal) + d); if (calm) { pos = was = goal; const it = front(goal); if (it) { it.make(); it.age = 9; } dirty = true; }
  };

  /* ---------- the frames ---------- */
  let raf = 0, last = 0, warm = 0, odd = false, keep = pace();
  function frame(n: number): void {
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = n; return; }
    if (warm < 2) {
      // Everything is drawn twice, small and unseen, before the first moment counts: the first has its light worked out, the second says how long this machine takes for one.
      canvas.style.opacity = '0';
      const ages = items.map((it) => it.age);
      if (!live) for (const it of items) it.age = 9;
      const took = S?.time(draw) ?? 0;
      if (warm++) { grade = calm ? 0 : gradeFor(took * WHOLE); keep = pace(grade); size(); }
      if (!live) items.forEach((it, i) => { it.age = ages[i]!; });
      return;
    }
    if (!last) { last = n; canvas.style.opacity = ''; onReady(); }
    const late = n - last, dt = Math.min(.1, late / 1000); last = n;
    if (made() !== asMade) { asMade = !asMade; madeAt = T; dirty = true; if (calm) for (const it of items) it.real = asMade ? 1 : 0; }
    if (calm && live) { if (dirty) { draw(); dirty = false; } return; }
    tick(dt);
    // At rest, every other frame is enough; in the last grade none is, but for one, a sharp one.
    const rests = GRADES[grade]!.rests, on = (k: 'side' | 'up' | 'high'): number => Math.abs(look[`${k}To`] - look[k]);
    const busy = Boolean(drag) || !live || spin.on || (water && !water.still) || items.some((it) => !it.float.still) || T - madeAt < MADE_S
      || (rests ? T - stepAt < step || items.some((it) => it.fade >= 0 || it.play !== null || it.age < WHOLE_S) || on('side') + on('up') + on('high') + Math.abs(look.ahead) + drift > .02 : T - stepAt < 3);
    if (rests && !busy) { if (rest && !dirty) return; if (!rest) { rest = true; size(); } }
    else {
      odd = !odd;
      if (!busy && odd && !dirty) return;
      if (busy && late > 0) { const g = keep(late); if (g !== grade) { grade = g; size(); } }
      if (rest) { rest = false; size(); }
    }
    draw(); dirty = false;
  }
  const fit = (): void => { size(); if (live) mark(S ? 1 : 0); };
  /** The graphics are gone (the system took them): the page stands without its ring. */
  const lost = (): void => { S = null; canvas.hidden = true; set(); };
  const tone = new MutationObserver(() => { dirty = true; });
  tone.observe(document.documentElement, { attributeFilter: ['data-look'] });
  const fits = new ResizeObserver(fit); fits.observe(page); fits.observe(copy);
  const at: [EventTarget, string, (e: never) => void][] = [[canvas, 'pointerdown', down], [window, 'pointermove', move], [canvas, 'pointerup', drop], [canvas, 'pointercancel', drop], [page, 'keydown', key], [canvas, 'webglcontextlost', lost]];
  for (const [t, k, f] of at) t.addEventListener(k, f as (e: Event) => void);

  for (const it of items) it.real = asMade ? 1 : 0;
  size();
  if (round) for (const it of items) if (!beats.some((b) => b.i === it.i)) { it.make(it.look); it.age = 9; }
  if (whole || calm || !S) set(); else { if (from) put(from); else mark(0); say(round ? 1 : 0); }
  raf = requestAnimationFrame(frame);
  return { isWhole: () => live, /** No more frames: what is seen stays as it is while the page goes. */ still: () => cancelAnimationFrame(raf), stop: () => { cancelAnimationFrame(raf); tone.disconnect(); fits.disconnect(); for (const [t, k, f] of at) t.removeEventListener(k, f as (e: Event) => void); const s = S; S = null; s?.end(); } };
}
