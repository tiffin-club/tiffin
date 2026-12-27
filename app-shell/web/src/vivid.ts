/*
 * The colour a work is remembered by: the clearest one in its picture, which is often not the one its page stands on. It comes up from the
 * foot while words are said to the work (AskLine.tsx), as far from the middle as words on it need to be read (useVivid in Waves.tsx reads the picture).
 */
const hexOf = (rgb: readonly number[]): string => '#' + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
/** The clearest colour of these pixels, by how much of it there is and how strong it is. None where all of them are grey. */
export function vividOf(px: ArrayLike<number>): string | null {
  const bins = new Map<number, [number, number, number, number, number]>();
  for (let i = 0; i + 3 < px.length; i += 4) {
    const r = px[i]!, g = px[i + 1]!, b = px[i + 2]!, strong = Math.max(r, g, b) - Math.min(r, g, b);
    if (px[i + 3]! < 200 || strong < 48) continue;
    const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5), e = bins.get(k) ?? [0, 0, 0, 0, 0];
    e[0] += r; e[1] += g; e[2] += b; e[3]++; e[4] += strong * strong; bins.set(k, e);
  }
  const best = [...bins.values()].filter((e) => e[3] * 4 >= px.length * .03).sort((a, b) => b[4] - a[4])[0];
  return best ? hexOf([best[0] / best[3], best[1] / best[3], best[2] / best[3]]) : null;
}

const lit = (rgb: readonly number[]): number => { const [r, g, b] = rgb.map((v) => (v / 255 <= .03928 ? v / 255 / 12.92 : ((v / 255 + .055) / 1.055) ** 2.4)) as [number, number, number]; return .2126 * r + .7152 * g + .0722 * b; };
/** The same colour, lighter or darker by as little as it takes for the ink on it (badge.ts inkOn) to stand 7 to 1. */
export function groundOf(hex: string): string {
  let rgb = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16)); if (rgb.some(Number.isNaN)) return hex;
  const up = lit(rgb) > .179;
  for (let i = 0; i < 40 && (up ? lit(rgb) < .38 : lit(rgb) > .1); i++) rgb = rgb.map((v) => (up ? v + (255 - v) * .04 : v * .96));
  return hexOf(rgb);
}
