/*
 * How things move, in numbers alone: each spring by its stiffness and damping (mass 1), and where one is at any moment. What moves is
 * handed the whole way as keyframes, so it goes on while the page works; taken up again on the way, it goes on from where it is, at the speed it has.
 */
export interface Spring { stiffness: number; damping: number }
export const SPRINGS = {
  cube: { stiffness: 169, damping: 26, ms: 560 },
  sheet: { stiffness: 196, damping: 28, ms: 640 },
  tray: { stiffness: 225, damping: 24, ms: 520 },
  lens: { stiffness: 576, damping: 38.4, ms: 305 },
  lead: { stiffness: 1156, damping: 57.12, ms: 205 },
  trail: { stiffness: 324, damping: 30.24, ms: 390 },
} as const satisfies Record<string, Spring & { ms: number }>;

export interface Way { /** Where it is, ms after it set out. */ at: (ms: number) => number; /** How fast, a second. */ speed: (ms: number) => number }
/** From one place to another, setting out at a speed. One damped past its own weight is taken as just not going over. */
export function way(from: number, to: number, { stiffness, damping }: Spring, v0 = 0): Way {
  const w = Math.sqrt(stiffness), z = Math.min(damping / (2 * w), .9999), a = z * w, d = w * Math.sqrt(1 - z * z), x = from - to, b = (v0 + a * x) / d;
  return {
    at: (ms) => { const s = Math.max(0, ms) / 1000; return to + Math.exp(-a * s) * (x * Math.cos(d * s) + b * Math.sin(d * s)); },
    speed: (ms) => { const s = Math.max(0, ms) / 1000; return Math.exp(-a * s) * ((b * d - a * x) * Math.cos(d * s) - (x * d + a * b) * Math.sin(d * s)); },
  };
}
/** The way in steps a frame of 60 apart, the last where it was going. */
export const stepsOf = (w: Way, to: number, ms: number): number[] => { const n = Math.ceil(ms / (1000 / 60)); return Array.from({ length: n + 1 }, (_, i) => (i === n ? to : w.at(ms * i / n))); };
