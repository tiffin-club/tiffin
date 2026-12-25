/** What the camera and the microphone are to the relay (phone.ts), apart from the browser that has them (senses.ts). */
type Track = { stop(): void; addEventListener(type: string, f: () => void): void; removeEventListener(type: string, f: () => void): void };
export type Stream = { getTracks(): Track[] };
export type Picture = { close(): void };
export interface Senses {
  /** The pictures of a camera: the next once there is one, null where it has ended. */
  eyeOf(stream: Stream): { next(): Promise<Picture | null>; close(): void };
  ear(): { open(stream: Stream, give: (h: Heard) => void): void; close(): void };
}

export const BANDS = 32, HEARD_MS = 50, LOW_HZ = 60, HIGH_HZ = 8000;
export interface Heard { /** 0 to 1. */ level: number; /** Low to high, evenly by ear, each 0 to 1. */ bands: number[] }
/** `bins` are a spectrum's loudness from 0 to `top` Hz, each 0 to 255; `wave` is the sound itself, each -1 to 1. */
export function heardOf(bins: Uint8Array, top: number, wave: Float32Array): Heard {
  const at = (i: number): number => LOW_HZ * (HIGH_HZ / LOW_HZ) ** (i / BANDS), two = (x: number): number => Math.round(Math.min(1, x) * 100) / 100;
  const bands = Array.from({ length: BANDS }, (_, i) => {
    const from = Math.min(bins.length - 1, Math.floor(at(i) / top * bins.length)), to = Math.max(from + 1, Math.min(bins.length, Math.ceil(at(i + 1) / top * bins.length)));
    return two(Math.max(...bins.subarray(from, to)) / 255);
  });
  // A quiet room is about 0, a voice near the phone about half, a breath blown on it 1.
  const rms = Math.sqrt(wave.reduce((n, x) => n + x * x, 0) / (wave.length || 1));
  return { level: two(rms * 4), bands };
}
