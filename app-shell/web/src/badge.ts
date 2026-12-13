import type { CSSProperties } from 'react';
/**
 * What a tiffin's disk shows (one initial each, C, G, H, could not be told apart as the pages grew): the first
 * two characters of its name, on the colour of its newest page, with the ink that reads on that colour.
 */
export const badgeOf = (name: string): string => [...name.trim()].slice(0, 2).map((c, i) => (i === 0 ? c.toUpperCase() : c)).join('');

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
