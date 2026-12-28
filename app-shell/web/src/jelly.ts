/*
 * The chewy press: held, a part grows; dragged, it comes along; let go, it springs past its place and lies still. Four values
 * (width and height as scales, the shift as x and y) on one spring each. A new target keeps the speed they have, so a press
 * taken back mid-way turns without a jump.
 */
export const STIFFNESS = 420, DAMPING = 15;
/** [scale x, scale y, shift x px, shift y px] */
export type Shape = [number, number, number, number];
export const REST: Shape = [1, 1, 0, 0];

const within = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
/** Where a part of w by h stands with a finger on it that has moved by x, y. */
export function held(x: number, y: number, w: number, h: number): Shape {
  const a = Math.min(1, Math.abs(x) / 60), b = Math.min(1, Math.abs(y) / 60), g = 18 / Math.max(40, w), u = 12 / Math.max(40, h);
  return [1 + g + a * 0.16 - b * 0.07, 1 - u * 0.5 + b * 0.16 - a * 0.07, within(x * 0.3, 22), within(y * 0.3, 22)];
}

export interface Clock { reduced: () => boolean; now: () => number; frame: (f: (t: number) => void) => void }
const BROWSER: Clock = {
  reduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  now: () => performance.now(),
  frame: (f) => { requestAnimationFrame(f); },
};

export class Jelly {
  private at: Shape = [...REST];
  private speed: Shape = [0, 0, 0, 0];
  private target: Shape = [...REST];
  private running = false;
  constructor(private readonly apply: (s: Shape) => void, private readonly clock: Clock = BROWSER) {}

  to(target: Shape): void {
    this.target = target;
    if (this.clock.reduced()) { this.at = [...target]; this.speed = [0, 0, 0, 0]; this.apply(this.at); return; }
    if (this.running) return;
    this.running = true;
    let last = this.clock.now();
    const step = (now: number): void => {
      // A late frame is walked in steps of 8 ms at most, and never more than 34 ms of it.
      let dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      while (dt > 0) {
        const h = Math.min(0.008, dt);
        dt -= h;
        for (let i = 0; i < 4; i++) { this.speed[i]! += (-STIFFNESS * (this.at[i]! - this.target[i]!) - DAMPING * this.speed[i]!) * h; this.at[i]! += this.speed[i]! * h; }
      }
      const still = this.at.every((v, i) => { const near = i < 2 ? 0.002 : 0.1; return Math.abs(v - this.target[i]!) <= near && Math.abs(this.speed[i]!) <= near * 10; });
      if (still) { this.at = [...this.target]; this.speed = [0, 0, 0, 0]; }
      this.apply(this.at);
      if (still) this.running = false;
      else this.clock.frame(step);
    };
    this.clock.frame(step);
  }
  free(): void { this.to([...REST]); }
}

/** A part that gives under the finger and comes along when dragged: given to React as its ref. */
export function jellied(el: HTMLElement | null): (() => void) | void {
  if (!el) return;
  const j = new Jelly(([a, b, x, y]) => { el.style.transform = a === 1 && b === 1 && !x && !y ? '' : `translate(${x}px,${y}px) scale(${a},${b})`; });
  let at: [number, number] | null = null;
  const down = (e: PointerEvent): void => { at = [e.clientX, e.clientY]; j.to(held(0, 0, el.offsetWidth, el.offsetHeight)); };
  const move = (e: PointerEvent): void => { if (at && e.buttons) j.to(held(e.clientX - at[0], e.clientY - at[1], el.offsetWidth, el.offsetHeight)); };
  const up = (): void => { if (at) { at = null; j.free(); } };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, up);
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.removeEventListener(n, up); };
}
