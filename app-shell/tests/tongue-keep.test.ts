import { describe, expect, it } from 'vitest';
import { erasePage } from '../src/page/bundle.js';
import { BOX } from '../src/tongue/hear.js';
import { CALLS_A_DAY, HOLD_MS, isWords, makeWords, sendWords, tongueAt, wordsAt, wordsDue, type Dictionary, type WordsEnv, type WordsMsg } from '../src/tongue/keep.js';
import { ENGINE } from '../src/tongue/translate.js';
import { TONGUES } from '../src/tongue/which.js';
import worker from '../src/core.js';
import { d1 } from './d1.js';

/*
 * A work's translations, kept beside it (src/tongue/keep.ts): made once for a work in the Lounge, only of what is new when
 * it changes, never of a work in its owner's Mine alone, and gone with the page.
 */
const NOW = Date.UTC(2026, 11, 27, 9), HTML = '<!doctype html><html lang="en"><head><title>x</title></head><body><h1>해녀의 한 숨</h1><button>다시 시작</button><p>LISTEN</p><script>say("남은 숨")</script></body></html>';
type Call = { into: string; words: string[] };
function world(over: Partial<WordsEnv> = {}) {
  const { db, raw } = d1(), kept = new Map<string, string>(), calls: Call[] = [], heard: string[] = [], sent: WordsMsg[] = [];
  const engine = { down: false, says: (s: string, into: string): string | null => `${into.slice(0, 2)}:${s}` }, box: { said: string[] | null } = { said: ['해녀의 한 숨', '깊이 12 m'] };
  raw.prepare("INSERT INTO people (id, email, created_at) VALUES ('p1', 'p1@example.com', 0)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, cadence, made_at, asked_at) VALUES ('tr_1', 'p1', 'k', 's', 'weekly', 0, 0)").run();
  const R2 = {
    put: async (k: string, v: string) => { kept.set(k, v); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, json: async () => JSON.parse(kept.get(k)!), arrayBuffer: async () => new TextEncoder().encode(kept.get(k)!).buffer } : null),
    delete: async (k: string | string[]) => { for (const one of [k].flat()) kept.delete(one); },
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, size: kept.get(key)!.length })) }),
  } as unknown as R2Bucket;
  const CSIDE = { fetch: async (_u: string, init: RequestInit) => { heard.push(new Headers(init.headers).get('x-box')!); return box.said ? Response.json({ outs: [{ ok: true, outputs: [box.said] }] }) : new Response('', { status: 504 }); } } as unknown as Fetcher;
  const env: WordsEnv = { DB: db, R2, CSIDE, ANTHROPIC_API_KEY: 'k', WORDS: { send: async (m: WordsMsg) => { sent.push(m); } } as unknown as Queue<WordsMsg>, ...over };
  const get = (async (_u: string, init: RequestInit) => {
    if (engine.down) return new Response('busy', { status: 529 });
    const { into, words } = JSON.parse((JSON.parse(String(init.body)) as { messages: { content: string }[] }).messages[0]!.content) as { into: string; words: { i: number; s: string }[] };
    calls.push({ into, words: words.map((w) => w.s) });
    return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ out: words.map(({ i, s }) => ({ i, t: engine.says(s, into) })).filter((x) => x.t !== null) }) }] });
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

