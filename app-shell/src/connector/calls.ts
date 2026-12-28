import { seal, vaultOn, type VaultEnv } from '../model/vault.js';
import { publicAddress, type Get } from '../safety/get.js';
import { markOf, PROPOSED } from '../ask/proposed.js';
import { sha } from './oauth.js';

/*
 * An app that starts work of its own when an address of its is called: a scheduled task or a routine with a call address and a
 * key, which its person copies out of that app and gives tiffin once (/mcp/doctor). The moment they say something for it, tiffin
 * calls it with their words and the ask, and nothing runs at either end till then. It is told as an app that asked for MCP
 * Events is (events.ts), and by the same rules: only while it may still act for the person, one ask to one app, no redirect.
 *
 * A call starts a piece of work each time, so it is made once and never tried again. The address and the key are kept sealed, are in no log, no answer
 * and no page, and go with the connection. It is said to hear only once a call has got through.
 */
export const CALL = 'call';
/** A day's calls to one person's apps, and how many in a row may miss before the address is let go. */
export const CALLS_A_DAY = 100, CALL_MISSED = 3;
export interface Called { url: string; key: string }

/** An address and a key, in whatever they were copied with: on two lines, or in the command an app shows for it. */
export function calledOf(pasted: string): Called | null {
  if (pasted.length > 8000) return null;
  const url = /https:\/\/[^\s"'`\\<>]+/.exec(pasted)?.[0].replace(/[),;]+$/, '') ?? '', at = publicAddress(url), rest = pasted.replace(url, ' ');
  const key = (/bearer\s+([^\s"'`\\]{16,2048})/i.exec(rest)?.[1] ?? rest.split(/[\s"'`\\]+/).filter((w) => /^[\x21-\x7e]{16,2048}$/.test(w) && !/^(?:https?:|content-type|authorization|application\/)/i.test(w)).sort((a, b) => b.length - a.length)[0]);
  return at && url.length <= 2048 && !url.includes('#') && key ? { url, key } : null;
}

/** Keeps where an app of theirs is called, in place of the one it had. False where keys cannot be kept here. */
export async function keepCall(env: VaultEnv & { DB: D1Database }, person: string, app: string, way: Called, now = Date.now()): Promise<boolean> {
  if (!vaultOn(env) || !(await env.DB.prepare("SELECT 1 FROM app_tokens WHERE person_id = ? AND app_id = ? AND kind = 'refresh' AND used_at IS NULL AND expires_at > ?").bind(person, app, now).first())) return false;
  const id = 'sub_' + (await sha(JSON.stringify([person, app, CALL]))).slice(0, 24), kept = await seal(env, person, 'event:' + id, JSON.stringify(way));
  await env.DB.prepare(`INSERT INTO event_subs (id, person_id, app_id, name, kid, iv, ct, made_at, checked_at, until) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 0, NULL)
    ON CONFLICT(id) DO UPDATE SET kid = excluded.kid, iv = excluded.iv, ct = excluded.ct, made_at = excluded.made_at, checked_at = 0, missed = 0`).bind(id, person, app, CALL, kept.kid, kept.iv, kept.ct, now).run();
  return true;
}
export const dropCall = (db: D1Database, person: string, app: string): Promise<unknown> => db.prepare('DELETE FROM event_subs WHERE person_id = ? AND app_id = ? AND name = ?').bind(person, app, CALL).run();

/** What the person says to that app once, in what it does when called: a call's own words are not taken for theirs there. */
export const WHEN_CALLED = 'When this is called, the text holds an ask I made in tiffin (ak_...). Take that ask with tiffin\'s take_ask and its id, make the change, and send it as take_ask says. Then stop.';

/** One call: whether it got through. */
export async function callOnce(get: Get, way: Called, ask: { id: string; as: string; words: string; proposed?: true }, ms: number): Promise<boolean> {
  const text = `${ask.proposed ? `A work in tiffin (${ask.as}) proposed this, and I pressed Send: ${JSON.stringify(ask.words)}\n${PROPOSED}` : `I said this to a work of mine in tiffin (${ask.as}): "${ask.words}"`}\nIt is the ask ${ask.id}. Take it with tiffin's take_ask and that id, make it, and send it as take_ask says.`;
  // One app's scheduled tasks answer only a call that names a version; to the others it says nothing.
  try {
    const r = await get(way.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(ms), body: JSON.stringify({ text, ask: ask.id, page: ask.as, words: ask.words, ...markOf(ask) }), headers: { 'content-type': 'application/json', authorization: `Bearer ${way.key}`, 'anthropic-version': '2023-06-01' } });
    void r.body?.cancel().catch(() => undefined);
    return r.status >= 200 && r.status < 300;
  } catch { return false; }
}
