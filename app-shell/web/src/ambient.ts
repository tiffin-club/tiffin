/**
 * The light behind the pages (--stage-ambient, set on the scene and read by the cube's faces: styles.css): two soft radial lights from the page on stage. A page gives one
 * colour of its own (PageInfo.color, the colour its tiffin wears); the second is that colour drawn toward the theme's accent, so the
 * two never clash. A page with no colour, or one that is not a plain hex or rgb() colour, gives none: the theme's own light stays.
 */
const COLOR = /^(#[0-9a-f]{3}|#[0-9a-f]{6}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\))$/i;

export function ambientOf(color: string | null | undefined): string | null {
  const c = color?.trim();
  if (!c || !COLOR.test(c)) return null;
  return `radial-gradient(120% 70% at 15% 0%, color-mix(in srgb, ${c} 58%, transparent), transparent 62%), `
    + `radial-gradient(110% 60% at 90% 100%, color-mix(in srgb, color-mix(in srgb, ${c} 55%, var(--accent)) 34%, transparent), transparent 64%)`;
}
