import { describe, expect, it } from 'vitest';
import { SESS } from '../src/account/auth.js';
import { pages } from '../src/page/bundle.js';
import { linkKey } from '../src/page/link.js';
import { isWords, wordsDue } from '../src/tongue/keep.js';
import { world, put } from './tongue-world.js';

/*
 * A work opened by someone who reads another tongue: its play carries the words, in its own html and by the same check of who
 * may see it (src/tongue/keep.ts wordsFor). For everyone else it is the same page, byte for byte.
 */
const ORIGIN = 'https://staging.tiffin.club', MAKER = 'm'.repeat(32);
async function open(over = {}) {
  const w = world({ VAULT_SECRET: btoa('x'.repeat(32)), ...over } as never);
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(MAKER)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  w.raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hash, 'p1', Date.now() + 1e9);
  const get = async (path: string, maker = false): Promise<Response> => (await pages(new Request(ORIGIN + path, maker ? { headers: { cookie: `${SESS}=${MAKER}` } } : {}), { ...w.env, APP_ORIGIN: ORIGIN } as never))!;
  const text = async (path: string, maker = false): Promise<string> => (await get(path, maker)).text();
  /** The words a play carries; null where it carries none. */
  const given = async (path: string, maker = false) => { const m = /<script type="application\/json">(\{"to".*?)<\/script>/.exec(await text(path, maker)); return m ? JSON.parse(m[1]!) as { to: string; words: Record<string, string>; wait: boolean } : null; };
  return { ...w, get, text, given, key: (id: string) => linkKey(w.env as never, id, 1) };
}

