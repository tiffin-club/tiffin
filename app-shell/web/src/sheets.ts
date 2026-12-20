/*
 * Mine on one screen (owner 2026-12-20, plan item 5: "마인 현재 너무 중구난방 … 너무 계속 스크롤"): the covers come in
 * sheets of a few, each sheet exactly the screen, and the sheets lie side by side, so Mine never scrolls down. DOM-free.
 */
export const PER_SHEET = 6;

export function sheetsOf<T>(items: readonly T[], per = PER_SHEET): T[][] {
  const n = Math.max(1, Math.floor(per)), out: T[][] = [];
  for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
  return out;
}
