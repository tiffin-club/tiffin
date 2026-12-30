/*
 * The groups a person's tiffins stand in on Mine. Their own agent makes them (group_tiffins, src/connector/mcp/library.ts): which go
 * together and what each group is called is its judgment, so nothing here sorts by itself and no screen does by hand. A tiffin
 * stands in one group; the rest of Mine stands under none.
 */
import { quoted } from '../safety/outside.js';

export const GROUPS_MAX = 24;
export const GROUP_NAME_MAX = 32;
/** What one call may place: more than any Mine holds, and few enough statements for one batch. */
export const PLACED_MAX = 1000;

export type Group = { name: string; tiffins: string[] };
export type Grouped = { /** Every group as it stands now, in order, with how many tiffins it holds. */ groups: { name: string; n: number }[]; placed: number; /** Ids that are none of this person's tiffins here. */ unknown: string[]; /** Tiffins in no group. */ loose: number };

/** The groups as an agent sent them, or what is wrong with them. */
export function groupsIn(raw: unknown): Group[] | string {
  if (!Array.isArray(raw) || !raw.length) return 'Give groups: a list of {name, tiffins}, tiffins being ids (tr_...) as my_tiffins lists them.';
  if (raw.length > GROUPS_MAX) return `At most ${GROUPS_MAX} groups: fewer and larger ones are found at a glance.`;
  const out: Group[] = [], names = new Set<string>(), placed = new Map<string, string>();
  for (const g of raw as { name?: unknown; tiffins?: unknown }[]) {
    const name = quoted(g?.name, 200);
    if (!name || name.length > GROUP_NAME_MAX) return `Every group needs a name of 1 to ${GROUP_NAME_MAX} characters.`;
    if (names.has(name.toLowerCase())) return `Two groups are named "${name}": send each group once.`;
    if (!Array.isArray(g.tiffins)) return `"${name}" has no list of tiffins.`;
    names.add(name.toLowerCase());
    const tiffins = [...new Set(g.tiffins.map(String))];
    for (const t of tiffins) { if (placed.has(t)) return `${t.slice(0, 40)} is in both "${placed.get(t)}" and "${name}": a tiffin stands in one group.`; placed.set(t, name); }
    out.push({ name, tiffins });
  }
  return placed.size > PLACED_MAX ? `At most ${PLACED_MAX} tiffins in one call.` : out;
}

type Row = { track_id: string; name: string; pos: number };
const rowsOf = async (db: D1Database, person: string, place: string): Promise<Row[]> =>
  (await db.prepare('SELECT g.track_id, g.name, g.pos FROM mine_groups g JOIN tracks t ON t.id = g.track_id WHERE g.person_id = ? AND t.person_id = g.person_id AND t.place = ? ORDER BY g.pos').bind(person, place).all<Row>()).results;

/** The group each of a person's tiffins stands in, by the tiffin's id. */
export const groupOf = async (db: D1Database, person: string, place: string): Promise<Map<string, string>> => new Map((await rowsOf(db, person, place)).map((r) => [r.track_id, r.name]));

/**
 * Puts tiffins in groups. The groups sent stand first, in the order sent; those there already and not sent follow as they
 * stood, less what moved. `fresh` starts over: only what is sent stays grouped. All of it, or none.
 */
export async function putGroups(db: D1Database, person: string, place: string, sent: Group[], fresh: boolean, now = Date.now()): Promise<Grouped> {
  const own = new Set((await db.prepare('SELECT id FROM tracks WHERE person_id = ? AND place = ?').bind(person, place).all<{ id: string }>()).results.map((r) => r.id));
  const was = await rowsOf(db, person, place), of = new Map<string, string>(), unknown: string[] = [];
  // A name differing only in its capitals is the same group, called as it was sent last.
  const names = sent.map((g) => g.name), called = (n: string): string => names.find((x) => x.toLowerCase() === n.toLowerCase()) ?? n;
  if (!fresh) for (const r of was) { const n = called(r.name); of.set(r.track_id, n); if (!names.includes(n)) names.push(n); }
  let placed = 0;
  for (const g of sent) for (const t of g.tiffins) { if (own.has(t)) { of.set(t, g.name); placed++; } else unknown.push(t.slice(0, 40)); }
  // Nothing of theirs was named: what stands stays, starting over or not.
  if (!placed) return { groups: [], placed, unknown, loose: own.size - was.length };
  const held = names.map((name) => ({ name, n: [...of.values()].filter((x) => x === name).length })).filter((g) => g.n), pos = new Map(held.map((g, i) => [g.name, i]));
  const rows = [...of].map(([track, name]) => ({ track, name, pos: pos.get(name)! }));
  await db.batch([
    db.prepare('DELETE FROM mine_groups WHERE person_id = ?1 AND track_id IN (SELECT id FROM tracks WHERE person_id = ?1 AND place = ?2)').bind(person, place),
    db.prepare("INSERT INTO mine_groups (person_id, track_id, name, pos, at) SELECT ?1, json_extract(value, '$.track'), json_extract(value, '$.name'), json_extract(value, '$.pos'), ?3 FROM json_each(?2)").bind(person, JSON.stringify(rows), now),
  ]);
  return { groups: held, placed, unknown, loose: own.size - of.size };
}

/** Said to the agent that just put up a page in a tiffin of no group, where the person's Mine is grouped: the new one would stand outside it. */
export async function strayLine(db: D1Database, person: string, place: string, track: string): Promise<string> {
  const rows = await rowsOf(db, person, place);
  return !rows.length || rows.some((r) => r.track_id === track) ? '' : `\nTheir Mine is grouped (${[...new Set(rows.map((r) => r.name))].join(', ')}) and this tiffin is in no group: group_tiffins puts it in the one it belongs to, or in a new one.`;
}
