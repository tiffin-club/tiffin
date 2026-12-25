import type { Fault } from '../track/character.js';
import type { Gates } from './verdict.js';
import type { Devices } from './devices.js';
import type { UploadSeen } from './reads.js';
import { bytesOf, type LookFile } from './box.js';

/*
 * Never the same look twice (docs/UPLOAD_CHECK.md, least cost): what a look found is kept against a hash of the html,
 * every file (name and bytes) and the gate's version, and an upload with that hash reuses it and spends no look. A take
 * resent unchanged, a copy and a re-publish cost nothing; a new version is looked at once. Only a look that played
 * (not the smoke, not a box that did not answer) is kept. A refusal is kept a day, so a page refused by a box that was
 * slow that once is played again tomorrow; a kept page's look, 30 days. Bump LOOK_VERSION whenever what the look
 * measures or what the gates decide changes, so no result kept under the old rule is reused.
 */
export const LOOK_VERSION = 'look-2026-12-23c-round';
export const KEPT_MS = 30 * 24 * 3600_000, REFUSED_MS = 24 * 3600_000;

export interface Looked { faults: Fault[]; looked: boolean; gates: Gates; devices?: Devices; seen?: UploadSeen }

const shaOf = async (b: Uint8Array | string): Promise<string> =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', (typeof b === 'string' ? new TextEncoder().encode(b) : b) as Uint8Array<ArrayBuffer>)), (x) => x.toString(16).padStart(2, '0')).join('');

/** The upload's hash: the version, the html and each file by name and bytes, in name order. One file is held at a time. */
export async function lookKey(html: string, files: readonly LookFile[]): Promise<string> {
  const parts = [LOOK_VERSION, await shaOf(html)];
  for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name))) parts.push(f.name, await shaOf(await bytesOf(f)));
  return shaOf(parts.join('\u0000'));
}

/** What a look found for this hash, while it is still fresh; null when none is kept or it is stale or unreadable. */
export async function cachedLook(db: D1Database | undefined, hash: string, now = Date.now()): Promise<Looked | null> {
  if (!db) return null;
  const row = await db.prepare('SELECT result, ok, at FROM looks WHERE hash = ?').bind(hash).first<{ result: string; ok: number; at: number }>().catch(() => null);
  if (!row || now - row.at > (row.ok ? KEPT_MS : REFUSED_MS)) return null;
  try { const r = JSON.parse(row.result) as Looked; return r && Array.isArray(r.faults) && r.gates ? r : null; } catch { return null; }
}

/** Keeps what one look found (its shots left out: they are the page's, kept with it). Never throws. */
export async function keepLook(db: D1Database | undefined, hash: string, r: Looked, now = Date.now()): Promise<void> {
  if (!db) return;
  const { shots: _shots, ...gates } = r.gates;
  await db.prepare('INSERT INTO looks (hash, result, ok, at) VALUES (?, ?, ?, ?) ON CONFLICT(hash) DO UPDATE SET result = excluded.result, ok = excluded.ok, at = excluded.at')
    .bind(hash, JSON.stringify({ ...r, gates }), r.faults.length ? 0 : 1, now).run().catch(() => undefined);
}
