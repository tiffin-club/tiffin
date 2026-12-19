import type { Fault } from '../track/character.js';

/*
 * The appeal of an upload refused by S3 (src/make/purpose.ts, migrations/0044_upload_appeal.sql). The uploader sends the
 * same page again with `appeal`, one line on what it is for; a person reads it in /admin and allows that exact upload or
 * upholds the refusal. Nothing is told by mail or push: the uploader's agent sends the page again and reads the answer.
 */
const NOTE_MAX = 500;
const sha256 = async (text: string): Promise<string> =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');

/** Where an appealed upload's text is kept, for the person who reads the appeal. */
export const appealKey = (sha: string): string => `appeals/${sha}.txt`;

/** What became of this upload's appeal: none, just sent, still waiting, allowed (it goes up) or upheld (final). */
export async function appealed(env: { DB: D1Database; R2?: R2Bucket }, personId: string, fault: Fault, text: string, appeal: unknown): Promise<'none' | 'sent' | 'waiting' | 'allowed' | 'upheld'> {
  const db = env.DB, sha = await sha256(text);
  const row = await db.prepare('SELECT state FROM upload_appeals WHERE sha = ? AND person_id = ?').bind(sha, personId).first<{ state: 'waiting' | 'allowed' | 'upheld' }>();
  if (row) return row.state;
  const note = typeof appeal === 'string' ? appeal.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, NOTE_MAX) : '';
  if (!note) return 'none';
  // What was sent, as text, for the person who reads the appeal (/admin shows it as text, never plays it).
  await env.R2?.put(appealKey(sha), text, { httpMetadata: { contentType: 'text/plain; charset=utf-8' } });
  await db.prepare('INSERT INTO upload_appeals (sha, person_id, code, says, note, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING')
    .bind(sha, personId, fault.code, fault.says, note, Date.now()).run();
  return 'sent';
}
