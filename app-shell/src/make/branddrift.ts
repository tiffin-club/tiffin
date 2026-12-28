import type { BrandKit } from '../connector/brand.js';
import type { Worst } from './director.js';
import { sampleOf } from './designread.js';

/*
 * The Brand Kit drift sensor (the dembrandt check_tokens pattern, #14 in the 2026-12-28 benchmark): where a page was
 * given a Brand Kit (preview_page's brand_kit, the same contract publish_page takes), the look it already played is
 * measured from its own computed styles — the same measurement read_brand_kit makes — and every colour and typeface
 * that paints or sets a share of the phone screen and is not in the kit comes back as a worst-first row, the biggest
 * share first. Measured facts alone: no prescription beyond the exact fix (use the palette, or add the colour to the
 * kit), and nothing here refuses a page.
 *
 * A share below DRIFT_COLOR_SHARE of the paint or the text, or below DRIFT_FONT_SHARE of the text, is left out: a
 * stray pixel or one glyph in another face is not drift. Fonts match by family name, case and spacing folded, a
 * "Variable" cut matched to its family.
 */
export const DRIFT_COLOR_SHARE = 0.05;
export const DRIFT_FONT_SHARE = 0.1;
/** The most drift rows preview_page adds to its worst-first list; the rest stay in the report. */
export const DRIFT_ROWS_MAX = 3;

export interface BrandDriftReport {
  brand_kit_id: string;
  brand_name: string;
  /** False where the page's look ran out of time before the measurement step ran: nothing was compared. */
  measured: boolean;
  off_palette: { hex: string; role: 'background' | 'text'; share: number }[];
  off_fonts: { family: string; share: number }[];
  /** How many distinct colours and typefaces the page painted and set. */
  colors: number;
  fonts: number;
}
export interface BrandDrift { rows: Worst[]; report: BrandDriftReport }

const HEX = /^#[0-9A-F]{6}$/;
const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const pct = (x: number): string => `${Math.round(x * 1000) / 10}%`;
const normFont = (x: string): string => x.trim().toLowerCase().replace(/\s+/g, ' ').replace(/\s+(variable|vf)$/, '');
const sameFont = (a: string, b: string): boolean => { const x = normFont(a), y = normFont(b); return !!x && !!y && (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')); };

/**
 * How the measured page stands against its Brand Kit: the colours and typefaces it uses that the kit does not declare,
 * worst (largest share) first, with one worst-first row each for the top few and the whole list in the report.
 */
export function brandDrift(kit: Pick<BrandKit, 'brand_kit_id' | 'brand_name' | 'visual'>, raw: unknown): BrandDrift {
  const report: BrandDriftReport = { brand_kit_id: kit.brand_kit_id, brand_name: kit.brand_name, measured: false, off_palette: [], off_fonts: [], colors: 0, fonts: 0 };
  const s = sampleOf(raw);
  if (!s) return { rows: [], report };
  report.measured = true;
  const kitPalette = (kit.visual.palette ?? []).map((c) => String(c).toUpperCase()).filter((c) => HEX.test(c));
  const palette = new Set(kitPalette);
  const kitFonts = (kit.visual.fonts ?? []).map((f) => String(f).trim()).filter(Boolean);

  // Colours: paint by area for backgrounds, characters for text; a colour in both keeps its larger share.
  const bg = (s.bg ?? []).filter(([h, , w]) => HEX.test(h) && w > 0), bgTotal = bg.reduce((n, x) => n + x[2], 0);
  const fg = (s.fg ?? []).filter(([h, , w]) => HEX.test(h) && w > 0), fgTotal = fg.reduce((n, x) => n + x[2], 0);
  const off = new Map<string, { role: 'background' | 'text'; share: number }>();
  const note = (hex: string, role: 'background' | 'text', share: number): void => {
    if (!palette.has(hex) && share >= DRIFT_COLOR_SHARE && share > (off.get(hex)?.share ?? 0)) off.set(hex, { role, share: r3(share) });
  };
  for (const [h, , w] of bg) note(h, 'background', bgTotal > 0 ? w / bgTotal : 0);
  for (const [h, , w] of fg) note(h, 'text', fgTotal > 0 ? w / fgTotal : 0);
  const offPalette = [...off.entries()].map(([hex, x]) => ({ hex, ...x })).sort((a, b) => b.share - a.share);
  report.off_palette = offPalette.slice(0, 6);
  report.colors = new Set([...bg.map((x) => x[0]), ...fg.map((x) => x[0])]).size;

  // Typefaces: by the characters set in them.
  const fonts = (s.fonts ?? []).filter(([f, , w]) => f && w > 0), fontTotal = fonts.reduce((n, x) => n + x[2], 0);
  report.fonts = fonts.length;
  const offFonts = kitFonts.length ? fonts.filter(([f]) => !kitFonts.some((k) => sameFont(k, f)))
    .map(([family, , w]) => ({ family, share: r3(fontTotal > 0 ? w / fontTotal : 0) })).filter((f) => f.share >= DRIFT_FONT_SHARE)
    .sort((a, b) => b.share - a.share) : [];
  report.off_fonts = offFonts.slice(0, 4);

  const pal = kitPalette.join(', ') || 'none', faces = kitFonts.join(', ') || 'none';
  const colorRow = (c: { hex: string; role: 'background' | 'text'; share: number }): Worst => ({
    problem: `off_token_color: ${c.hex} covers ${pct(c.share)} of the ${c.role} and is not in the brand palette (${pal})`,
    where: `the phone screen, from computed styles (${c.role})`,
    fix: `use one of the brand palette, or add ${c.hex} to brand_kit visual.palette`,
  });
  const fontRow = (f: { family: string; share: number }): Worst => ({
    problem: `off_token_font: "${f.family}" sets ${pct(f.share)} of the text and is not in the brand fonts (${faces})`,
    where: 'the text, from computed font-family on the phone screen',
    fix: `set the text in ${kitFonts.slice(0, 2).join(' or ')}, or add "${f.family}" to brand_kit visual.fonts`,
  });
  const rows = [...offPalette.slice(0, 2).map(colorRow), ...offFonts.slice(0, 2).map(fontRow)].slice(0, DRIFT_ROWS_MAX);
  return { rows, report };
}

/** The report in one line for preview_page's text, under the worst rows; '' where no measurement was made. */
export function brandDriftSaid(r: BrandDriftReport): string {
  if (!r.measured) return `brand_kit ${r.brand_kit_id} (${r.brand_name}): the look ran out of time before its styles were measured, so nothing was compared with the kit.`;
  const off = [...r.off_palette.map((c) => c.hex), ...r.off_fonts.map((f) => `"${f.family}"`)];
  return `brand_kit ${r.brand_kit_id} (${r.brand_name}): measured ${r.colors} colours and ${r.fonts} typefaces on the phone screen; ${off.length ? `${off.length} outside the kit (${off.join(', ')}), worst first above` : 'everything measured is in its palette and fonts'}.`;
}
