/*
 * The floor the objets stand on is a sheet of still water, and this is all it knows: how high it stands at each of its points, and
 * how fast that changes. What goes through it or falls on it is told by `wake` and `drop`; the waves go out from there, over one
 * another and back from a card's foot, and are lost. The picture (draw.ts) reads how it slopes, and so does what stands in it (ring.ts).
 */
/** The part of the floor it covers: its middle, and how far to each side, in the room's own size. */
export interface Sheet { x: number; z: number; w: number; d: number }
/** Points across, and points deep. */
export const NX = 96, NZ = 80;
/** A slope nobody sees. */
export const FLAT = .005;
/** One step of time (s), how fast a long wave goes (the room's own size, a second), how much faster the short ones run ahead of it (so one touch makes many rings), what draws it all back to level, how soon a wave is lost. */
const STEP = 1 / 60, FAST = 1.35, AHEAD = .0045, LEVEL = 5, LOST = 1.25, /** How a touched place goes down and up (rad/s): as a wave as long as the touch is wide does. */ BEAT = 19, /** So coarse a grid takes the edge off a wave: what stirs it stirs it by so much more. */ KEEN = 1.25;

export class Water {
  /** Of each point: how it slopes to the right and to the front. */
  readonly slopes = new Float32Array(NX * NZ * 2);
  /** Nothing moves: there is nothing to draw. */
  still = true;
  private h = new Float32Array(NX * NZ);
  private v = new Float32Array(NX * NZ);
  private bend = new Float32Array(NX * NZ);
  /** How much of a wave is left after a step: less and less towards the edges, so that none comes back from there. */
  private keep = new Float32Array(NX * NZ);
  private wall = new Uint8Array(NX * NZ);
  private owed = 0;
  private falls: { x: number; z: number; r: number; force: number; age: number }[] = [];
  private cx: number;
  private cz: number;
  private mid: number;
  private ahead: number;
  constructor(readonly on: Sheet, /** Something stands on the floor that no wave goes through: from here to there across, at this depth. */ foot?: { from: number; to: number; z: number }) {
    this.mid = on.x; this.cx = 2 * on.w / NX; this.cz = 2 * on.d / NZ;
    // The shortest wave the points can hold is never taken further in a step than it goes: past that the water would tear itself up.
    const short = 4 / this.cx ** 2 + 4 / this.cz ** 2;
    this.ahead = Math.min(AHEAD, (3.6 / STEP ** 2 - FAST * FAST * short) / short ** 2);
    for (let j = 0, i = 0; j < NZ; j++) for (let k = 0; k < NX; k++, i++) {
      const e = Math.min(k, NX - 1 - k, j, NZ - 1 - j) / 11;
      this.keep[i] = Math.exp(-STEP * (LOST + (e < 1 ? 14 * (1 - e) ** 2 : 0)));
      const [x, z] = this.at(k, j);
      if (foot && x > foot.from && x < foot.to && Math.abs(z - foot.z) < this.cz) this.wall[i] = 1;
    }
  }
  private at(k: number, j: number): [number, number] { return [this.on.x - this.on.w + (k + .5) * this.cx, this.on.z - this.on.d + (j + .5) * this.cz]; }
  /** Adds to how fast the water rises round a point, by what `f` says of a place so far from it in its own radii. */
  private stir(x: number, z: number, r: number, f: (a: number, b: number, q: number) => number): void {
    const k0 = (x - this.on.x + this.on.w) / this.cx - .5, j0 = (z - this.on.z + this.on.d) / this.cz - .5, a = 2.6 * r / this.cx, b = 2.6 * r / this.cz;
    for (let j = Math.max(1, Math.ceil(j0 - b)); j <= Math.min(NZ - 2, j0 + b); j++) for (let k = Math.max(1, Math.ceil(k0 - a)); k <= Math.min(NX - 2, k0 + a); k++) {
      const p = (k - k0) * this.cx / r, q = (j - j0) * this.cz / r, s = p * p + q * q, i = j * NX + k;
      if (!this.wall[i]) this.v[i]! += KEEN * f(p, q, s) * Math.exp(-s);
    }
    this.still = false;
  }
  /** Something so wide went from there to here in so many seconds: the water heaps up before it and falls in behind. */
  wake(x0: number, z0: number, x1: number, z1: number, dt: number, r: number, force = 1): void {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz);
    if (l < 1e-5 || dt <= 0) return;
    // No more is moved than by something going twice as fast as the waves: beyond that it only skims.
    const speed = Math.min(l / dt, FAST * 2), n = Math.min(24, Math.ceil(l / (r * .6))), a = force * speed * dt * 14 / n, ux = dx / l, uz = dz / l;
    for (let i = 1; i <= n; i++) this.stir(x0 + dx * i / n, z0 + dz * i / n, r, (p, q) => a * (p * ux + q * uz));
  }
  /** Something touched it here: it goes down and up again a few times, less and less, as much up round about as down in the middle, and each time sends out a ring. */
  drop(x: number, z: number, r: number, force = 1): void { this.falls.push({ x, z, r, force, age: 0 }); this.still = false; }
  /** The floor goes by under whoever looks, so far to the right, and all that moves on it goes along. */
  slide(dx: number): void {
    if (this.still || !dx) return;
    this.on.x += dx; for (const f of this.falls) f.x += dx;
    const n = Math.round((this.on.x - this.mid) / this.cx);
    if (!n) return;
    this.on.x -= n * this.cx;
    for (const f of [this.h, this.v]) for (let j = 0; j < NZ; j++) {
      const a = j * NX, b = a + NX;
      if (Math.abs(n) >= NX) f.fill(0, a, b); else if (n > 0) { f.copyWithin(a + n, a, b - n); f.fill(0, a, a + n); } else { f.copyWithin(a, a - n, b); f.fill(0, b + n, b); }
    }
  }
  /** Time goes on; `soon`, how many times sooner than by itself a wave is lost. */
  tick(dt: number, soon = 1): void {
    if (this.still) return;
    const { h, v, bend, keep, wall, slopes, cx, cz } = this, ax = 1 / (cx * cx), az = 1 / (cz * cz), fast = FAST * FAST * STEP, ahead = this.ahead * STEP, level = LEVEL * STEP, held = Math.exp(-STEP * LOST * (soon - 1));
    for (this.owed = Math.min(this.owed + dt, STEP * 6); this.owed >= STEP; this.owed -= STEP) {
      for (const f of this.falls) { const a = f.force * BEAT * STEP * Math.cos(BEAT * f.age) * Math.exp(-3 * f.age); this.stir(f.x, f.z, f.r, (_p, _q, s) => -a * (1 - s)); f.age += STEP; }
      this.falls = this.falls.filter((f) => f.age < 1.3);
      for (let j = 1; j < NZ - 1; j++) for (let i = j * NX + 1, e = i + NX - 2; i < e; i++) {
        const c = 2 * h[i]!;
        bend[i] = (h[i - 1]! + h[i + 1]! - c) * ax + (h[i - NX]! + h[i + NX]! - c) * az;
      }
      for (let j = 1; j < NZ - 1; j++) for (let i = j * NX + 1, e = i + NX - 2; i < e; i++) {
        const c = bend[i]!, more = (bend[i - 1]! + bend[i + 1]! - 2 * c) * ax + (bend[i - NX]! + bend[i + NX]! - 2 * c) * az;
        v[i] = (v[i]! + c * fast - more * ahead - h[i]! * level) * keep[i]! * held;
      }
      for (let i = NX; i < h.length - NX; i++) if (wall[i]) v[i] = 0; else h[i]! += v[i]! * STEP;
    }
    // Between two steps it goes on as it went, so that it moves evenly on a screen that shows more pictures than there are steps, or a few fewer.
    const on = this.owed;
    let most = 0;
    for (let j = 1; j < NZ - 1; j++) for (let i = j * NX + 1, e = i + NX - 2; i < e; i++) {
      const sx = (h[i + 1]! - h[i - 1]! + (v[i + 1]! - v[i - 1]!) * on) / (2 * cx), sz = (h[i + NX]! - h[i - NX]! + (v[i + NX]! - v[i - NX]!) * on) / (2 * cz), s = sx * sx + sz * sz;
      slopes[i * 2] = sx; slopes[i * 2 + 1] = sz;
      if (s > most) most = s;
    }
    // Flatter than anyone can see: it is still water again.
    if (most < FLAT * FLAT && !this.falls.length) { h.fill(0); v.fill(0); slopes.fill(0); this.still = true; this.owed = 0; }
  }
  /** How it stands here: how it slopes to the right and to the front, and how high. */
  here(x: number, z: number): [number, number, number] {
    const u = (x - this.on.x + this.on.w) / this.cx - .5, q = (z - this.on.z + this.on.d) / this.cz - .5, k = Math.floor(u), j = Math.floor(q);
    if (this.still || k < 1 || j < 1 || k > NX - 3 || j > NZ - 3) return [0, 0, 0];
    const a = u - k, b = q - j, i = j * NX + k, mid = (f: Float32Array, n: number, o: number): number => (f[i * n + o]! * (1 - a) + f[(i + 1) * n + o]! * a) * (1 - b) + (f[(i + NX) * n + o]! * (1 - a) + f[(i + NX + 1) * n + o]! * a) * b;
    return [mid(this.slopes, 2, 0), mid(this.slopes, 2, 1), mid(this.h, 1, 0) + mid(this.v, 1, 0) * this.owed];
  }
}
