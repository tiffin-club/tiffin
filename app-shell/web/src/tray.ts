import { SPRINGS, type Spring, way } from './motion.js';

/*
 * A tray drawn out of the button that opens it, in numbers alone. Its glass is a piece of the tray as large as the button and lies on it;
 * it rises to the tray's near edge, widens, and grows tall, each a spring a little after the last. The glass and the words are cut to the
 * same piece, so nothing in it is stretched. Put away, the same way is gone back.
 */
export interface Rect { x: number; y: number; w: number; h: number }
export const TRAY = { ms: SPRINGS.tray.ms, back: 220, rise: 1.25, side: 50, tall: 100, round: 28, steps: 26 };
export interface TrayKeys { box: { transform: string }[]; glass: { inset: string }[]; words: { clipPath: string }[] }
/** From button `b` to tray `t`, in even steps. A tray under its button (a wide screen) goes the same way, down. */
export function trayKeys(t: Rect, b: Rect): TrayKeys {
  const w = way(0, 1, SPRINGS.tray as Spring), at = (ms: number): number => Math.min(1, w.at(ms)), under = b.y < t.y, keys: TrayKeys = { box: [], glass: [], words: [] };
  const mid = b.x + b.w / 2 - t.x, half = b.w / 2, off = under ? b.y - t.y : b.y + b.h - t.y - t.h, px = (v: number): string => `${v.toFixed(1)}px`;
  for (let i = 0; i <= TRAY.steps; i++) {
    const ms = i / TRAY.steps * TRAY.ms, end = i === TRAY.steps, up = end ? 1 : at(ms * TRAY.rise), out = end ? 1 : at(ms - TRAY.side), tall = end ? 1 : at(ms - TRAY.tall);
    const far = (t.h - b.h) * (1 - tall), inset = [under ? 0 : far, (t.w - mid - half) * (1 - out), under ? far : 0, (mid - half) * (1 - out)].map(px).join(' ');
    keys.box.push({ transform: `translateY(${px(off * (1 - up))})` }); keys.glass.push({ inset }); keys.words.push({ clipPath: `inset(${inset} round ${TRAY.round}px)` });
  }
  return keys;
}
