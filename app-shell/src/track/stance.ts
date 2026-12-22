import type { Part } from '../safety/outside.js';
import { quoted } from '../safety/outside.js';

/*
 * A tiffin's stance (CONTEXT.md **Lens**, docs/EXPERT-TOOLS.md): the one line naming the expert it is kept as. The lens
 * names it when the first page is made; from then on it is the tiffin's, so a page, the talk and the keeper speak with
 * one voice, on any model. It is kept on `tracks.stance` and travels as material (a part named "expert" or "stances"),
 * never inside instructions, so changing the model changes nothing about it.
 */
export const MAX_STANCE = 60;

/** The stance a tiffin has, or null. */
export async function stanceOf(db: D1Database, trackId: string): Promise<string | null> {
  return (await db.prepare('SELECT stance FROM tracks WHERE id = ?').bind(trackId).first<{ stance: string | null }>())?.stance ?? null;
}

/** The first stance a tiffin gets is its own; a later one never replaces it. */
export async function giveStance(db: D1Database, trackId: string, expert: string): Promise<void> {
  const line = quoted(expert, MAX_STANCE);
  if (line) await db.prepare('UPDATE tracks SET stance = ? WHERE id = ? AND stance IS NULL').bind(line, trackId).run();
}

/** The stance as the keeper reads it; none where the tiffin has none. */
export const expertPart = (stance: string | null): Part[] => (stance ? [{ name: 'expert', text: stance }] : []);

/** The stances of a person's tiffins, for the talk: "subject: expert", one per line, only where one is set. */
export async function stancesOf(db: D1Database, personId: string, place: string): Promise<Part[]> {
  const rows = (await db.prepare('SELECT subject, stance FROM tracks WHERE person_id = ? AND place = ? AND stance IS NOT NULL ORDER BY asked_at DESC LIMIT 20').bind(personId, place).all<{ subject: string; stance: string }>()).results;
  return rows.length ? [{ name: 'stances', text: rows.map((r) => `${r.subject}: ${r.stance}`).join('\n') }] : [];
}
