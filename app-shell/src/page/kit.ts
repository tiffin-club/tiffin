import { plain } from '../safety/outside.js';

/*
 * A tiffin's brand kit as a page carries it (CONTEXT.md: brand kit). A tiffin made from the talk has no store to read
 * one from, so its first page sets it: the model writes it into the page, the server reads it out and keeps it on the
 * tiffin (tracks.kit), and every later page is made to it. A store tiffin's kit is the store's own (src/store/read.ts).
 *
 * In the page it is a JSON block in the head, <script type="application/json" id="tiffin-kit">, which nothing runs.
 */
export interface TiffinKit {
  /** Its colors, the main one first: two to six, as #RRGGBB. */
  readonly palette: string[];
  /** Its two typefaces, by Google Fonts name or a system face. */
  readonly type: { readonly display: string; readonly text: string };
  /** What recurs in its pictures and motion, in a line. */
  readonly motif: string;
}

const HEX = /^#[0-9a-f]{6}$/i, FACE = /^[A-Za-z0-9 ]{1,40}$/;

/** The kit a page carries, checked whole; null when it carries none, or one that is not a kit. */
export function kitIn(html: string): TiffinKit | null {
  const block = html.match(/<script\s+type=["']application\/json["']\s+id=["']tiffin-kit["']\s*>([\s\S]*?)<\/script>/i)?.[1];
  if (!block) return null;
  let k: { palette?: unknown; type?: { display?: unknown; text?: unknown }; motif?: unknown };
  try { k = JSON.parse(block); } catch { return null; }
  const palette = Array.isArray(k.palette) ? k.palette : [];
  const display = k.type?.display, text = k.type?.text;
  if (palette.length < 2 || palette.length > 6 || !palette.every((c) => typeof c === 'string' && HEX.test(c))) return null;
  if (typeof display !== 'string' || typeof text !== 'string' || !FACE.test(display) || !FACE.test(text)) return null;
  const motif = [...plain(String(k.motif ?? '')).replace(/\s+/g, ' ').trim()].slice(0, 200).join('');
  return { palette: palette as string[], type: { display, text }, motif };
}
