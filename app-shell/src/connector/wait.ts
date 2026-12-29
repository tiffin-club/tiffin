import { hearAsks, untell, type Unfinished, type Waiting } from '../ask/asks.js';
import { PROPOSED } from '../ask/proposed.js';
import { quoted } from '../safety/outside.js';
import { hold, type BellEnv } from './bell.js';
import { NEED } from './events.js';
import { appMay, sha, WAITS_MS } from './oauth.js';

/*
 * How an app that cannot be called (one in a terminal, or on the person's own machine) hears what they say in tiffin as they
 * say it. take_ask gives it an address, unless it wants the list alone; the answer to it is held open, quiet, until the person's
 * bell is rung (bell.ts), and then says what they said. A command in the background holds it, and ends with the words, so no turn
 * of the app's model goes to waiting, and nothing here runs while nobody speaks. Being told is not taking: it takes the ask with
 * take_ask, as any app does.
 *
 * The key is in the address and opens nothing else: the words said to this app, or to none by name, and only while the app may
 * still act for the person. It lasts for as long as it is listened at, a day from the last time and thirty in all.
 */
const DAY = 24 * 60 * 60_000, MOST = 30 * DAY, WAITS_MOST = 10;
/** How long one answer is held, and how often a line that is only quiet says it is there, so nothing between takes it for dead. */
export const HELD_MS = 10 * 60_000, BEAT_MS = 25_000;
const PATH = /^\/mcp\/hear\/([0-9a-f]{64})$/;
const OVER = 'This address no longer opens. take_ask gives another, while the person has you connected to tiffin.';

/** The asks an app may take, as it reads them: a long one by how it begins, and whole once it is taken. */
const BEGINS = 400, begins = (words: string): string => { const all = [...words]; return all.length > BEGINS ? all.slice(0, BEGINS).join('') + '… (the rest as you take it)' : words; };
export const waits = (all: readonly Waiting[]): string => ['Said to a work in tiffin, and waiting for an AI of theirs (take_ask takes one):', ...all.map((a) => `${a.id}, on ${a.page} ("${quoted(a.title, 80)}")${a.label ? `, button "${quoted(a.label, 60)}"` : ''}${a.proposed ? `, proposed by the work: ${JSON.stringify(a.words)}` : `: "${begins(a.words)}"`}${a.since ? `, and over it since: "${begins(a.since)}"` : ''}`), ...(all.some((a) => a.proposed) ? [`Proposed by the work: ${PROPOSED}`] : [])].join('\n');
const since = (ms: number): string => { const m = Math.floor(ms / 60_000); return m < 1 ? 'under a minute ago' : m < 120 ? `${m} minute${m === 1 ? '' : 's'} ago` : m < 2880 ? `${Math.floor(m / 60)} hours ago` : `${Math.floor(m / 1440)} days ago`; };
/** What a session took and did not finish, as another of theirs reads it: when to go on with it, and by which id. */
export const unfinished = (all: readonly Unfinished[], now = Date.now()): string => ['Taken before and not finished. Where it is you who has it, go on by the id you were given. Where that session is gone, or they ask you for it now, go on with it: take_ask with the id here.', ...all.map((a) => `${a.id}, on ${a.page} ("${quoted(a.title, 80)}")${a.proposed ? `, proposed by the work: ${JSON.stringify(a.words)}` : `: "${begins(a.words)}"`}; with ${quoted(a.app, 80)}, last heard from ${since(now - a.heard)}${a.working ? `, which had said "${quoted(a.working, 200)}"` : ''}`), ...(all.some((a) => a.proposed) ? [`Proposed by the work: ${PROPOSED}`] : [])].join('\n');

