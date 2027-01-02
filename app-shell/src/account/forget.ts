import { dropTerms } from '../page/terms.js';
import { forgetGiven } from '../ask/says.js';
import { forgetPages } from '../page/bundle.js';
import { forgetSquirrel } from '../squirrel/forget.js';

/** Everything tiffin keeps of a person, gone, themselves last: an account deleted (profile.ts), or a visit that was not kept (src/carried/visit.ts). */
export async function forgetPerson(env: { DB: D1Database; R2?: R2Bucket }, person: string): Promise<void> {
  const db = env.DB;
  // The pages made for them, bundles and all (src/page/bundle.ts), then what their tiffins hold.
  if (env.R2) await forgetGiven({ DB: db, R2: env.R2 }, 'person_id = ?1 OR page_id IN (SELECT id FROM pages WHERE made_by = ?1)', person);
  if (env.R2) await forgetPages({ DB: db, R2: env.R2 }, person);
  // What they dropped in for their journal, files and rows (src/squirrel/forget.ts).
  await forgetSquirrel({ DB: db, R2: env.R2 }, person);
  await db.batch([
    db.prepare('DELETE FROM alignment WHERE track_id IN (SELECT id FROM tracks WHERE person_id = ?)').bind(person),
    db.prepare('DELETE FROM page_state WHERE person_id = ?').bind(person),
    db.prepare('DELETE FROM page_seen WHERE person_id = ?').bind(person),
    db.prepare('DELETE FROM page_views WHERE viewer = ?').bind(person),
    ...dropTerms(db, 'SELECT id FROM pages WHERE made_by = ?', person),
    db.prepare('DELETE FROM pages WHERE made_by = ?').bind(person),
    db.prepare('DELETE FROM dataset_rows WHERE dataset_id IN (SELECT id FROM datasets WHERE person_id = ?)').bind(person),
    db.prepare('DELETE FROM hook_runs WHERE hook_id IN (SELECT id FROM hooks WHERE person_id = ?)').bind(person),
    db.prepare('DELETE FROM hooks WHERE person_id = ?').bind(person),
    db.prepare('DELETE FROM datasets WHERE person_id = ?').bind(person),
    db.prepare('DELETE FROM tracks WHERE person_id = ?').bind(person),
    ...['marks', 'published', 'plans', 'app_tokens', 'app_steps', 'event_subs', 'ask_waits', 'upload_misses', 'pair_misses', 'sessions', 'library_stewards', 'memberships', 'rooms', 'hermes_seats', 'hermes_lines', 'talk_lines', 'signals'].map((t) => db.prepare(`DELETE FROM ${t} WHERE person_id = ?`).bind(person)),
    db.prepare("DELETE FROM spend WHERE key LIKE '%:' || ?").bind(person),
    db.prepare('UPDATE tiffins SET made_by = NULL WHERE made_by = ?').bind(person),
    db.prepare('DELETE FROM people WHERE id = ?').bind(person),
  ]);
}
