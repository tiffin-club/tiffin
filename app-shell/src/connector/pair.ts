import { randomId } from '../account/google.js';
import { audit } from '../admin/audit.js';
import { grant, nameOf, sha, type Scope } from './oauth.js';

/*
 * One-tap pairing (owner 2026-12-24): for an agent that can fetch an address and cannot open a sign-in page or hold an MCP
 * setting (Pickle, Hermes, a plain chat). Its person makes a code here, signed in, and pastes the line that carries it; the
 * agent hands the code in and is given the same keys the consent screen gives, renewed and switched off the same way
 * (oauth.ts). No consent screen is shown, so it holds no more than making and changing pages and commenting in the Lounge: what it is refused past that,
 * the person allows on the doctor's page.
 */
const LIVES_MS = 5 * 60_000;
/** What a paired agent may do; the button that makes the line says it (web/src/PasteAgent.tsx PAIRS). */
export const PAIRED: readonly Scope[] = ['pages:create', 'pages:edit', 'comments'];
const CODE = /^tf_pair_[A-Za-z0-9_-]{40,64}$/;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** The line a person pastes, in the language their browser asks for: the agent answers in the one it is written to in. */
const lineOf = (origin: string, code: string, ko: boolean): string => ko
  ? `${origin}/mcp/skill 을 먼저 읽고, 아래 1회용 페어링 코드로 내 tiffin 계정에 연결한 뒤 작업해 줘.\n페어링 코드: ${code}`
  : `Read ${origin}/mcp/skill first, connect to my tiffin account with this one-time pairing code, then start.\nPairing code: ${code}`;

/** A new code for this person, in the place of any they made and did not use. */
export async function makePair(request: Request, db: D1Database, person: string, origin: string, now = Date.now()): Promise<Response> {
  const code = 'tf_pair_' + randomId(32), expires_at = now + LIVES_MS;
  await db.batch([
    db.prepare('DELETE FROM app_pairs WHERE expires_at < ? OR (person_id = ? AND used_at IS NULL)').bind(now, person),
    db.prepare('INSERT INTO app_pairs (hash, person_id, expires_at) VALUES (?, ?, ?)').bind(await sha(code), person, expires_at),
  ]);
  return json({ code, expires_at, prompt: lineOf(origin, code, /^ko\b/i.test(request.headers.get('accept-language') ?? '')) });
}

/** Whether a code of theirs still waits for its agent: the screen that shows it lets go once it is taken (web/src/PasteAgent.tsx). */
export async function waits(db: D1Database, person: string, now = Date.now()): Promise<Response> {
  return json({ waits: Boolean(await db.prepare('SELECT 1 FROM app_pairs WHERE person_id = ? AND used_at IS NULL AND expires_at > ?').bind(person, now).first()) });
}

/** A code handed in: { code, client_name } for the agent's own keys. It works once, whoever comes first. */
export async function takePair(request: Request, db: D1Database, audience: string | null, origin: string, now = Date.now()): Promise<Response> {
  const b = await request.json().catch(() => null) as { code?: unknown; client_name?: unknown } | null;
  const code = typeof b?.code === 'string' ? b.code.trim() : '';
  if (!CODE.test(code)) return json({ error: 'invalid_grant' }, 400);
  const hash = await sha(code), name = nameOf(b?.client_name);
  const whose = await db.prepare('SELECT person_id FROM app_pairs WHERE hash = ? AND used_at IS NULL AND expires_at > ?').bind(hash, now).first<{ person_id: string }>();
  if (!whose) return json({ error: 'invalid_grant' }, 400);
  // An app they switched off under this name does not come back by pairing anew: only their switch brings it. The code is not spent on it.
  const off = await db.prepare('SELECT 1 FROM app_paused p JOIN apps a ON a.id = p.app_id JOIN app_tokens t ON t.app_id = p.app_id AND t.person_id = p.person_id WHERE p.person_id = ? AND a.name = ? COLLATE NOCASE').bind(whose.person_id, name).first();
  if (off) return json({ error: 'access_denied', error_description: `Its person switched ${name} off in tiffin, under AI apps. Ask them to switch it on, then send this again.` }, 403);
  const mine = await db.prepare('UPDATE app_pairs SET used_at = ? WHERE hash = ? AND used_at IS NULL AND expires_at > ? RETURNING person_id').bind(now, hash, now).first<{ person_id: string }>();
  if (!mine) return json({ error: 'invalid_grant' }, 400);
  // The same agent of theirs, paired again, is the same connection. One that came by a sign-in page has a callback, and is another.
  const had = await db.prepare("SELECT a.id FROM apps a JOIN app_tokens t ON t.app_id = a.id WHERE t.person_id = ? AND a.redirects = '[]' AND a.name = ? COLLATE NOCASE LIMIT 1").bind(mine.person_id, name).first<{ id: string }>();
  const id = had?.id ?? 'c_' + randomId(16);
  if (!had) await db.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES (?, ?, '[]', ?)").bind(id, name, now).run();
  const keys = await grant(db, id, mine.person_id, 'f_' + randomId(16), now, audience, PAIRED.join(' '), 'allowed');
  await audit(db, { actor: mine.person_id, action: 'oauth.paired', target: id, after: { name, scopes: PAIRED } }, now);
  return json({ client_id: id, ...keys, mcp_url: origin + '/mcp' });
}
