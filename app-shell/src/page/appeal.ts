import type { Fault } from '../track/character.js';

/*
 * The appeal of an upload refused by S3 (src/make/purpose.ts, migrations/0044_upload_appeal.sql). The uploader sends the
 * same page again with `appeal`, one line on what it is for; a person reads it in /admin and allows that exact upload or
 * upholds the refusal. Nothing is told by mail or push: the uploader's agent sends the page again and reads the answer.
 */
const NOTE_MAX = 500;
const sha256 = async (text: string): Promise<string> =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');

/** What became of this upload's appeal: none, just sent, still waiting, allowed (it goes up) or upheld (final). */
export async function appealed(db: D1Database, personId: string, fault: Fault, text: string, appeal: unknown): Promise<'none' | 'sent' | 'waiting' | 'allowed' | 'upheld'> {
  const sha = await sha256(text);
  const row = await db.prepare('SELECT state FROM upload_appeals WHERE sha = ? AND person_id = ?').bind(sha, personId).first<{ state: 'waiting' | 'allowed' | 'upheld' }>();
  if (row) return row.state;
  const note = typeof appeal === 'string' ? appeal.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, NOTE_MAX) : '';
  if (!note) return 'none';
  await db.prepare('INSERT INTO upload_appeals (sha, person_id, code, says, note, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING')
    .bind(sha, personId, fault.code, fault.says, note, Date.now()).run();
  return 'sent';
}
