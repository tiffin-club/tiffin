import type { Devices } from '../make/devices.js';
import type { Provenance } from './terms.js';

/*
 * A Featured account (CONTEXT.md): its works arrive finished, so what its connected agents upload goes up as it was made. What
 * is safe and what plays is held as for everyone, by the same code (inspect.ts `played`, hygiene.ts, purpose.ts, origin.ts). What
 * is said of the craft is not said to it: no preview asked first, no essay refused, no quiet return, no score and no advice on
 * sound, pacing or layout. Something cut, soft or still under a finger is told in one line, to know. Who paid is said on each.
 * The mark is on the person's row alone: nothing a call sends sets it or stands in for it.
 */

/** Where the row cannot be read, the account is an ordinary one. */
export const isFeatured = async (db: D1Database, person: string): Promise<boolean> =>
  (await db.prepare('SELECT featured FROM people WHERE id = ?').bind(person).first<{ featured: number }>().catch(() => null))?.featured === 1;

/** What tiffin's operator tells this Featured account's agents (people.agent_note), as a last line of what they read; '' where there is none, and for any other account. */
export const NOTE_MAX = 2000;
export const noteOf = async (db: D1Database, person: string): Promise<string> => {
  const p = await db.prepare('SELECT featured, agent_note FROM people WHERE id = ?').bind(person).first<{ featured: number; agent_note: string | null }>().catch(() => null);
  const said = p?.featured === 1 ? p.agent_note?.trim() : '';
  return said ? `\nFrom tiffin, for this account: ${said.slice(0, NOTE_MAX)}` : '';
};

/** Whether an upload says who paid: a name, or that nobody did. A line on anything else (terms.ts disclosure) does not say it. */
export const saysWhoPaid = (p: Provenance | null | undefined): boolean => Boolean(p?.sponsor || p?.unpaid);
/** What a work says once more is said of it: a line not said again stays, and a sponsor and unpaid each take the other's place. Null takes all of it off. */
export function saidOver(kept: Provenance | null | undefined, said: Provenance | null | undefined): Provenance | null | undefined {
  if (!kept || !said) return said === undefined ? kept : said;
  const { sponsor, unpaid, ...lines } = kept;
  return { ...(saysWhoPaid(said) ? lines : { ...lines, ...(sponsor ? { sponsor } : {}), ...(unpaid ? { unpaid } : {}) }), ...said };
}

/** What is told of a finished work, by what the look calls it (devices.ts). */
const TOLD: Record<string, string> = { TEXT_CLIPPED: 'cut', OFF_SCREEN: 'cut', H_OVERFLOW: 'cut', V_OVERFLOW: 'cut', CANVAS_SCALE: 'soft', DEAD_TOUCH: 'still under a drag' };
/** What a look measured of a finished work that plays, in one line; null where there is nothing of it to know. */
export function inShort(d: Devices | null | undefined): string | null {
  const seen = d ? [d.phone, d.tablet, d.web].flatMap((v) => v.fixes).filter((f) => TOLD[f.code]).map((f) => `${TOLD[f.code]}${f.where ? ` at ${f.where}` : ''} (${f.screen})`) : [];
  return seen.length ? `seen in tiffin's browser, for the person to know: ${[...new Set(seen)].slice(0, 4).join('; ')}. The work is kept as it is` : null;
}

/** What a page's kept look says to a Featured account's agent: what stops it, or the one line. */
export const asMade = <T extends { state: string; says: string[]; stops?: string[]; devices?: Devices }>({ devices, ...c }: T): Omit<T, 'devices'> => {
  const line = inShort(devices);
  return { ...c, says: c.state === 'failed' ? c.stops ?? c.says : line ? [line] : [] };
};
