import { CHARACTERS, needsMet, type Character } from './character.js';
import { sourcesOf, type Source } from './sources.js';
import type { Cadence } from './track.js';

/*
 * The upkeep contract (owner 12-09): how a tiffin is kept, agreed with its person, in one shape every agent reads and
 * writes the same way: tiffin's own, or the person's Claude, ChatGPT, Gemini… over MCP. Whoever made the tiffin,
 * tiffin's own agent keeps it on its cadence; an outside agent may keep it too, and each keeping is stamped (kept_by,
 * kept_at) so the next one goes on from there instead of doing it again.
 *
 * How a tiffin grows is the agent's judgement, agreed with the person, never fixed by code: grows only records what
 * was agreed (one page kept up, a page at a time like a catalog, or both).
 *
 * This is the minimum every tiffin keeps (owner 12-09). A tiffin of one sort adds its character (src/track/character.ts):
 * the contract that sort is held to, on top of this one. Its sources follow the rules of src/track/sources.ts.
 */
export const KEEPER = 'tiffin' as const;
export const GROWS = ['one', 'catalog', 'both'] as const;
/** sources: what the keeper reads each time it keeps the tiffin, agreed with the person; it reads nothing else. */
export interface Upkeep { keeper: typeof KEEPER; grows: (typeof GROWS)[number]; watch: string[]; note: string; sources: Source[]; character?: Character }

const HOURS: Record<Cadence, number> = { daily: 24, weekly: 24 * 7 };

/** An upkeep as the contract keeps it, or BAD_UPKEEP (and why, where it can say) when the next agent could not follow it. */
export function upkeepOf(raw: unknown): Upkeep | { error: 'BAD_UPKEEP'; why?: string } {
  const bad = { error: 'BAD_UPKEEP' as const };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad;
  const o = raw as { grows?: unknown; watch?: unknown; note?: unknown; sources?: unknown; character?: unknown };
  if (!GROWS.includes(o.grows as Upkeep['grows'])) return bad;
  if (!Array.isArray(o.watch) || o.watch.length < 1 || o.watch.length > 5) return bad;
  const watch = o.watch.map((w) => (typeof w === 'string' ? w.replace(/\s+/g, ' ').trim() : ''));
  if (watch.some((w) => !w || [...w].length > 80)) return bad;
  const note = typeof o.note === 'string' ? o.note.trim() : '';
  if (!note || note.length > 1000) return bad;
  const sources = sourcesOf(o.sources);
  if ('error' in sources) return { ...bad, why: sources.error };
  if (o.character !== undefined && o.character !== null && !CHARACTERS.includes(o.character as Character)) return { ...bad, why: `a character is one of ${CHARACTERS.join(', ')}` };
  const character = (o.character ?? undefined) as Character | undefined;
  const short = character ? needsMet(character, sources) : null;
  if (short) return { ...bad, why: short };
  return { keeper: KEEPER, grows: o.grows as Upkeep['grows'], watch, note, sources, ...(character ? { character } : {}) };
}

/** Reads an upkeep as stored (JSON), or null when none was agreed or it no longer fits the contract. */
export function storedUpkeep(json: string | null): Upkeep | null {
  if (!json) return null;
  try { const u = upkeepOf(JSON.parse(json)); return 'error' in u ? null : u; } catch { return null; }
}

/**
 * When tiffin's agent keeps the tiffin next (ms): a cadence after it was last kept, by anyone; now when it never was.
 * Null until an upkeep is agreed: then tiffin asks the person first, it does not keep.
 */
export function nextKeep(t: { upkeep: Upkeep | null; cadence: Cadence; keptAt: number | null }, now = Date.now()): number | null {
  if (!t.upkeep) return null;
  return t.keptAt === null ? now : t.keptAt + HOURS[t.cadence] * 3600_000;
}

/** Stamps who kept a tiffin and when: 'tiffin' for its own agent, 'app:{name}' for an outside agent, 'person' by hand. */
export async function kept(db: D1Database, trackId: string, by: string, at = Date.now()): Promise<void> {
  await db.prepare('UPDATE tracks SET kept_by = ?, kept_at = ? WHERE id = ?').bind(by.slice(0, 80), at, trackId).run();
}
