/*
 * What a person may start in one UTC day (spec 12-16: uploads and new tiffins are not free to the house, and a script
 * could make thousands). Counted on `spend` as `<what>:<person>`, so deleting the account deletes the counts too.
 */
export const UPLOADS_PER_DAY = 20, TIFFINS_PER_DAY = 10;

const count = async (db: D1Database, key: string): Promise<number> =>
  (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind(key, new Date().toISOString().slice(0, 10)).first<{ n: number }>())?.n ?? 0;

/** Counts one page the person uploaded themself; false once the day's are spent. */
export const spendUpload = async (db: D1Database, personId: string): Promise<boolean> => (await count(db, 'upload:' + personId)) <= UPLOADS_PER_DAY;

/** Whether the person may have a tiffin of this key: one already kept always; a new one counts against the day. */
export async function roomForTiffin(db: D1Database, personId: string, key: string): Promise<boolean> {
  if (await db.prepare('SELECT 1 FROM tracks WHERE person_id = ? AND key = ?').bind(personId, key).first()) return true;
  return (await count(db, 'tiffin:' + personId)) <= TIFFINS_PER_DAY;
}
