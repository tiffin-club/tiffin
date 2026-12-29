import { linkKey, type LinkEnv } from '../page/link.js';
import { arrived, isAsk, type Answers } from './asks.js';

/*
 * One ask comes to one work. An app whose answer was lost sends the same again, and two sessions may send at one moment: what is
 * sent is written to the ask before anything is made of it, by its content and by the id of the page it is to be. Sent again it is
 * answered with what was made, whatever became of the original, and of an upload it named, since.
 */
type Env = LinkEnv & { DB: D1Database; APP_ORIGIN?: string };
/** What is only said of the work, and may read otherwise when it is sent again. */
const ABOUT = new Set(['ask', 'change_description', 'model', 'thinking']);
/** How long an ask's own id is, whatever a session names it with after it. */
const ID = 15;
/** How long what is being sent keeps another from being sent: longer than a page is played before it is kept (src/page/bundle.ts CLAIM_MS). */
const SENDING_MS = 10 * 60_000;

export async function sentKey(tool: 'publish_page' | 'update_page', args: Record<string, unknown>): Promise<string> {
  const what = JSON.stringify([tool, ...Object.entries(args).filter(([k, v]) => v !== undefined && !ABOUT.has(k)).sort(([a], [b]) => (a < b ? -1 : 1))]);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(what)))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** What an ask came to: the page, with its link where it has one, and whether what is sent now is what made it. */
export interface Came { page: string; title: string; tiffin: string; link: string | null; same: boolean }
const linkOf = async (env: Env, page: string, gen: number): Promise<string | null> => { const k = await linkKey(env, page, gen); return k && `${env.APP_ORIGIN ?? ''}/?p=${page}&k=${k}`; };
/**
 * What the ask it names has come to already, or null. A page that was put up for it by a call that ended before it could say so is
 * what it came to, and is said so now.
 */
export async function cameTo(env: Env, person: string, app: string, named: unknown, key: string, said: string | null): Promise<Came | null> {
  if (!isAsk(named)) return null;
  const r = await env.DB.prepare(`SELECT k.id, k.state, k.sent, p.id AS page, p.title, p.track_id, p.link_gen FROM asks k JOIN pages p ON p.id = CASE WHEN k.state = 'done' THEN k.made_id ELSE k.making END
    WHERE k.id = ?1 AND k.person_id = ?2 AND k.state IN ('waiting', 'taken', 'done') AND p.made_by = ?2 AND p.deleted_at IS NULL AND p.disabled_at IS NULL`).bind(named.trim().slice(0, ID), person).first<{ id: string; state: string; sent: string | null; page: string; title: string; track_id: string; link_gen: number }>();
  if (!r) return null;
  if (r.state !== 'done') await arrived(env.DB, app, { id: r.id }, { page: r.page, version: 1, said });
  return { page: r.page, title: r.title, tiffin: r.track_id, link: await linkOf(env, r.page, r.link_gen), same: r.sent === key };
}

const OPEN = "state IN ('waiting', 'taken')";
/**
 * It is sent now, and nothing else is for this ask until it is made, refused, or could not still be running. Null where it may go
 * on; else what is being sent: the page it makes, where it makes one, with its link where that is what is sent now too. `making` is
 * the id a new work is to have; a change may also go on from what an ask that is over came to.
 */
export async function sending(env: Env, ask: Pick<Answers, 'id'>, key: string, making: { id: string; hidden: boolean } | null, now = Date.now()): Promise<{ page: string | null; link: string | null } | null> {
  if (await env.DB.prepare(`UPDATE asks SET sent = ?2, sent_at = ?3, making = ?4 WHERE id = ?1 AND ${OPEN} AND (sent_at IS NULL OR sent_at <= ?5) RETURNING id`).bind(ask.id, key, now, making?.id ?? null, now - SENDING_MS).first()) return null;
  const r = await env.DB.prepare('SELECT state, sent, making FROM asks WHERE id = ?').bind(ask.id).first<{ state: string; sent: string | null; making: string | null }>();
  if (!making && r?.state !== 'waiting' && r?.state !== 'taken') return null;
  return { page: r?.making ?? null, link: making && r?.making && r.sent === key ? await linkOf(env, r.making, making.hidden ? -1 : 1) : null };
}
/** Nothing came of it: it may be sent again at once. */
export const notSent = async (db: D1Database, ask: Pick<Answers, 'id'>, key: string): Promise<void> => { await db.prepare(`UPDATE asks SET sent = NULL, sent_at = NULL, making = NULL WHERE id = ? AND sent = ? AND ${OPEN}`).bind(ask.id, key).run(); };
/** It is up: sent again, it is known by this. */
export const wasSent = async (db: D1Database, ask: Pick<Answers, 'id'>, key: string): Promise<void> => { await db.prepare('UPDATE asks SET sent = ? WHERE id = ?').bind(key, ask.id).run(); };