describe('the translations of a work', () => {
  it('are made of a work in the Lounge, in every tongue but its own, once', async () => {
    const w = world(); w.page('pg_a', { lounge: true });
    expect(await w.make('pg_a')).toBe('ready');
    expect(w.heard).toEqual([BOX]);
    expect(w.dictionary('pg_a', 'ja')).toEqual({ '해녀의 한 숨': 'Ja:해녀의 한 숨', '다시 시작': 'Ja:다시 시작', LISTEN: 'Ja:LISTEN', '깊이 {0} m': 'Ja:깊이 {0} m', '남은 숨': 'Ja:남은 숨' });
    expect(Object.keys(w.dictionary('pg_a', 'en')!)).not.toContain('LISTEN');
    expect(w.dictionary('pg_a', 'ko')).toBeNull();
    const r = w.row('pg_a')!, made = JSON.parse(r.made) as Record<string, unknown>;
    expect([r.state, r.version, r.engine, r.goes, r.next_at]).toEqual(['ready', 1, ENGINE, 0, null]);
    expect(Object.keys(made).sort()).toEqual([...TONGUES].sort());
    expect([made.ko, made.ja]).toEqual([{ n: 0 }, { n: 5, title: 'Ja:해녀의 한 숨' }]);
    const n = w.calls.length;
    expect(n).toBe(TONGUES.length - 1);
    expect(await w.make('pg_a')).toBe('idle');
    expect([w.calls.length, w.heard.length]).toEqual([n, 1]);
  });

  it('are never made of a work nobody else can open, and its words go nowhere', async () => {
    const w = world(); w.page('pg_mine', { link: 0 }); w.page('pg_link'); w.page('pg_gone', { lounge: true });
    w.raw.prepare("UPDATE pages SET deleted_at = 1 WHERE id = 'pg_gone'").run();
    for (const [id, to] of [['pg_mine', undefined], ['pg_mine', 'ja'], ['pg_link', undefined], ['pg_gone', undefined], ['pg_none', undefined]] as const) expect(await w.make(id, to), id).toBe('idle');
    expect([w.calls, w.heard, [...w.kept.keys()].filter((k) => k.startsWith('tongues/'))]).toEqual([[], [], []]);
  });

  it('are made of a work opened by its link in the tongues it was opened in', async () => {
    const w = world(); w.page('pg_link');
    expect(await w.make('pg_link', 'ja')).toBe('ready');
    expect(await w.make('pg_link', 'ja')).toBe('idle');
    expect(await w.make('pg_link', 'en')).toBe('ready');
    expect([w.heard.length, w.calls.map((c) => c.into)]).toEqual([1, ['Japanese', 'American English']]);
  });

  it('keep what they had when the work changes, and ask only for what is new', async () => {
    const w = world(); w.page('pg_a', { lounge: true }); await w.make('pg_a');
    w.calls.length = 0; w.version('pg_a', 2); w.kept.set('pages/pg_a/index.html', HTML.replace('다시 시작', '한 번 더'));
    expect(await wordsDue(w.env, NOW)).toEqual(['pg_a']);
    expect(await w.make('pg_a')).toBe('ready');
    expect(w.calls.find((c) => c.into === 'Japanese')!.words).toEqual(['한 번 더']);
    expect(Object.keys(w.dictionary('pg_a', 'ja')!)).not.toContain('다시 시작');
    expect(w.row('pg_a')!.version).toBe(2);
  });

  it('stand as they were made when the engine stops answering, and only the rest is asked for again', async () => {
    const w = world(), many = Array.from({ length: 100 }, (_, i) => `<p>${String.fromCodePoint(0xac00 + i * 30)}말</p>`).join('');
    w.page('pg_link', { html: `<html><body>${many}</body></html>` }); w.box.said = [];
    const says = w.engine.says; let n = 0;
    w.engine.says = (s, into) => { if (++n === 80) w.engine.down = true; return says(s, into); };
    await expect(w.make('pg_link', 'ja')).rejects.toThrow('529');
    expect([w.row('pg_link')!.state, Object.keys(w.dictionary('pg_link', 'ja')!).length]).toEqual(['waiting', 80]);
    w.engine.down = false; w.calls.length = 0;
    expect(await w.make('pg_link', 'ja', NOW + 1000)).toBe('ready');
    expect([w.calls.flatMap((c) => c.words).length, w.heard.length]).toEqual([21, 1]);
  });

  it('leave a string as it is where none came back, asked for twice', async () => {
    const w = world(); w.page('pg_link'); w.engine.says = (s) => (s === '다시 시작' ? null : s === '깊이 {0} m' ? 'deep' : 'said');
    await w.make('pg_link', 'en');
    expect(w.dictionary('pg_link', 'en')).toMatchObject({ '다시 시작': '', '깊이 {0} m': '', '남은 숨': 'said' });
    expect(w.calls.map((c) => c.words.length)).toEqual([4, 2]);
  });

  it('are made from the work\'s files where no box plays it, and it is played another time', async () => {
    const w = world(); w.page('pg_a', { lounge: true }); w.box.said = null;
    expect(await w.make('pg_a')).toBe('later');
    expect(Object.keys(w.dictionary('pg_a', 'ja')!)).toEqual(['해녀의 한 숨', '다시 시작', 'LISTEN', '남은 숨']);
    const next = w.row('pg_a')!.next_at!;
    expect(await wordsDue(w.env, next - 1)).toEqual([]);
    expect(await wordsDue(w.env, next)).toEqual(['pg_a']);
    w.box.said = ['깊이 3 m']; w.calls.length = 0;
    expect(await w.make('pg_a', undefined, next)).toBe('ready');
    expect(w.calls.find((c) => c.into === 'Japanese')!.words).toEqual(['깊이 {0} m']);
  });

  it('are made by one go at a time; one that died is taken up again', async () => {
    const w = world(); w.page('pg_link');
    w.raw.prepare("INSERT INTO page_words (page_id, version, engine, state, next_at, at) VALUES ('pg_link', 1, ?, 'making', ?, 1)").run(ENGINE, NOW + HOLD_MS);
    expect(await w.make('pg_link', 'ja')).toBe('idle');
    expect([w.calls, JSON.parse(w.row('pg_link')!.asked)]).toEqual([[], ['ja']]);
    expect(await w.make('pg_link', 'en', NOW + HOLD_MS)).toBe('ready');
    expect(w.calls.map((c) => c.into).sort()).toEqual(['American English', 'Japanese']);
  });

  it('wait for the next day where the day\'s are all asked for', async () => {
    const w = world(); w.page('pg_a', { lounge: true });
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES ('words', '2026-12-27', ?)").run(CALLS_A_DAY);
    expect(await w.make('pg_a')).toBe('later');
    expect([w.calls, w.row('pg_a')!.next_at]).toEqual([[], Date.UTC(2026, 11, 28)]);
  });

  it('are gone with the page', async () => {
    const w = world(); w.page('pg_a', { lounge: true }); await w.make('pg_a');
    expect([...w.kept.keys()].some((k) => k.startsWith(wordsAt('pg_a')))).toBe(true);
    await erasePage(w.env as never, 'p1', 'pg_a');
    expect([[...w.kept.keys()], w.row('pg_a')]).toEqual([[], undefined]);
  });

  it('are not there, and nothing else changes, where there is no key', async () => {
    const w = world({ ANTHROPIC_API_KEY: undefined }); w.page('pg_a', { lounge: true });
    await sendWords(w.env, 'pg_a');
    expect([await w.make('pg_a'), await wordsDue(w.env, NOW), w.sent, w.heard, w.row('pg_a')]).toEqual(['idle', [], [], [], undefined]);
  });

  it('are asked for through a queue of their own', async () => {
    const w = world(); w.page('pg_mine', { link: 0 });
    expect([isWords({ words: 'pg_a' }), isWords({ look: 'pg_a' }), isWords(null)]).toEqual([true, false, false]);
    const done: string[] = [];
    await worker.queue({ messages: [{ body: { words: 'pg_mine' }, attempts: 1, ack: () => done.push('ack'), retry: () => done.push('retry') }] } as never, w.env as never);
    expect(done).toEqual(['ack']);
  });
});
