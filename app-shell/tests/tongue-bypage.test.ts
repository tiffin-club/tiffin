import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SESS } from '../src/account/auth.js';
import { linkKey } from '../src/page/link.js';
import { handle } from '../src/worker.js';
import { LOUNGE_FOR_MS, loungeIn } from '../src/tongue/shown.js';
import { namedIn, tongueWanted } from '../src/tongue/which.js';
import { pageTurns, playSrc } from '../web/src/inplace.js';
import { world } from './tongue-world.js';

/*
 * A work put into its viewer's tongue by the browser's own translation of the page (web/src/bypage.ts): the page says the
 * tongue of what plays in it (src/tongue/shown.ts), a work's lines stand in it for the browser to read, and what the browser
 * writes over them goes back to the work.
 */
const read = (f: string): string => readFileSync(new URL('../web/' + f, import.meta.url), 'utf8');
/** As much of a page's nodes as is read here: the tests are built with no DOM. */
interface N { nodeType: number; nodeName: string; data: string; childNodes: Iterable<N>; parentNode: N | null; textContent: string; innerHTML: string; append(s: string): void; replaceWith(n: N | string): void }
type Said = { words?: Record<string, string>; off?: boolean };

/** The app with a page of its own, and a stand-in for the browser's translation of it, which wraps what it has read as Chrome does. */
async function app({ page = 'ko', langs = ['en-US'], words = {} as Record<string, string>, translator = undefined as object | undefined } = {}) {
  vi.resetModules();
  const { document } = parseHTML(`<!doctype html><html lang="${page}"><body><div id="root" translate="no"><h1>Lounge</h1></div></body></html>`);
  const kept = new Map<string, string>(), frames: object[] = [], hear: Record<string, ((e: unknown) => void)[]> = {}, was = document.querySelectorAll.bind(document);
  Object.defineProperty(document, 'querySelectorAll', { value: (q: string) => (q === 'iframe' ? frames : was(q)) });
  let seen: (ms: { target: N }[]) => void = () => undefined;
  vi.stubGlobal('document', document); vi.stubGlobal('MutationObserver', class { constructor(f: typeof seen) { seen = f; } observe(): void { /* told by turns and undoes */ } });
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  vi.stubGlobal('navigator', { languages: langs, userAgent: 'Chrome/159', userActivation: { isActive: true } });
  vi.stubGlobal('innerWidth', 390); vi.stubGlobal('innerHeight', 844);
  vi.stubGlobal('addEventListener', (t: string, f: (e: unknown) => void) => { (hear[t] ??= []).push(f); });
  if (translator) vi.stubGlobal('Translator', translator);
  const m = (await import(/* @vite-ignore */ new URL('../web/src/translator.ts', import.meta.url).href)) as { hearsLines: () => void; dressed: <P extends { id: string; title: string }>(l: readonly P[]) => (P & { written?: string })[]; onNames: (f: (r: unknown[]) => void) => void; turnedHere: (id: string) => boolean };
  m.hearsLines();
  const box = () => document.querySelector('[data-lines]'), rows = (): N[] => [...box()?.children ?? []] as unknown as N[];
  const texts = (n: N): N[] => [...n.childNodes].flatMap((c) => (c.nodeType === 3 ? [c] : texts(c)));
  return { ...m, kept, rows, box, document,
    frame(id: string, src = `/play/${id}?hl=${langs[0]!.slice(0, 2)}&here=1`) {
      const said: Said[] = [], contentWindow = { postMessage: (x: Said) => said.push(x) };
      frames.push({ isConnected: true, contentWindow, getAttribute: () => src, getBoundingClientRect: () => ({ top: 0, left: 0, width: 390, height: 844 }) });
      const send = (data: object): void => { for (const f of hear['message'] ?? []) f({ data: { tiffin: 'tongue', ...data }, source: contentWindow }); };
      return { said, tells: (...lines: string[]) => send({ lines, lang: page }), taps: () => send({ tap: true }), words: () => Object.assign({}, ...said.map((x) => x.words)) as Record<string, string> };
    },
    /** The browser reads what stands on the page and is not kept from it. */
    turns() { for (const t of rows().flatMap(texts)) if (t.parentNode!.nodeName !== 'FONT') { const target = t.parentNode!, f = document.createElement('font') as unknown as N & { was: string }, was = t.data; t.replaceWith(f); f.append(words[was] ?? `en:${was}`); f.was = was; seen([{ target }]); } },
    /** The person has it show the original. */
    undoes() { for (const f of [...document.querySelectorAll('font')] as unknown as (N & { was: string })[]) { const target = f.parentNode!; f.replaceWith(f.was); seen([{ target }]); } },
    rest: (ms = 200): Promise<void> => new Promise((ok) => setTimeout(ok, ms)) };
}

