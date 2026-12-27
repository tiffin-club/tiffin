import { hearAsks, untell, type Waiting } from '../ask/asks.js';
import { addedSaid, hearMore, keyOf, unhear } from '../ask/talk.js';
import { quoted } from '../safety/outside.js';
import { NEED } from './events.js';
import { appMay, sha, WAITS_MS } from './oauth.js';

/*
 * How an app with no address of its own on the web (one in a terminal, or on the person's own machine) hears what they say in
 * tiffin as they say it. take_ask gives it an address to ask at, unless it wants the list alone; the answer is held until they say something it may take, and
 * then says what. A command in the background asks again and again, and ends with the words, so no turn of the app's model
 * goes to waiting. Being told is not taking: it takes the ask with take_ask, as any app does.
 *
 * The key is in the address and opens nothing else: the words said to this app, or to none by name, for a day, and only while
 * the app may still act for the person.
 */
const DAY = 24 * 60 * 60_000, LOOK_MS = 1000, LOOKS = 45, WAITS_MOST = 10;
const PATH = /^\/mcp\/wait\/([0-9a-f]{64})$/;

/** The asks an app may take, as it reads them: a long one by how it begins, and whole once it is taken. */
const BEGINS = 400, begins = (words: string): string => { const all = [...words]; return all.length > BEGINS ? all.slice(0, BEGINS).join('') + '… (the rest as you take it)' : words; };
export const waits = (all: readonly Waiting[]): string => ['Said to a work in tiffin, and waiting for an AI of theirs (take_ask takes one):', ...all.map((a) => `${a.id}, on ${a.page} ("${quoted(a.title, 80)}"): "${begins(a.words)}"`)].join('\n');

/** An address for this app to wait at, and how. */
export async function startWait(db: D1Database, who: { person: string; app: string }, origin: string, now = Date.now()): Promise<string> {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
  const hash = await sha(key);
  await db.batch([
    db.prepare('INSERT INTO ask_waits (hash, person_id, app_id, made_at, until) VALUES (?, ?, ?, ?, ?)').bind(hash, who.person, who.app, now, now + DAY),
    // Those listened at stay before those only given out, and this one stays to be listened at.
    db.prepare('DELETE FROM ask_waits WHERE until < ?1 OR (person_id = ?2 AND hash <> ?4 AND hash NOT IN (SELECT hash FROM ask_waits WHERE person_id = ?2 ORDER BY COALESCE(seen_at, 0) > ?1 - ?5 DESC, made_at DESC, rowid DESC LIMIT ?3))').bind(now, who.person, WAITS_MOST, hash, WAITS_MS),
  ]);
  return `To hear what they say next as they say it, where your session can leave a command running in the background and goes on when it ends, run this there:
while :; do r=$(curl -s -m 70 -w '\\n%{http_code}' '${origin}/mcp/wait/${key}'); case "$r" in *200|*4??) printf '%s\\n' "\${r%????}"; break;; esac; sleep 2; done
It ends with what they said. Take that with take_ask, make it, and run it again for the next. The address is yours alone, and lasts a day.`;
}

/** The address an app waits at: 200 with what they said, 204 where nothing was in this while, 410 once it opens nothing. Null for any other address. */
export async function waitFor(request: Request, env: { DB?: D1Database; PLACE?: string }, nap: (ms: number) => Promise<unknown> = (ms) => new Promise((r) => setTimeout(r, ms)), looks = LOOKS): Promise<Response | null> {
  const key = PATH.exec(new URL(request.url).pathname)?.[1];
  if (!key || !env.DB || request.method !== 'GET') return null;
  const answer = (status: number, body: string | null = null): Response => new Response(body, { status, headers: { 'cache-control': 'no-store', ...(body ? { 'content-type': 'text/plain; charset=utf-8' } : {}) } });
  const db = env.DB, now = Date.now(), hash = await sha(key), w = await db.prepare('UPDATE ask_waits SET seen_at = ?2 WHERE hash = ?1 AND until > ?2 RETURNING person_id, app_id, told, (SELECT name FROM apps WHERE id = app_id) AS app').bind(hash, now).first<{ person_id: string; app_id: string; told: string | null; app: string }>();
  if (!w || await appMay(db, w.person_id, w.app_id, NEED, now) !== 'may') return answer(410, 'This address no longer opens. take_ask gives another, while the person has you connected to tiffin.');
  // The line may have dropped under the last answer: what was in it and is not taken is given again, once.
  const last: string[] = w.told ? JSON.parse(w.told) : [];
  if (last.length) await Promise.all([untell(db, w.person_id, w.app, last), unhear(db, last)]);
  const gave = (ids: string[]): Promise<unknown> => db.prepare('UPDATE ask_waits SET told = ? WHERE hash = ?').bind(ids.length ? JSON.stringify(ids) : null, hash).run();
  for (let i = 0; i < looks; i++) {
    if (i) await nap(LOOK_MS);
    const [said, more] = await Promise.all([hearAsks(db, w.person_id, env.PLACE ?? '', w.app), hearMore(db, w.person_id, w.app)]);
    if (said.length || more.length) { await gave([...said.map((a) => a.id), ...more.map(keyOf)].filter((id) => !last.includes(id))); return answer(200, [...(said.length ? [waits(said)] : []), ...(more.length ? [addedSaid(more)] : [])].join('\n')); }
  }
  if (last.length) await gave([]);
  return answer(204);
}
