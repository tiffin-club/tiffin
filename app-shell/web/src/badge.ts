import type { CSSProperties } from 'react';
/**
 * What a tiffin's disk shows (one initial each, C, G, H, could not be told apart as the pages grew): the first
 * two characters of its name, on the colour of its newest page, with the ink that reads on that colour.
 */
export const badgeOf = (name: string): string => [...name.trim()].slice(0, 2).map((c, i) => (i === 0 ? c.toUpperCase() : c)).join('');

/**
 * The badges of tiffins shown together, none the same as another's (owner 12-13: five disks read "Ti"; 성수동 and 성수동
 * 겨울 아침 were both 성수). Where two names start alike, each takes its first two words' initials; where that is not enough
 * either, its first character and its place among those that share it.
 */
export function badgesOf(names: string[]): string[] {
  const up = (c: string | undefined): string => (c ?? '').toUpperCase();
  const initials = (n: string): string => { const w = n.trim().split(/\s+/); return w.length > 1 ? up([...w[0]!][0]) + up([...w[1]!][0]) : badgeOf(n); };
  const clash = (xs: string[], i: number): boolean => xs.some((x, j) => j !== i && x === xs[i] && names[j] !== names[i]);
  let out = names.map(badgeOf);
  out = out.map((b, i) => (clash(out, i) ? initials(names[i]!) : b));
  const taken = new Set(out.filter((_, i) => !clash(out, i))), given = new Map<string, string>();
  return out.map((b, i) => {
    const name = names[i]!;
    if (!clash(out, i)) return b;
    if (!given.has(name)) { let n = 1; while (taken.has(up([...name.trim()][0]) + n)) n++; const c = up([...name.trim()][0]) + n; taken.add(c); given.set(name, c); }
    return given.get(name)!;
  });
}

/** Dark ink on a light colour, white on a dark one (WCAG relative luminance, the line where the two contrast equally). */
export function inkOn(hex: string): '#fff' | '#1c1c1e' {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#fff';
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1]!.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#1c1c1e' : '#fff';
}

/** A card's look: its page's picture behind the title under a dark fall where it has one, else the page's tint. */
export function cardLook(p: { color: string; cover?: string }): CSSProperties {
  return p.cover
    ? { '--tint': p.color, '--ink-on': '#fff', backgroundImage: `linear-gradient(to bottom, transparent 45%, rgba(0,0,0,.6)), url("${p.cover}")`, backgroundSize: 'cover', backgroundPosition: 'center top' } as CSSProperties
    : { '--tint': p.color, '--ink-on': inkOn(p.color) } as CSSProperties;
}