describe('a play in another tongue', () => {
  it('carries the words of a Lounge work, and is the same page but for them', async () => {
    const w = await open(); w.page('pg_aaaaaaaaaaaa', { lounge: true }); await w.make('pg_aaaaaaaaaaaa', 'ja');
    const plain = await w.get('/play/pg_aaaaaaaaaaaa'), ja = await w.get('/play/pg_aaaaaaaaaaaa?hl=ja-JP');
    expect([...ja.headers]).toEqual([...plain.headers]);
    expect(ja.headers.get('content-security-policy')).toMatch(/^sandbox allow-scripts allow-pointer-lock; default-src 'none'/);
    const a = await plain.text(), b = await ja.text(), g = await w.given('/play/pg_aaaaaaaaaaaa?hl=ja');
    expect(g).toMatchObject({ to: 'ja', wait: false, words: { '다시 시작': put('Ja', '다시 시작'), '깊이 {0} m': put('Ja', '깊이 {0} m') } });
    expect(b.replace(/<script type="application\/json">\{"to".*?<\/script><script>[\s\S]*?<\/script>/, '')).toBe(a);
  });
  it('is byte for byte the page for whoever reads its own tongue, or names none it can be put into', async () => {
    const w = await open(); w.page('pg_aaaaaaaaaaaa', { lounge: true }); await w.make('pg_aaaaaaaaaaaa', 'ja'); await w.make('pg_aaaaaaaaaaaa', 'ko');
    const plain = await w.text('/play/pg_aaaaaaaaaaaa');
    for (const q of ['?hl=ko', '?hl=ko-KR', '?hl=pt-BR', '?hl=', '?hl=../x']) expect(await w.text('/play/pg_aaaaaaaaaaaa' + q), q).toBe(plain);
    expect(w.sent).toEqual([]);
  });
  it('is asked for where it is not made, once while it is being made, and plays on meanwhile', async () => {
    const w = await open(); w.page('pg_aaaaaaaaaaaa', { lounge: true });
    expect(await w.given('/play/pg_aaaaaaaaaaaa?hl=en')).toEqual({ to: 'en', words: {}, wait: true });
    expect(w.sent).toEqual([{ words: 'pg_aaaaaaaaaaaa', to: 'en' }]);
    w.raw.prepare("INSERT INTO page_words (page_id, version, engine, state, next_at, at) VALUES ('pg_aaaaaaaaaaaa', 1, 'x', 'making', ?, 1)").run(Date.now() + 60_000);
    expect((await w.given('/play/pg_aaaaaaaaaaaa?hl=en'))!.wait).toBe(true);
    expect(w.sent).toHaveLength(1);
  });
  it('gives what it had where the work has changed, and asks for the rest', async () => {
    const w = await open(); w.page('pg_aaaaaaaaaaaa', { lounge: true }); await w.make('pg_aaaaaaaaaaaa', 'en'); w.version('pg_aaaaaaaaaaaa', 2);
    expect(await w.given('/play/pg_aaaaaaaaaaaa?hl=en')).toMatchObject({ wait: true, words: { '다시 시작': put('Am', '다시 시작') } });
    expect(w.sent).toEqual([{ words: 'pg_aaaaaaaaaaaa', to: 'en' }]);
  });
  it('answers before its translation has been asked for', async () => {
    const after: Promise<unknown>[] = [], w = await open({ WAIT: (p: Promise<unknown>) => { after.push(p); }, WORDS: { send: () => new Promise(() => {}) } } as never); w.page('pg_aaaaaaaaaaaa', { lounge: true });
    const slow = new Promise((r) => { setTimeout(() => r('still waiting'), 400); });
    expect(await Promise.race([w.given('/play/pg_aaaaaaaaaaaa?hl=en'), slow])).toMatchObject({ wait: true });
    expect(after).toHaveLength(1);
  });
  it('waits on while a changed work is being made again, though it was made before', async () => {
    const w = await open(); w.page('pg_aaaaaaaaaaaa', { lounge: true }); await w.make('pg_aaaaaaaaaaaa', 'en'); w.version('pg_aaaaaaaaaaaa', 2); w.kept.set('pages/pg_aaaaaaaaaaaa/index.html', '<!doctype html><html><body><p>새로 쓴 말</p></body></html>');
    // Taken up, and the engine is down: the go is on the new version, and nothing of it is made.
    w.engine.down = true; await w.make('pg_aaaaaaaaaaaa', 'en').catch(() => undefined);
    expect(await w.given('/play/pg_aaaaaaaaaaaa?hl=en')).toMatchObject({ wait: true });
  });
  it('is made of a shared link in the tongue it is opened in, and is nobody\'s who has no link', async () => {
    const w = await open(); w.page('pg_aaaaaaaaaaaa'); const k = await w.key('pg_aaaaaaaaaaaa');
    expect((await w.get('/play/pg_aaaaaaaaaaaa?hl=ja')).status).toBe(404);
    expect((await w.get('/api/pages/pg_aaaaaaaaaaaa/words?hl=ja')).status).toBe(404);
    expect(w.sent).toEqual([]);
    expect(await w.given(`/play/pg_aaaaaaaaaaaa?k=${k}&hl=ja`)).toMatchObject({ wait: true });
    expect(w.sent).toEqual([{ words: 'pg_aaaaaaaaaaaa', to: 'ja' }]);
    await w.make('pg_aaaaaaaaaaaa', 'ja');
    const r = await w.get(`/api/pages/pg_aaaaaaaaaaaa/words?hl=ja&k=${k}`);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(await r.json()).toMatchObject({ to: 'ja', wait: false, words: { '다시 시작': put('Ja', '다시 시작') } });
  });
  it('is not its maker\'s in Mine: they see it as they made it, and nothing of a private work is sent', async () => {
    const w = await open(); w.page('pg_aaaaaaaaaaaa'); w.page('pg_bbbbbbbbbbbb', { lounge: true }); await w.make('pg_bbbbbbbbbbbb', 'ja');
    const k = await w.key('pg_aaaaaaaaaaaa'), k2 = await w.key('pg_bbbbbbbbbbbb');
    for (const q of [`pg_aaaaaaaaaaaa?k=${k}&hl=ja`, 'pg_aaaaaaaaaaaa?hl=ja', `pg_bbbbbbbbbbbb?k=${k2}&hl=ja`]) { const r = await w.get('/play/' + q, true); expect(r.status, q).toBe(200); expect(await r.text(), q).not.toContain('{"to"'); }
    expect(w.sent).toEqual([]);
    // In the Lounge they see it as everyone there does.
    expect(await w.given('/play/pg_bbbbbbbbbbbb?hl=ja', true)).toMatchObject({ to: 'ja' });
  });
  it('is made by no model unless tiffin is told to, whatever keys there are: what was made is still given, and nobody waits for more', async () => {
    const w = await open({ TRANSLATES: undefined, OPENROUTER_API_KEY: 'k' }); w.page('pg_aaaaaaaaaaaa', { lounge: true }); w.page('pg_bbbbbbbbbbbb', { lounge: true });
    // One nobody translated is the page as it was sent, which a viewer's own browser can translate.
    expect(await w.text('/play/pg_aaaaaaaaaaaa?hl=ja')).toBe(await w.text('/play/pg_aaaaaaaaaaaa'));
    expect(await (await w.get('/api/pages/pg_aaaaaaaaaaaa/words?hl=ja')).json()).toEqual({ words: {}, wait: false });
    // One translated before keeps its words.
    w.env.TRANSLATES = 'on'; await w.make('pg_bbbbbbbbbbbb', 'ja'); w.env.TRANSLATES = undefined;
    const asked = w.calls.length;
    expect(await w.given('/play/pg_bbbbbbbbbbbb?hl=ja')).toMatchObject({ wait: false, words: { '다시 시작': put('Ja', '다시 시작') } });
    // Changed since, it would play half in one tongue and half in another, for good: it is the page as it was sent, whole, which a browser can translate whole.
    w.version('pg_bbbbbbbbbbbb', 2);
    expect(await w.text('/play/pg_bbbbbbbbbbbb?hl=ja')).toBe(await w.text('/play/pg_bbbbbbbbbbbb'));
    expect(await (await w.get('/api/pages/pg_bbbbbbbbbbbb/words?hl=ja')).json()).toEqual({ words: {}, wait: false });
    // Nothing is sent for, and what waits from before is let go of.
    w.raw.prepare("INSERT INTO page_words (page_id, version, engine, state, asked, next_at, at) VALUES ('pg_aaaaaaaaaaaa', 1, 'x', 'waiting', '[\"ja\"]', 1, 1)").run();
    expect([await w.make('pg_aaaaaaaaaaaa', 'ja'), await wordsDue(w.env), w.sent.filter(isWords), w.calls.length - asked]).toEqual(['idle', [], [], 0]);
  });
  it('is the page as it was sent where there is no key', async () => {
    const w = await open({ ANTHROPIC_API_KEY: undefined }); w.page('pg_aaaaaaaaaaaa', { lounge: true });
    expect(await w.text('/play/pg_aaaaaaaaaaaa?hl=ja')).toBe(await w.text('/play/pg_aaaaaaaaaaaa'));
    expect(await (await w.get('/api/pages/pg_aaaaaaaaaaaa/words?hl=ja')).json()).toEqual({ words: {}, wait: false });
  });
});
