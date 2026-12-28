import { stripGps } from '../make/gps.js';
import { bake, personOf, SESS } from './auth.js';
import { randomId } from './google.js';
import { dropTerms } from '../page/terms.js';
import { forgetGiven } from '../ask/says.js';
import { forgetPages } from '../page/bundle.js';
import { setOnlyMe } from '../page/byitself.js';
import { setSpinsBy } from '../page/door.js';
import { UNDECIDED_CHILD } from '../page/report.js';
import { forgetSquirrel } from '../squirrel/forget.js';
import { audit } from '../admin/audit.js';

/*
 * A person's profile (settings as campsite.ing has them, all but the animals): the name shown, their
 * photo, the tiffins they made, and deleting what tiffin keeps of them. Every change answers at once; the app moves
 * first and puts the old value back if refused (web/src/Profile.tsx).
 */
export interface ProfileEnv { DB?: D1Database; R2?: R2Bucket }
const json = (body: unknown, status = 200, cookies: string[] = []): Response => {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(JSON.stringify(body), { status, headers: h });
};
/** A photo as the app sends it: a square JPEG it made small (256 px), well under this. */
const PHOTO_MAX = 400_000;
const photoKey = (k: string): string => 'photos/' + k;
/** The four turns a person may keep (web/src/turning.ts TURNS). A cover or a cut kept before reads as the push. */
const TURNS = ['push', 'paper', 'cube', 'fade'];

