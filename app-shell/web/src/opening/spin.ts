/*
 * How the ring goes round when it is stirred. A hand going through the water takes the ring along, never faster than itself; left
 * alone the ring slows in the water, and comes to stand with one of them at the front. In steps of the ring, and steps a second.
 */
/** No faster than this: each of them can still be followed. */
export const MOST = 2;
/** Slower than this it goes to stand; a hand slower than `STRAY` only strays over it; how soon it slows, and how firmly it comes to stand at least. */
const SLOW = 1.1, STRAY = .42, LOST = 1.15, FIRM = 1.9;

export class Spin {
  /** How fast it goes. */
  v = 0;
  /** Where it goes to stand, once it is slow enough. */
  to: number | null = null;
  /** It goes by itself: nothing else says where the ring is. */
  on = false;
  private firm = 0;
  constructor(public at = 0) {}
  /** Something goes by at so many steps a second, and has so much hold of it, for `dt`. */
  take(speed: number, hold: number, dt: number): void {
    const k = 1 - Math.exp(-hold * dt), v = Math.max(-MOST, Math.min(MOST, speed));
    // It takes along and never holds back what already goes the same way faster.
    if (k < 1e-4 || Math.abs(v) < .02 || (v * this.v > 0 && Math.abs(v) < Math.abs(this.v))) return;
    this.v += (v - this.v) * k; this.on = true;
    // A slow hand leaves it on its way to where it was going.
    if (Math.abs(v) > STRAY) this.to = null;
    this.firm = 0;
  }
  /** Something else moves the ring: it is here, goes this fast, and to there, if anywhere. */
  held(at: number, v = 0, to: number | null = null): void { this.at = at; this.v = Math.max(-MOST, Math.min(MOST, v)); this.to = to; this.firm = 0; this.on = false; }
  /** Let go at this speed, from where it is; `to`, where it was going. */
  loose(at: number, v: number, to: number | null = null): void { this.held(at, v, to); this.on = true; }
  /** Time goes on. True as it comes to stand. */
  tick(dt: number): boolean {
    if (!this.on) return false;
    if (this.to === null && Math.abs(this.v) > SLOW) {
      const k = Math.exp(-LOST * dt);
      this.at += this.v * (1 - k) / LOST; this.v *= k;
      return false;
    }
    // The nearest to where it would stop by itself, and always on the way it goes.
    if (this.to === null) { const way = Math.abs(this.v) > .1 ? Math.sign(this.v) : 0; this.to = Math.round(this.at + this.v / LOST); if (way && (this.to - this.at) * way < .08) this.to += way; this.firm = 0; }
    // Just as firmly as brings it there without going past.
    const a = this.at - this.to, f = this.firm ||= Math.max(FIRM, a * this.v < 0 ? this.v / -a : 0), b = this.v + f * a, e = Math.exp(-f * dt);
    this.at = this.to + (a + b * dt) * e; this.v = (b - f * (a + b * dt)) * e;
    if (Math.abs(this.at - this.to) > .0015 || Math.abs(this.v) > .01) return false;
    this.held(this.to);
    return true;
  }
}

/** One of them, as it floats: how far it is pushed along its way (in steps), how far it leans to the right and to the front, how high it is lifted. None of it goes far: it is held to its place. */
export class Float {
  slip = 0; leanX = 0; leanZ = 0; up = 0;
  private vs = 0; private vx = 0; private vz = 0;
  constructor(/** How far over it leans at most. */ private most = LEAN) {}
  /** It is pushed: along its way at so many steps a second, over to the right and to the front, with so much hold. */
  push(speed: number, x: number, z: number, hold: number, dt: number): void {
    const k = 1 - Math.exp(-hold * dt);
    this.vs += (Math.max(-2.4, Math.min(2.4, speed)) - this.vs) * k; this.vx += x * k; this.vz += z * k;
  }
  /** The water under it slopes so to the right and to the front, stands so high, and carries it so along its way. */
  tick(dt: number, sx: number, sz: number, h: number, along: number): void {
    for (let left = Math.min(dt, .1); left > 1e-6; left -= 1 / 120) {
      const t = Math.min(left, 1 / 120);
      this.vs += (along - 26 * this.slip - 8.5 * this.vs) * t; this.vx += (-95 * (this.leanX + sx * .3) - 8 * this.vx) * t; this.vz += (-95 * (this.leanZ + sz * .3) - 8 * this.vz) * t;
      this.slip = within(this.slip + this.vs * t, SLIP); this.leanX += this.vx * t; this.leanZ += this.vz * t; this.up = within(this.up + (h * .5 - this.up) * Math.min(1, t * 14), .03);
      const over = Math.hypot(this.leanX, this.leanZ) / this.most;
      if (over > 1) { this.leanX /= over; this.leanZ /= over; }
    }
  }
  get still(): boolean { return Math.abs(this.slip) + Math.abs(this.leanX) + Math.abs(this.leanZ) + Math.abs(this.up) + Math.abs(this.vs) * .1 + Math.abs(this.vx) * .1 + Math.abs(this.vz) * .1 < .0012; }
}
/** As far as any of them is pushed out of its place (steps), and leans over, whichever way (rad); less beside a card, which it passes close by. */
export const SLIP = .2, LEAN = .07, LEAN_CARD = .02;
const within = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