describe('a browser that translates the page', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('is given a work\'s lines to read, out of sight and apart from the app\'s own, and the work gets what it wrote over them', async () => {
    const a = await app({ words: { '하루 한 번 ': 'Once a day, ', '문을': 'the door', ' 엽니다': ' opens' } }), f = a.frame('pg_a1');
    f.tells('해녀의 한 숨', '하루 한 번 <b>문을</b> 엽니다', '12초 남음', 'LISTEN'); await a.rest(); // LISTEN is in the viewer's tongue already.
    expect(f.said).toEqual([]);
    expect(a.rows().map((r) => r.innerHTML)).toEqual(['해녀의 한 숨', '하루 한 번 <b>문을</b> 엽니다', '12초 남음.']);
    expect([a.box()!.parentNode!.nodeName, a.box()!.getAttribute('lang'), a.box()!.closest('#root')]).toEqual(['BODY', 'ko', null]);
    a.turns(); await a.rest();
    expect(f.words()).toMatchObject({ '해녀의 한 숨': 'en:해녀의 한 숨', '하루 한 번 <b>문을</b> 엽니다': 'Once a day, <b>the door</b> opens' });
    expect([a.turnedHere('pg_a1'), a.document.querySelector('h1')!.textContent]).toEqual([true, 'Lounge']);
  });
  it('puts what a frame says into the page as text alone', async () => {
    const a = await app(), f = a.frame('pg_a1');
    f.tells('여기를 <img src=x onerror=alert(1)> 보세요', '<b>굵은</b> <script>1</script> 글입니다', '문은 하나뿐이고 열쇠는 마지막 방의 서랍에 있습니다'); await a.rest();
    expect(a.document.querySelectorAll('img, script, [onerror]')).toHaveLength(0);
    expect(a.rows()[0]!.textContent).toBe('여기를 <img src=x onerror=alert(1)> 보세요');
  });
  it('is given what a work says later, once', async () => {
    const a = await app(), f = a.frame('pg_a1');
    f.tells('처음 나온 말입니다'); await a.rest(); a.turns(); await a.rest();
    f.tells('나중에 나온 말입니다', '처음 나온 말입니다'); await a.rest();
    expect(a.rows()).toHaveLength(2);
    a.turns(); await a.rest();
    expect(f.words()).toEqual({ '처음 나온 말입니다': 'en:처음 나온 말입니다', '나중에 나온 말입니다': 'en:나중에 나온 말입니다' });
  });
  it('is given no line in another tongue than the page says it is in: it reads the whole page as one', async () => {
    const a = await app(), f = a.frame('pg_a1');
    f.tells('숨은 방을 찾아 끝까지 걸어 보세요', '隠された部屋を見つけて'); await a.rest();
    expect(a.rows().map((r) => r.textContent)).toEqual(['숨은 방을 찾아 끝까지 걸어 보세요']);
    const own = await app({ page: 'en' }); own.frame('pg_a1').tells('숨은 방을 찾아 끝까지 걸어 보세요'); await own.rest();
    expect(own.rows()).toEqual([]);
  });
  it('has works and their names go back as the person has it show the original, and turn again with it', async () => {
    const a = await app(), f = a.frame('pg_a1'), named: unknown[][] = []; a.onNames((r) => named.push(r));
    a.dressed([{ id: 'pg_a1', title: '해녀의 하루' }]); f.tells('해녀의 한 숨'); await a.rest();
    a.turns(); await a.rest(400);
    expect(named.at(-1)).toEqual([{ id: 'pg_a1', title: 'En:해녀의 하루', written: '해녀의 하루' }]);
    a.undoes(); await a.rest();
    expect([f.said.at(-1), named.at(-1), a.turnedHere('pg_a1')]).toEqual([{ tiffin: 'tongue', off: true }, [{ id: 'pg_a1', title: '해녀의 하루' }], false]);
    // Nothing of it is kept on the device: the next time, the page is as the browser has it then.
    expect(a.kept.get('tiffin.names') ?? '{}').toBe('{}');
    const n = f.said.length; a.turns(); await a.rest(400);
    expect(f.said.slice(n)).toContainEqual({ tiffin: 'tongue', off: false });
  });
  it('fetches no translator for a tap once the page is translated, and leaves the page alone where the device has one', async () => {
    const made: string[] = [], T = (has: string) => ({ availability: async () => has, create: async (p: { sourceLanguage: string }) => { made.push(p.sourceLanguage); return { translate: async (s: string) => `own:${s}` }; } });
    const a = await app({ translator: T('downloadable') }), f = a.frame('pg_a1');
    f.tells('해녀의 한 숨'); await a.rest(); a.turns(); await a.rest();
    expect(f.words()).toEqual({ '해녀의 한 숨': 'en:해녀의 한 숨' });
    vi.useFakeTimers(); f.taps(); await vi.advanceTimersByTimeAsync(3000); vi.useRealTimers();
    expect(made).toEqual([]);
    const b = await app({ translator: T('available') }), g = b.frame('pg_a1');
    g.tells('해녀의 한 숨'); await b.rest();
    expect([g.words(), b.rows(), made]).toEqual([{ '해녀의 한 숨': 'own:해녀의 한 숨' }, [], ['ko']]);
  });
  it('has the lines told where it reads the page and not its frames', () => {
    const at = (navigator: object): string => { vi.stubGlobal('document', {}); vi.stubGlobal('navigator', navigator); return `${pageTurns()} ${playSrc('pg_a', undefined, undefined, undefined, undefined, 'en')}`; };
    expect(at({ userAgent: 'Mozilla/5.0 (Linux; Android 16) Chrome/158 Mobile' })).toBe('true /play/pg_a?hl=en&here=1');
    // Firefox reads a work in its frame by itself, and an app on an iPhone's Home Screen has no translation.
    expect(at({ userAgent: 'Mozilla/5.0 (X11; Linux) Gecko/20100101 Firefox/146.0' })).toBe('false /play/pg_a?hl=en');
    expect(at({ userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15', standalone: true })).toBe('false /play/pg_a?hl=en');
  });
});

describe('the tongue the app\'s page says it is in', () => {
  const ORIGIN = 'https://staging.tiffin.club', SHELL = read('index.html');
  const ASSETS = { fetch: async () => new Response(SHELL, { headers: { 'content-type': 'text/html', etag: '"shell"' } }) } as unknown as Fetcher;
  const A = 'pg_aaaaaaaaaaaa', B = 'pg_bbbbbbbbbbbb';
  const site = (): ReturnType<typeof world> & { lang: (q: string, accept?: string, cookie?: string) => Promise<string> } => {
    const w = world({ VAULT_SECRET: btoa('x'.repeat(32)) } as never);
    return { ...w, lang: async (q, accept, cookie) => /<html lang="([^"]*)">/.exec(await (await handle(new Request(ORIGIN + '/' + q, { headers: { ...(accept && { 'accept-language': accept }), ...(cookie && { cookie }) } }), { ...w.env, ASSETS, APP_ORIGIN: ORIGIN } as never)).text())![1]! };
  };
  const named = (w: ReturnType<typeof world>, id: string, title: string, subtitle = ''): void => void w.raw.prepare('UPDATE pages SET title = ?, subtitle = ? WHERE id = ?').run(title, subtitle || null, id);

  it('is that of the work a link opens, for who reads another, and English for who reads it and for a site that reads the link', async () => {
    const w = site(); w.page(A, { lounge: true }); named(w, A, '해녀의 한 숨');
    expect([await w.lang('?p=' + A, 'en-US,en;q=0.9'), await w.lang('?p=' + A, 'ko-KR,ko;q=0.9'), await w.lang('?p=' + A)]).toEqual(['ko', 'en', 'en']);
  });
  it('is told by the work\'s own html where its name is in Latin letters', async () => {
    const w = site(); w.page(A, { lounge: true }); named(w, A, 'Atelier'); await w.env.R2!.put(`pages/${A}/index.html`, '<!doctype html><html lang="ko"><p>세탁실</p></html>');
    expect(await w.lang('?p=' + A, 'en-US')).toBe('ko');
  });
  it('is English where the work has words kept in the viewer\'s tongue, and for one only its maker sees', async () => {
    const w = site(); w.page(A, { lounge: true }); await w.make(A, 'ja');
    expect([await w.lang('?p=' + A, 'ja-JP'), await w.lang('?p=' + A, 'en-US')]).toEqual(['en', 'ko']);
    // Held by its key, it plays to its maker as they made it.
    const mine = site(); mine.page(B); named(mine, B, '나만 보는 것');
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('m'.repeat(32))))].map((b) => b.toString(16).padStart(2, '0')).join('');
    mine.raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hash, 'p1', Date.now() + 1e9);
    const key = await linkKey(mine.env as never, B, 1);
    expect([await mine.lang(`?p=${B}&k=${key}`, 'en-US', `${SESS}=${'m'.repeat(32)}`), await mine.lang(`?p=${B}&k=${key}`, 'en-US')]).toEqual(['en', 'ko']);
  });
  it('is that of most of the Lounge\'s works still to translate, read again after a while', async () => {
    const w = site();
    expect(await w.lang('', 'en-US')).toBe('en');
    w.page(A, { lounge: true }); named(w, A, '해녀의 한 숨');
    expect(await w.lang('', 'en-US')).toBe('en');
    expect(await loungeIn(w.env.DB!, 'en', '', 0, undefined, Date.now() + LOUNGE_FOR_MS)).toBe('ko');
    const one = site(); one.page(A, { lounge: true }); named(one, A, '해녀의 한 숨');
    expect([await one.lang('', 'en-US'), await one.lang('', 'ko-KR'), await one.lang('')]).toEqual(['ko', 'en', 'en']);
  });
  it('keeps the page waiting for no read after another: a link asks as many times in a row as it does for no tongue, and the Lounge once', async () => {
    /** How many times in a row an answer waited for the database, and what is still being read. */
    const slow = (db: D1Database) => {
      const at = { rows: 0, open: 0 };
      const held = <T extends object>(x: T): T => new Proxy(x, { get: (o, k) => { const v = Reflect.get(o, k) as unknown; if (typeof v !== 'function') return v; return (...a: unknown[]): unknown => {
        if (k === 'bind' || k === 'prepare') return held((v as (...a: unknown[]) => object).apply(o, a));
        if (!at.open++) at.rows++;
        return new Promise((ok) => setTimeout(ok, 5)).then(() => (v as (...a: unknown[]) => unknown).apply(o, a)).finally(() => { at.open--; });
      }; } });
      return { db: held(db), at };
    };
    const w = site(); w.page(A, { lounge: true }); named(w, A, 'Atelier');
    const inRow = async (q: string, accept?: string): Promise<number> => { const s = slow(w.env.DB!); await handle(new Request(ORIGIN + '/' + q, { headers: accept ? { 'accept-language': accept } : {} }), { ...w.env, DB: s.db, ASSETS, APP_ORIGIN: ORIGIN } as never); return s.at.rows; };
    const plain = await inRow('?p=' + A);
    expect([plain, await inRow('?p=' + A, 'en-US'), await inRow('', 'en-US'), await inRow('')]).toEqual([1, 1, 1, 0]);
  });
  it('is answered from what was read before while the Lounge is read again, and never from a read that did not end', async () => {
    const w = site(), later: Promise<unknown>[] = [], at = Date.now(), ask = (now: number) => loungeIn(w.env.DB!, 'en', '', 0, (p) => void later.push(p), now);
    expect(await ask(at)).toBeNull();
    w.page(A, { lounge: true }); named(w, A, '해녀의 한 숨');
    expect([await ask(at + LOUNGE_FOR_MS), later.length]).toEqual([null, 1]);
    await Promise.all(later);
    expect([await ask(at + LOUNGE_FOR_MS + 1), later.length]).toEqual(['ko', 1]);
    // One whose viewer left as it was being read never ends, and holds nobody else.
    let ends = false;
    const stuck = new Proxy(w.env.DB!, { get: (o, k) => (k === 'prepare' ? (sql: string) => (ends ? o.prepare(sql) : { bind: () => ({ all: () => new Promise(() => undefined), first: () => new Promise(() => undefined) }) }) : Reflect.get(o, k)) }) as D1Database;
    void loungeIn(stuck, 'en', '', 0); ends = true;
    expect(await loungeIn(stuck, 'en', '', 0)).toBe('ko');
  });
  it('is told from a name, and asked for as the device lists its own', () => {
    expect([namedIn(['Two Bills', '두 개의 부리가 만나는 순간']), namedIn(['Pregap']), namedIn(['Atelier'], 'ko-KR'), namedIn(['해녀'], 'en')]).toEqual(['ko', 'en', 'ko', 'ko']);
    expect([tongueWanted('it-IT,it;q=0.9,ja;q=0.8,en'), tongueWanted('zh-TW'), tongueWanted('it'), tongueWanted(null)]).toEqual(['ja', 'zh-Hant', null, null]);
  });
  it('is the app\'s own, English, while every work is played as it was written; and the app\'s own words are never the browser\'s to change', () => {
    expect(SHELL).toMatch(/<div id="root" lang="en" translate="no">/);
    const run = (kept: string | null): string => { const { document } = parseHTML('<!doctype html><html lang="ko"><head><meta name="theme-color" content=""></head></html>'); new Function('document', 'localStorage', 'matchMedia', 'location', read('public/look.js'))(document, { getItem: (k: string) => (k === 'tiffin.as-written' ? kept : null) }, () => ({ matches: false }), { search: '' }); return document.documentElement.lang; };
    expect([run(null), run('1')]).toEqual(['ko', 'en']);
  });
});
