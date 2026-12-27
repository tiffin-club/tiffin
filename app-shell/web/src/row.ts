/* What is heard, drawn as it comes (Waves.tsx): a row of dots while it is quiet, each a bar as high as the voice was, the newest at the right. */

/** How many stand in the row; how far apart, and how high the row is, in px. */
export const WAVES = 33, STEP = 6, TALL = 28;
/** The row for the last levels heard, 0 to 1, the oldest first; where there are fewer, the rest are dots. */
export const wavesOf = (levels: readonly number[]): string => Array.from({ length: WAVES }, (_, i) => {
  const v = levels[levels.length - WAVES + i] ?? 0, h = v < .06 ? 0 : Math.round(Math.min(1, v) * (TALL - 4)) / 2;
  return `M${i * STEP + STEP / 2} ${TALL / 2 - h}v${h * 2 || .01}`;
}).join('');
/** How long it has been heard, in minutes and seconds. */
export const clockOf = (ms: number): string => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
