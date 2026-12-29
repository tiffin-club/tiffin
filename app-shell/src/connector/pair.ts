import { randomId } from '../account/google.js';
import { held } from '../account/held.js';
import { audit } from '../admin/audit.js';
import { grant, nameOf, sha, type Keys, type Scope } from './oauth.js';

/*
 * One-tap pairing (owner 2026-12-24): for an agent that can fetch an address and cannot open a sign-in page or hold an MCP
 * setting in its own app. Its person makes a code here, signed in, and pastes the line that carries it; the
 * agent hands the code in and is given the same keys the consent screen gives, renewed and switched off the same way
 * (oauth.ts). No consent screen is shown, so it holds no more than making and changing pages and commenting in the Lounge: what it is refused past that,
 * the person allows on the doctor's page.
 */
const LIVES_MS = 5 * 60_000, DAY = 86_400_000;
/** What a paired agent may do; the button that makes the line says it (web/src/PasteAgent.tsx PAIRS). */
export const PAIRED: readonly Scope[] = ['pages:create', 'pages:edit', 'comments'];
const json = (body: unknown, status = 200, more: Record<string, string> = {}): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...more } });

/*
 * The code: three groups of four, which an agent copies without a slip and an app has no cause to hide as a key. Eleven
 * characters are drawn and the twelfth checks them: the values times their places add up to a multiple of 31, a prime, which
 * one wrong character or any two changed about always breaks. Capitals or not, and what stands between the groups, do not
 * matter.
 */
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', LONG = 12;
const sum = (c: string): number => [...c].reduce((n, x, i) => n + LETTERS.indexOf(x) * (i + 1), 0) % 31;
const drawn = (): string => { for (;;) { const b = crypto.getRandomValues(new Uint8Array(1))[0]!; if (b < 248) return LETTERS[b % 31]!; } };
export function newCode(): string {
  const c = Array.from({ length: LONG - 1 }, drawn).join('');
  return c + [...LETTERS].find((x) => sum(c + x) === 0)!;
}
export const shown = (c: string): string => c.match(/.{4}/g)!.join('-');
/** The last twelve letters and digits, whatever stands between them, with no other run onto their front. */
const WHOLE = /(?<![A-Z0-9])(?:[A-Z0-9][^A-Z0-9]*){12}$/;
/** The code in what was sent, with or without the words it was pasted in; null where it is not whole. */
export function codeIn(sent: string): string | null {
  const c = WHOLE.exec(sent.toUpperCase())?.[0].replace(/[^A-Z0-9]/g, '');
  return c && [...c].every((x) => LETTERS.includes(x)) && sum(c) === 0 ? c : null;
}
/** A code as they were made until 2026-12-26, taken while one can still be in its five minutes. */
const BEFORE = /^tf_pair_[A-Za-z0-9_-]{40,64}$/;
const HIDDEN = /\*{2}|\.{3}|[\u2026\u2022\u25cf]|redacted|hidden|masked|[<[{]/i;

/** Why a code let nobody in, and what the agent does about it. */
const ASK = 'Ask your person for a new pairing line.';
const WHY = {
  NO_CODE: 'No code came. Send {"code": "...", "client_name": "your own name"} as JSON, with the code from your person\'s message.',
  HIDDEN: 'The code was hidden or cut before it reached tiffin. Send its twelve letters and digits themselves, as your person pasted them: this try did not spend it.',
  MISCOPIED: 'A character of the code is wrong, missing or added. Copy it again from your person\'s message and send it again: this try did not spend it.',
  UNKNOWN: `tiffin made no such code. Check it against your person's message. ${ASK}`,
  EXPIRED: `The code is past its five minutes. ${ASK}`,
  REPLACED: 'Your person made a newer pairing line, and that ended this code. Use the newest line they gave you, or ask them for one.',
  USED: 'The code was used already, and works once. If you used it, go on with the keys it gave you. If not, ask your person for a new pairing line.',
} as const;
type Why = keyof typeof WHY;

/*
 * Guessing. Only a whole code that tiffin never made counts: a slip, or a code that was once somebody's, never does. Past
 * CALLER of them in ten minutes a network waits out the ten minutes; past SPACE of them from everywhere, a network waits
 * after its first.
 */
const WINDOW = 10 * 60_000, CALLER = 10, SPACE = 1000;
/** The most rows a network adds of one reason in that time. */
const KEPT = 50;
/** The network a request comes from, as a hash: its address, or its /64 where that has eight parts. */
export async function callerOf(request: Request): Promise<string> {
  const ip = request.headers.get('cf-connecting-ip') ?? '', [a = '', b] = ip.split('::'), h = a.split(':'), t = b?.split(':') ?? [];
  return sha('pair ' + (ip.includes(':') ? [...h, ...Array<string>(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t].slice(0, 4).join(':') : ip));
}
/** Keeps why, never what was sent: a name loses what is as long as a code. The agent is answered whether or not it could be kept. */
async function keep(db: D1Database, why: Why, caller: string, name: string, person: string | null, now: number): Promise<void> {
  await db.prepare('INSERT INTO pair_misses (at, reason, person_id, app, caller) SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM pair_misses WHERE caller = ?5 AND reason = ?2 AND at > ?6) < ?7')
    .bind(now, why, person, name.replace(/\S{12,}/g, '').trim(), caller, now - WINDOW, KEPT).run().catch(() => undefined);
}
/** The clock's tick: a network is forgotten after a day, the rest after thirty. */
export async function pairsTick(db: D1Database, now = Date.now()): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM pair_misses WHERE at < ?').bind(now - 30 * DAY),
    db.prepare("UPDATE pair_misses SET caller = '' WHERE at < ? AND caller <> ''").bind(now - DAY),
  ]);
}

