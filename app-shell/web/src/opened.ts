import { arrivalOf, orderLounge, type Feat } from './rank.js';
import type { Read } from './read.js';
import type { Sigs } from './signals.js';

/*
 * The app opens straight on the Lounge's first work, already coming to life (owner 2026-12-22: a still of the last visit's
 * card stood alone, then stopped under the header, then played, and was another work once that one was read). The Lounge as
 * it last came is kept on the device and stands at the first draw, so its first page loads at once; the feed's answer comes in under it
 * without changing the work on screen. Before it stand the objets of the sign-in, for as long as its first picture is on its way
 * (opening/open.ts); where they do not, its colour, never a picture of it. DOM-free.
 */
export const LOUNGE = 'tiffin.lounge';
/** The colour the next opening stands on, read by public/look.js before the first paint. */
export const GROUND = 'tiffin.ground';
/** That work's picture, asked for by public/look.js before the app is there, so it stands as soon as the app draws. */
export const FRONT = 'tiffin.front';

type Work = { id: string; title: string; color: string; key?: string; feat?: Feat };

const ID = /^pg_[a-z0-9]{12,32}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

/** The Lounge as kept: what the feed brought, less any key to a page. */
export const keepOf = <P extends Work>(pages: P[]): string => JSON.stringify(pages.map(({ key: _, ...p }) => p));

/** Read back: only entries that name a page; nothing where it was kept badly. */
export function keptOf<P extends Work>(raw: string | null): P[] {
  try {
    const v = JSON.parse(raw ?? 'null') as P[] | null;
    return Array.isArray(v) ? v.filter((p) => p && typeof p.id === 'string' && ID.test(p.id) && typeof p.title === 'string' && typeof p.color === 'string') : [];
  } catch { return []; }
}

/** The Lounge in this person's order and the work it opens on: `held`, the work already on screen, stays while the Lounge has it. */
export function openOn<P extends Work>(pages: P[], sigs: Sigs, read: Read, now: number, held?: string | null): { order: P[]; first: P | undefined } {
  const order = orderLounge(pages, sigs, read, new Date(now).getHours(), now);
  return { order, first: order.find((p) => p.id === held) ?? arrivalOf(order, sigs, read, now)?.page };
}

/** The ground of the next opening: the colour of the work it will open on, or nothing where that is not a plain colour. */
export function groundOf(first: Pick<Work, 'color'> | undefined): string | null {
  return first && HEX.test(first.color) ? first.color : null;
}
