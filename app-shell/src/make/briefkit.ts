import { plain } from '../safety/outside.js';
import type { Fault } from '../track/character.js';

/*
 * The look of a tracking tiffin's brief (owner 12-09: the brief was one cream page for every subject). The maker of a
 * tiffin's first page writes its kit once, in the page's data; tiffin checks it, keeps it on the tiffin (tracks.kit,
 * beside the older palette/type/motif a free page may have set), and puts it into the data again every time a page is
 * served. It is never kept in a page's data, so a later update, by whichever agent, cannot repaint the page
 * (SHAPE_CHANGED's concern, held by construction).
 */
export interface BriefKit {
  readonly ground: string; readonly surface: string; readonly ink: string; readonly accent: string; readonly accentSoft: string;
  readonly fontDisplay: string; readonly badgeLabel: string;
  /** assets/name of one of the pictures the page was made with, or null: then the badge stands alone. */
  readonly crestUrl: string | null;
}

const HEX = /^#[0-9a-f]{6}$/i, FACE = /^[A-Za-z0-9 ]{1,40}$/, CREST = /^assets\/[a-z0-9][a-z0-9_-]{0,55}\.(?:png|jpe?g|webp|gif|avif)$/i;
const COLORS = ['ground', 'surface', 'ink', 'accent', 'accentSoft'] as const;

const light = (hex: string): number => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
const contrast = (a: string, b: string): number => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05); };

/** The kit as a page's data gives it, checked whole: the kit, or what to fix. `assets` are the pictures the page has. */
export function readKit(raw: unknown, assets: readonly string[] = []): { kit: BriefKit } | { faults: Fault[] } {
  const fault = (at: string, says: string): Fault => ({ code: 'SHALLOW', at: `kit${at ? '.' + at : ''}`, says });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { faults: [fault('', 'write the brand kit of this subject: {ground, surface, ink, accent, accentSoft, fontDisplay, badgeLabel, crestUrl}')] };
  const k = raw as Record<string, unknown>, faults: Fault[] = [];
  for (const c of COLORS) if (typeof k[c] !== 'string' || !HEX.test(k[c] as string)) faults.push(fault(c, `${c} is a color as #RRGGBB`));
  if (!faults.length && contrast(k.ink as string, k.ground as string) < 4.5) faults.push(fault('ink', 'ink must read on ground: a contrast of 4.5 or more'));
  if (typeof k.fontDisplay !== 'string' || !FACE.test(k.fontDisplay)) faults.push(fault('fontDisplay', 'fontDisplay is a typeface name: letters, digits and spaces'));
  const badge = [...plain(String(k.badgeLabel ?? '')).replace(/\s+/g, ' ').trim()];
  if (badge.length < 1 || badge.length > 4) faults.push(fault('badgeLabel', 'badgeLabel is one to four characters that stand for the subject'));
  if (faults.length) return { faults };
  const crest = typeof k.crestUrl === 'string' && CREST.test(k.crestUrl) && assets.includes(k.crestUrl.slice(7)) ? k.crestUrl : null;
  return { kit: { ground: k.ground, surface: k.surface, ink: k.ink, accent: k.accent, accentSoft: k.accentSoft, fontDisplay: k.fontDisplay, badgeLabel: badge.join(''), crestUrl: crest } as BriefKit };
}

/** The brief kit a tiffin stores (tracks.kit), or null when it has none. What is stored was checked when it was kept. */
export function briefKitOf(stored: string | null): BriefKit | null {
  if (!stored) return null;
  let k: unknown;
  try { k = JSON.parse(stored); } catch { return null; }
  if (!k || typeof k !== 'object' || !('ground' in k)) return null;
  const r = readKit(k, typeof (k as Record<string, unknown>).crestUrl === 'string' ? [((k as Record<string, unknown>).crestUrl as string).slice(7)] : []);
  return 'kit' in r ? r.kit : null;
}

const plainObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** The data as it is kept: a brief kit in it is dropped. Any other `kit` key of a page's own is left alone. */
export function withoutKit(data: unknown): unknown {
  if (!plainObj(data) || !plainObj(data.kit) || typeof data.kit.ground !== 'string') return data;
  const { kit: _, ...rest } = data;
  return rest;
}

/** The data as it is served: the tiffin's own kit, whatever the data says; with no kit on the tiffin, none. */
export function withKit(data: unknown, kit: BriefKit | null): unknown {
  const bare = withoutKit(data);
  return kit && plainObj(bare) ? { ...bare, kit } : bare;
}