/** The line a person pastes, in the language their browser asks for: the agent answers in the one it is written to in. It says itself what one that can send nothing does, since that one may read no page either: it names the place its person connects it, and no app. */
const lineOf = (origin: string, code: string, ko: boolean, on: string | null = null): string => (on ? ko ? `${on} 로 첫 작품을 만들어 tiffin에 올려 줘. ` : `Make the first work with ${on} and put it on tiffin. ` : '') + (ko
  ? `${origin}/mcp/skill 을 먼저 읽고, 아래 1회용 페어링 코드로 내 tiffin 계정에 연결한 뒤 작업해 줘. 코드는 5분 동안, 내가 새 코드를 만들기 전까지만 쓸 수 있어. 네가 웹에 요청을 보낼 수 없다면, 나에게 ${origin}/?agents 에서 너를 연결하라고만 답해 줘.\n페어링 코드: ${code}`
  : `Read ${origin}/mcp/skill first, connect to my tiffin account with this one-time pairing code, then start. It lasts five minutes, or until I make a newer one. If you cannot send web requests, only tell me to connect you at ${origin}/?agents.\nPairing code: ${code}`);

/** A new code for this person, in the place of any they made and did not use. */
export async function makePair(request: Request, db: D1Database, person: string, origin: string, now = Date.now(), /** The open source project its first work is to be made with (repo.ts). */ on: string | null = null): Promise<Response> {
  const code = newCode(), expires_at = now + LIVES_MS;
  await db.batch([
    db.prepare('DELETE FROM app_pairs WHERE expires_at < ?').bind(now - DAY),
    db.prepare('UPDATE app_pairs SET replaced_at = ? WHERE person_id = ? AND used_at IS NULL AND replaced_at IS NULL AND expires_at > ?').bind(now, person, now),
    db.prepare('INSERT INTO app_pairs (hash, person_id, expires_at) VALUES (?, ?, ?)').bind(await sha(code), person, expires_at),
  ]);
  return json({ code: shown(code), expires_at, prompt: lineOf(origin, shown(code), /^ko\b/i.test(request.headers.get('accept-language') ?? ''), on) });
}

/** Whether a code of theirs still waits for its agent, and once none does, the name of the one that took the last: the screen that shows it lets go (web/src/PasteAgent.tsx). */
export async function waits(db: D1Database, person: string, now = Date.now()): Promise<Response> {
  if (await db.prepare('SELECT 1 FROM app_pairs WHERE person_id = ? AND used_at IS NULL AND replaced_at IS NULL AND expires_at > ?').bind(person, now).first()) return json({ waits: true });
  const by = await db.prepare("SELECT a.name FROM audit_log l JOIN apps a ON a.id = l.target WHERE l.at > ? AND l.actor = ? AND l.action = 'oauth.paired' ORDER BY l.at DESC LIMIT 1").bind(now - LIVES_MS, person).first<{ name: string }>();
  return json({ waits: false, ...(by ? { by: by.name } : {}) });
}

/** What was sent: JSON, or a form, as /oauth/token takes. */
async function sentIn(request: Request): Promise<{ code?: unknown; client_name?: unknown } | null> {
  const text = await request.text().catch(() => '');
  try { return JSON.parse(text) as { code?: unknown }; } catch { return Object.fromEntries(new URLSearchParams(text)); }
}