/** An address for this app to wait at, and how. */
export async function startWait(db: D1Database, who: { person: string; app: string }, origin: string, now = Date.now()): Promise<string> {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
  const hash = await sha(key);
  await db.batch([
    db.prepare('INSERT INTO ask_waits (hash, person_id, app_id, made_at, until) VALUES (?, ?, ?, ?, ?)').bind(hash, who.person, who.app, now, now + DAY),
    // Those listened at stay before those only given out, and this one stays to be listened at.
    db.prepare('DELETE FROM ask_waits WHERE until < ?1 OR (person_id = ?2 AND hash <> ?4 AND hash NOT IN (SELECT hash FROM ask_waits WHERE person_id = ?2 ORDER BY COALESCE(seen_at, 0) > ?1 - ?5 DESC, made_at DESC, rowid DESC LIMIT ?3))').bind(now, who.person, WAITS_MOST, hash, WAITS_MS),
  ]);
  return `To hear what they say next as they say it, where your session can leave a command running and goes on when it ends, run this in the background, with the longest time limit it takes:
until r=$(curl -sfNm 660 '${origin}/mcp/hear/${key}') && [ -n "$r" ]; do sleep 2; done; [ -n "$CODEX_THREAD_ID" ] && codex queue --thread "$CODEX_THREAD_ID" --message "$r" || printf '%s\\n' "$r"
It is quiet, and costs you nothing, until they speak; then it ends with their words. It needs the network: ask for that where your commands have none. Take that with take_ask, make it, and run it again. Where a command that ends does not bring you back, end it with one that does; for Codex it does already. The address is yours alone.`;
}

type Env = { DB?: D1Database; PLACE?: string } & BellEnv;
/** The address an app waits at: held open, quiet, and ended with what they said; ended empty after a while, for it to come again. Null for any other address. */
export async function waitFor(request: Request, env: Env, nap?: (ms: number) => Promise<unknown>, held = HELD_MS): Promise<Response | null> {
  const { pathname } = new URL(request.url), key = PATH.exec(pathname)?.[1];
  if (!key || !env.DB || request.method !== 'GET') return null;
  const say = (body: ReadableStream | string): Response => new Response(body, { headers: { 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8', 'x-accel-buffering': 'no' } });
  const db = env.DB, now = Date.now(), hash = await sha(key);
  // Held for so long from now, unless it is let go before (below).
  const w = await db.prepare('UPDATE ask_waits SET seen_at = ?2 + ?3, until = MIN(made_at + ?5, ?2 + ?4) WHERE hash = ?1 AND until > ?2 RETURNING person_id, app_id, told, (SELECT name FROM apps WHERE id = app_id) AS app').bind(hash, now, held, DAY, MOST).first<{ person_id: string; app_id: string; told: string | null; app: string }>();
  if (!w || await appMay(db, w.person_id, w.app_id, NEED, now) !== 'may') return say(OVER + '\n');
  // Held before it looks, so nothing said between the two is missed.
  const line = await hold(env, w.person_id, nap);
  // The line may have dropped under the last answer: what was in it and is not taken is given again, once.
  const last: string[] = w.told ? JSON.parse(w.told) : [];
  if (last.length) await untell(db, w.person_id, w.app, last);
  const gave = (ids: string[]): Promise<unknown> => db.prepare('UPDATE ask_waits SET told = ? WHERE hash = ?').bind(ids.length ? JSON.stringify(ids) : null, hash).run();
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>(), out = writable.getWriter(), text = new TextEncoder();
  const listen = async (): Promise<void> => {
    let again = last.length > 0, look = true;
    try {
      for (let at = Date.now(), beat = at, end = at + held; at < end; at = Date.now()) {
        if (look) {
          if (await appMay(db, w.person_id, w.app_id, NEED) !== 'may') { await out.write(text.encode(OVER + '\n')); return; }
          const said = await hearAsks(db, w.person_id, env.PLACE ?? '', w.app);
          if (said.length) { await gave(said.map((a) => a.id).filter((id) => !last.includes(id))); again = false; await out.write(text.encode(waits(said) + '\n')); return; }
        }
        look = await line.next(Math.min(beat + BEAT_MS, end) - at);
        if (Date.now() - beat >= BEAT_MS) { beat = Date.now(); await out.write(text.encode('\n')); }
      }
    } catch { /* It went away: it comes again, or it is not heard from. */ } finally {
      line.close();
      if (again) await gave([]);
      // That it hears them is said for a little while after, in which it comes again.
      await db.prepare('UPDATE ask_waits SET seen_at = ? WHERE hash = ?').bind(Date.now(), hash).run().catch(() => undefined);
      await out.close().catch(() => undefined);
    }
  };
  const done = listen();
  (env as { WAIT?: (p: Promise<unknown>) => void }).WAIT?.(done);
  return say(readable);
}
