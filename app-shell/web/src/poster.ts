/*
 * M2 (UI/UX review 12-21, Kiwon approved D6): the app opens on the Lounge's last first card, kept on the device, where the
 * logo stood for up to 2.5 s. public/look.js reads it before the first paint and lays it under #opening; the mark leaves as
 * before (splash.ts), on the strip's first frame. Only a page's own asset path and a hex colour are kept or read. DOM-free.
 */
export const POSTER = 'tiffin.poster';

const PATH = /^\/play\/pg_[a-z0-9]{12,32}\/assets\/[A-Za-z0-9._\-/]{1,200}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

/** What is kept of the Lounge's first card: its picture's path and its colour, or nothing for a card with no picture. */
export function posterOf(p: { cover?: string; color: string } | undefined): string | null {
  if (!p?.cover || !PATH.test(p.cover) || p.cover.includes('..')) return null;
  return JSON.stringify({ img: p.cover, color: HEX.test(p.color) ? p.color : '#0f0f10' });
}

/** Read back as look.js reads it: null unless both are what posterOf keeps. */
export function readPoster(kept: string | null): { img: string; color: string } | null {
  try {
    const v = JSON.parse(kept ?? 'null') as { img?: unknown; color?: unknown } | null;
    return v && typeof v.img === 'string' && PATH.test(v.img) && !v.img.includes('..') && typeof v.color === 'string' && HEX.test(v.color) ? { img: v.img, color: v.color } : null;
  } catch { return null; }
}