export async function profile(request: Request, env: ProfileEnv): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const shown = path.match(/^\/photo\/([A-Za-z0-9_-]{16,64})$/);
  if (!shown && !/^\/api\/(name|photo|photo\/remove|delete|mine|turn|only-me|spins)$/.test(path)) return null;
  const db = env.DB;
  if (!db) return json({ error: 'NOT_HERE' }, 404);

  // A photo is anyone's to see, as a face is in the app; its address is a random key, not the person.
  if (shown && request.method === 'GET') {
    const o = env.R2 ? await env.R2.get(photoKey(shown[1]!)) : null;
    if (!o) return new Response('Not found', { status: 404 });
    return new Response(o.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
  }
  if (request.method === 'POST' && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, db);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  const own = async (): Promise<string | null> => (await db.prepare('SELECT photo FROM people WHERE id = ?').bind(p.id).first<{ photo: string | null }>())?.photo ?? null;
  const dropOwn = async (): Promise<void> => { const k = await own(); if (k && k !== 'none') await env.R2?.delete(photoKey(k)); };

  if (path === '/api/mine' && request.method === 'GET') {
    const rows = (await db.prepare('SELECT id, name, data FROM tiffins WHERE made_by = ? ORDER BY made_at DESC LIMIT 50').bind(p.id).all<{ id: string; name: string; data: string }>()).results;
    return json({ tiffins: rows.map((r) => ({ id: r.id, name: r.name, pages: 1 + ((JSON.parse(r.data) as { pieces?: string[] }).pieces?.length ?? 0) })) });
  }
  if (path === '/api/name' && request.method === 'POST') {
    const name = String(((await request.json().catch(() => ({}))) as { name?: unknown }).name ?? '').replace(/\s+/g, ' ').trim();
    if (name.length > 40) return json({ error: 'TOO_LONG' }, 400);
    await db.prepare('UPDATE people SET shown_name = ? WHERE id = ?').bind(name || null, p.id).run();
    return json({ ok: true, name: name || p.googleName });
  }
  // How their pages turn up and down (web/src/turning.ts), kept for every device they sign in on.
  if (path === '/api/turn' && request.method === 'POST') {
    const turn = String(((await request.json().catch(() => ({}))) as { turn?: unknown }).turn ?? '');
    if (!TURNS.includes(turn)) return json({ error: 'NO_SUCH_TURN' }, 400);
    await db.prepare('UPDATE people SET turn = ? WHERE id = ?').bind(turn, p.id).run();
    return json({ ok: true, turn });
  }
  // Their works stay in Mine, or may go to the Lounge by themselves (src/page/byitself.ts).
  if (path === '/api/only-me' && request.method === 'POST') {
    const on = ((await request.json().catch(() => ({}))) as { on?: unknown }).on === true;
    await setOnlyMe(db, p.id, on);
    return json({ ok: true, on });
  }
  // Their new works let others make spin-offs, or do not (src/page/door.ts).
  if (path === '/api/spins' && request.method === 'POST') {
    const on = ((await request.json().catch(() => ({}))) as { on?: unknown }).on === true;
    await setSpinsBy(db, p.id, on);
    return json({ ok: true, on });
  }
  if (path === '/api/photo' && request.method === 'POST') {
    if (!env.R2) return json({ error: 'NOT_HERE' }, 404);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length > PHOTO_MAX) return json({ error: 'TOO_BIG' }, 413);
    if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return json({ error: 'NOT_A_PHOTO' }, 400);
    stripGps(bytes);
    const key = randomId(18);
    await env.R2.put(photoKey(key), bytes, { httpMetadata: { contentType: 'image/jpeg' } });
    await dropOwn();
    await db.prepare('UPDATE people SET photo = ? WHERE id = ?').bind(key, p.id).run();
    return json({ ok: true, picture: '/photo/' + key });
  }
  if (path === '/api/photo/remove' && request.method === 'POST') {
    await dropOwn();
    await db.prepare("UPDATE people SET photo = 'none' WHERE id = ?").bind(p.id).run();
    return json({ ok: true });
  }
  // Everything tiffin keeps of the person goes, the tiffins kept for them and their pages too; the store tiffins they made stay, as the stores' own, held by no one.
  if (path === '/api/delete' && request.method === 'POST') {
    // Not while a person is still to decide about a page of theirs for a child's safety (src/page/report.ts).
    if (await db.prepare(`SELECT 1 FROM pages WHERE made_by = ? AND id IN (${UNDECIDED_CHILD})`).bind(p.id).first()) return json({ error: 'UNDER_REVIEW' }, 409);
    await dropOwn();
    // The pages made for them, bundles and all (src/page/bundle.ts), then what their tiffins hold.
    if (env.R2) await forgetGiven({ DB: db, R2: env.R2 }, 'person_id = ?1 OR page_id IN (SELECT id FROM pages WHERE made_by = ?1)', p.id);
    if (env.R2) await forgetPages({ DB: db, R2: env.R2 }, p.id);
    // What they dropped in for their journal, files and rows (src/squirrel/forget.ts).
    await forgetSquirrel({ DB: db, R2: env.R2 }, p.id);
    await db.batch([
      db.prepare('DELETE FROM alignment WHERE track_id IN (SELECT id FROM tracks WHERE person_id = ?)').bind(p.id),
      db.prepare('DELETE FROM page_state WHERE person_id = ?').bind(p.id),
      db.prepare('DELETE FROM page_seen WHERE person_id = ?').bind(p.id),
      db.prepare('DELETE FROM page_views WHERE viewer = ?').bind(p.id),
      ...dropTerms(db, 'SELECT id FROM pages WHERE made_by = ?', p.id),
      db.prepare('DELETE FROM pages WHERE made_by = ?').bind(p.id),
      db.prepare('DELETE FROM dataset_rows WHERE dataset_id IN (SELECT id FROM datasets WHERE person_id = ?)').bind(p.id),
      db.prepare('DELETE FROM hook_runs WHERE hook_id IN (SELECT id FROM hooks WHERE person_id = ?)').bind(p.id),
      db.prepare('DELETE FROM hooks WHERE person_id = ?').bind(p.id),
      db.prepare('DELETE FROM datasets WHERE person_id = ?').bind(p.id),
      db.prepare('DELETE FROM tracks WHERE person_id = ?').bind(p.id),
      ...['marks', 'published', 'plans', 'app_tokens', 'app_steps', 'event_subs', 'ask_waits', 'upload_misses', 'pair_misses', 'sessions', 'hermes_seats', 'hermes_lines', 'talk_lines', 'signals'].map((t) => db.prepare(`DELETE FROM ${t} WHERE person_id = ?`).bind(p.id)),
      db.prepare("DELETE FROM spend WHERE key LIKE '%:' || ?").bind(p.id),
      db.prepare('UPDATE tiffins SET made_by = NULL WHERE made_by = ?').bind(p.id),
      db.prepare('DELETE FROM people WHERE id = ?').bind(p.id),
    ]);
    // Only that it happened, under the id the person had: nothing of theirs is kept (A3).
    await audit(db, { actor: p.id, action: 'account.deleted', target: p.id });
    return json({ ok: true }, 200, [bake(SESS, '', 0)]);
  }
  return json({ error: 'NOT_FOUND' }, 404);
}