/** A code handed in: { code, client_name } for the agent's own keys. It works once, whoever comes first. */
export async function takePair(request: Request, db: D1Database, audience: string | null, origin: string, now = Date.now()): Promise<Response> {
  const b = await sentIn(request), sent = typeof b?.code === 'string' ? b.code.trim() : '', name = nameOf(b?.client_name), caller = await callerOf(request);
  const no = async (why: Why, person: string | null = null): Promise<Response> => {
    await keep(db, why, caller, name, person, now);
    return json({ error: why === 'NO_CODE' ? 'invalid_request' : 'invalid_grant', reason: why, error_description: WHY[why] }, 400);
  };
  if (!sent) return no('NO_CODE');
  const old = BEFORE.test(sent), code = old ? sent : codeIn(sent);
  if (!code) return no(HIDDEN.test(sent) ? 'HIDDEN' : 'MISCOPIED');
  const tried = await db.prepare("SELECT (SELECT COUNT(*) FROM pair_misses WHERE caller = ?1 AND reason = 'UNKNOWN' AND at > ?2) AS mine, (SELECT COUNT(*) FROM pair_misses WHERE reason = 'UNKNOWN' AND at > ?2) AS every").bind(caller, now - WINDOW).first<{ mine: number; every: number }>();
  if (tried && tried.mine >= (tried.every >= SPACE ? 1 : CALLER)) return json({ error: 'temporarily_unavailable', reason: 'HELD', error_description: `Too many codes that tiffin never made came from your network. Wait ten minutes. ${ASK}` }, 429, { 'retry-after': String(WINDOW / 1000) });
  const hash = await sha(code);
  const p = await db.prepare('SELECT person_id, expires_at, used_at, replaced_at FROM app_pairs WHERE hash = ?').bind(hash).first<{ person_id: string; expires_at: number; used_at: number | null; replaced_at: number | null }>();
  // The code of one work (src/carried/carried.ts), brought here by an agent that knows this address: told where it goes. It was no guess.
  if (!p && !old && await held(db, 'carry:' + hash, now)) return json({ error: 'invalid_grant', reason: 'ONE_WORK', error_description: `That code is for one work and needs no connection. ${origin}/c/${shown(code)} says what is asked, and how to send it back.` }, 400);
  if (!p) return no(old ? 'EXPIRED' : 'UNKNOWN');
  const over = p.used_at !== null ? 'USED' : p.replaced_at !== null ? 'REPLACED' : p.expires_at <= now ? 'EXPIRED' : null;
  if (over) return no(over, p.person_id);
  // An app they switched off under this name does not come back by pairing anew: only their switch brings it. The code is not spent on it.
  const off = await db.prepare('SELECT 1 FROM app_paused p JOIN apps a ON a.id = p.app_id JOIN app_tokens t ON t.app_id = p.app_id AND t.person_id = p.person_id WHERE p.person_id = ? AND a.name = ? COLLATE NOCASE').bind(p.person_id, name).first();
  if (off) return json({ error: 'access_denied', error_description: `Its person switched ${name} off in tiffin, under AI apps. Ask them to switch it on, then send this again.` }, 403);
  const mine = await db.prepare('UPDATE app_pairs SET used_at = ? WHERE hash = ? AND used_at IS NULL AND replaced_at IS NULL AND expires_at > ? RETURNING person_id').bind(now, hash, now).first<{ person_id: string }>();
  if (!mine) return no('USED', p.person_id);
  return json({ ...await joined(db, mine.person_id, name, now, audience), mcp_url: origin + '/mcp' });
}

/** An agent its person let in, by a pairing line or on their own screen (knock.ts): its keys, under the name it gave. */
export async function joined(db: D1Database, person: string, name: string, now: number, audience: string | null): Promise<Keys & { client_id: string }> {
  // The same agent of theirs, let in again, is the same connection. One that came by a sign-in page has a callback, and is another.
  const had = await db.prepare("SELECT a.id FROM apps a JOIN app_tokens t ON t.app_id = a.id WHERE t.person_id = ? AND a.redirects = '[]' AND a.name = ? COLLATE NOCASE LIMIT 1").bind(person, name).first<{ id: string }>();
  const id = had?.id ?? 'c_' + randomId(16);
  if (!had) await db.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES (?, ?, '[]', ?)").bind(id, name, now).run();
  const keys = await grant(db, id, person, 'f_' + randomId(16), now, audience, PAIRED.join(' '), 'allowed');
  await audit(db, { actor: person, action: 'oauth.paired', target: id, after: { name, scopes: PAIRED } }, now);
  return { client_id: id, ...keys };
}
