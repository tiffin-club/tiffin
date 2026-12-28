import { makeWords, tongueAt, type Dictionary, type WordsEnv, type WordsMsg } from '../src/tongue/keep.js';
import { TONGUES } from '../src/tongue/which.js';
import { d1 } from './d1.js';

/** What the stand-in engine makes of a string: the tongue asked for, and the string with no letter of Hangul left in it. */
export const put = (into: string, s: string): string => `${into.slice(0, 2)}:${s.replace(/[가-힣]/g, (c) => c.codePointAt(0)!.toString(36))}`;
export const NOW = Date.UTC(2026, 11, 27, 9), HTML = '<!doctype html><html lang="en"><head><title>x</title></head><body><h1>해녀의 한 숨</h1><button>다시 시작</button><p>LISTEN</p><script>say("남은 숨")</script></body></html>';
type Call = { into: string; words: string[]; eg: string[]; again?: true; known?: Record<string, string> };
/** Works in a database and a store, a box that plays them and an engine that translates by putting the tongue before a string. */
export function world(over: Partial<WordsEnv> = {}) {
  const { db, raw } = d1(), kept = new Map<string, string>(), calls: Call[] = [], heard: string[] = [], sent: WordsMsg[] = [];
  const engine = { down: false, usage: undefined as { input_tokens: number; output_tokens: number } | undefined, says: (s: string, into: string): string | null => put(into, s) }, box: { said: string[] | null } = { said: ['해녀의 한 숨', '깊이 12 m'] };
  raw.prepare("INSERT INTO people (id, email, created_at) VALUES ('p1', 'p1@example.com', 0)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, cadence, made_at, asked_at) VALUES ('tr_1', 'p1', 'k', 's', 'weekly', 0, 0)").run();
  const R2 = {
    put: async (k: string, v: string) => { kept.set(k, v); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, json: async () => JSON.parse(kept.get(k)!), arrayBuffer: async () => new TextEncoder().encode(kept.get(k)!).buffer } : null),
    delete: async (k: string | string[]) => { for (const one of [k].flat()) kept.delete(one); },
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, size: kept.get(key)!.length })) }),
  } as unknown as R2Bucket;
  const CSIDE = { fetch: async (_u: string, init: RequestInit) => { heard.push(new Headers(init.headers).get('x-box')!); return box.said ? Response.json({ outs: [{ ok: true, outputs: [box.said] }] }) : new Response('', { status: 504 }); } } as unknown as Fetcher;
  const env: WordsEnv = { DB: db, R2, CSIDE, TRANSLATES: 'on', ANTHROPIC_API_KEY: 'k', WORDS: { send: async (m: WordsMsg) => { sent.push(m); } } as unknown as Queue<WordsMsg>, ...over };
  const get = (async (_u: string, init: RequestInit) => {
    if (engine.down) return new Response('busy', { status: 529 });
    const { into, words, again, known } = JSON.parse((JSON.parse(String(init.body)) as { messages: { content: string }[] }).messages[0]!.content) as Omit<Call, 'words' | 'eg'> & { words: { i: number; s: string; eg?: string }[] };
    calls.push({ into, words: words.map((w) => w.s), eg: words.flatMap((w) => w.eg ?? []), ...(again && { again }), ...(known && { known }) });
    return Response.json({ stop_reason: 'end_turn', usage: engine.usage, content: [{ type: 'text', text: JSON.stringify({ out: words.map(({ i, s }) => ({ i, t: engine.says(s, into) })).filter((x) => x.t !== null) }) }] });
  }) as unknown as typeof fetch;
  const page = (id: string, o: { lounge?: boolean; link?: number; html?: string; title?: string } = {}) => {
    raw.prepare('INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, lounge_at, link_gen) VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?)').run(id, 'tr_1', 'p1', o.title ?? '해녀의 한 숨', '#000', o.lounge ? 5 : null, o.link ?? 1);
    kept.set(`pages/${id}/index.html`, o.html ?? HTML); version(id, 1);
  };
  const version = (id: string, v: number) => raw.prepare("INSERT INTO page_versions (page_id, version, title, color, html_sha, files, by, via, at) VALUES (?, ?, 't', '#000', 'h', '{}', 'person', 'app', 1)").run(id, v);
  const row = (id: string) => raw.prepare('SELECT * FROM page_words WHERE page_id = ?').get(id) as { version: number; engine: string; state: string; made: string; asked: string; goes: number; next_at: number | null } | undefined;
  const dictionary = (id: string, to: (typeof TONGUES)[number]) => (kept.has(tongueAt(id, to)) ? (JSON.parse(kept.get(tongueAt(id, to))!) as Dictionary).words : null);
  return { env, raw, kept, calls, heard, sent, engine, box, page, version, row, dictionary, make: (id: string, to?: (typeof TONGUES)[number], now = NOW) => makeWords(env, id, to, now, get) };
}
