import { held } from '../account/held.js';
import { sessionHash } from '../account/auth.js';
import { same } from '../safety/same.js';

/*
 * The play frame a paired TV opens: `/play/<id>?tvk=<frame key>`, where the key is `tv_….<secret>` made when the set
 * asked for its pairing code (src/tv/tv.ts). Kept apart from tv.ts so the page routes can read it without a cycle.
 * Only a paired TV (a person claimed it) answers: an unpaired set plays the public Lounge, which needs no key.
 */
export const TV_FRAME = /^(tv_[A-Za-z0-9_-]{8,32})\.([A-Za-z0-9_-]{16,64})$/;

/** The person a paired TV's play-frame key stands for; null for any other key, an unpaired TV, or a session gone. */
export async function tvFrameViewer(env: { DB?: D1Database }, key: string | null): Promise<{ tv: string; userId: string } | null> {
  const db = env.DB, m = key ? TV_FRAME.exec(key) : null;
  if (!db || !m) return null;
  const sess = await held<{ frameHash?: string; userId?: string | null }>(db, 'tv:sess:' + m[1]!);
  if (!sess || !sess.userId || !sess.frameHash || !same(sess.frameHash, await sessionHash(m[2]!))) return null;
  return { tv: m[1]!, userId: sess.userId };
}
