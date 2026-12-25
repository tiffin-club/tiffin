/*
 * What a connected agent captured and has not yet used: look_at_page and watch_video hand back ids, and
 * publish_page takes them as assets. The bytes wait in R2 under captures/{person}/ for an hour, for that person only,
 * and are never listed or served. The time is in the id, so nothing else has to be stored.
 */
export const HELD_MS = 60 * 60 * 1000;
const PREFIX = (person: string): string => `captures/${person.replace(/[^\w-]/g, '')}/`;
const ID = /^cap_([0-9a-z]{9})([0-9a-z]{12})$/;

/** Holds each picture and gives its id, in order. Whatever this person held longer ago than an hour is let go first. */
export async function hold(r2: R2Bucket, person: string, pictures: readonly { type: string; base64: string }[], now = Date.now()): Promise<string[]> {
  const old = (await r2.list({ prefix: PREFIX(person) }).catch(() => ({ objects: [] as { key: string }[] }))).objects.filter((o) => {
    const m = ID.exec(o.key.slice(PREFIX(person).length));
    return !m || now - parseInt(m[1]!, 36) > HELD_MS;
  }).map((o) => o.key);
  if (old.length) await r2.delete(old).catch(() => undefined);
  return Promise.all(pictures.map(async (p) => {
    const id = 'cap_' + now.toString(36).padStart(9, '0') + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
    await r2.put(PREFIX(person) + id, Uint8Array.from(atob(p.base64), (c) => c.charCodeAt(0)), { httpMetadata: { contentType: p.type } });
    return id;
  }));
}

/** The bytes of one held picture, for the person who held it and within the hour; nothing for any other id. */
export async function take(r2: R2Bucket, person: string, id: unknown, now = Date.now()): Promise<{ type: string; bytes: Uint8Array } | null> {
  const m = typeof id === 'string' ? ID.exec(id) : null;
  if (!m || now - parseInt(m[1]!, 36) > HELD_MS) return null;
  const o = await r2.get(PREFIX(person) + id);
  return o ? { type: o.httpMetadata?.contentType ?? 'application/octet-stream', bytes: new Uint8Array(await o.arrayBuffer()) } : null;
}

/**
 * A day's captures per person. A look is one call (a page or a clip), however many photographs it keeps; the count is the
 * row `spend` keeps for `look:<person>` on each UTC day.
 */
export const LOOKS_PER_DAY = 400;
/** The day's captures as the env says them (the `looks_per_day` setting, src/admin/settings.ts), else the code's. */
export const looksADay = (env: { LOOKS_PER_DAY?: string }): number => (/^[1-9]\d*$/.test(env.LOOKS_PER_DAY ?? '') ? Number(env.LOOKS_PER_DAY) : LOOKS_PER_DAY);

/** Counts one capture against the person's day; false once the day's are spent. */
export async function spendLook(db: D1Database, person: string, perDay = LOOKS_PER_DAY): Promise<boolean> {
  const n = (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind('look:' + person, new Date().toISOString().slice(0, 10)).first<{ n: number }>())?.n ?? 0;
  return n <= perDay;
}
