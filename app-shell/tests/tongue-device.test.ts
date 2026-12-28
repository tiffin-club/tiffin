import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { withBridge } from '../src/play/bridge.js';
import { playHeaders } from '../src/play/serve.js';
import { withTongue, type Given } from '../src/play/tongue.js';
import { keyOf, placed, rawOf } from '../src/tongue/key.js';
import { wordsFor } from '../src/tongue/keep.js';
import { playSrc } from '../web/src/inplace.js';
import { world } from './tongue-world.js';

/*
 * A work put into its viewer's tongue by the browser it plays in (web/src/translator.ts): the frame tells its lines, the app
 * has them translated on the device, and the frame puts them over its own.
 */
describe('a line with numbers', () => {
  const at = (s: string, out: string, to: 'en' | 'ko' = 'en'): string | null => placed(out, keyOf(s)!, to);
  it('is translated as it stands, and holds for every number where each is found in it again', () => {
    expect(at('12초 남음', '12 seconds left')).toBe('{0} seconds left');
    expect(at('사람 확인 223,341명 중 271만', '2.71 million of 223,341 people')).toBe('{1} of {0} people');
    expect(at('3 / 3 라운드', 'Round 3 / 3')).toBe('Round {0} / {1}');
    expect(at('H2O 5잔', '5 glasses of H2O')).toBe('{0} glasses of H2O');
  });
  it('is that line\'s alone where a number has become a word, or another one stands there', () => {
    expect(at('2026년 12월 26일', 'December 26, 2026')).toBeNull();
    expect(at('1개의 방', 'One room')).toBeNull();
    expect(at('3번 방', 'Room 33')).toBeNull();
    expect(at('Intel 1위, 14.74%', 'Intel 1st place, 14.74%')).toBeNull();
    expect(at('5km 남음', '5km left')).toBe('{0}km left');
    expect(rawOf(keyOf('  2026년  12월 26일 ')!)).toBe('2026년 12월 26일');
  });
});

type Said = { words: Record<string, string> };
interface Frame { isConnected: boolean; contentWindow: { postMessage: (m: Said) => void }; getAttribute: () => string; getBoundingClientRect: () => { top: number; left: number; width: number; height: number } }
/** The app's side with a stand-in for the browser's translator, which puts the tongue before each line. */
async function app({ langs = ['en-US'], has = 'available', translate = (s: string, to: string): string => `${to}:${s}`, connection }: { langs?: string[]; has?: string; translate?: (s: string, to: string) => string; connection?: object } = {}) {
  vi.resetModules();
  const kept = new Map<string, string>(), frames: Frame[] = [], hear: Record<string, ((e: unknown) => void)[]> = {}, made: string[] = [], now = { has, active: false }, asked: string[] = [];
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  vi.stubGlobal('navigator', { languages: langs, get userActivation() { return { isActive: now.active }; }, connection });
  vi.stubGlobal('innerWidth', 390); vi.stubGlobal('innerHeight', 844);
  vi.stubGlobal('document', { querySelectorAll: () => frames });
  vi.stubGlobal('addEventListener', (t: string, f: (e: unknown) => void) => { (hear[t] ??= []).push(f); });
  vi.stubGlobal('Translator', {
    availability: async () => now.has,
    create: async ({ sourceLanguage: from, targetLanguage: to }: { sourceLanguage: string; targetLanguage: string }) => {
      if (now.has !== 'available' && !now.active) throw Object.assign(new Error('a gesture'), { name: 'NotAllowedError' });
      made.push(`${from}>${to}`); now.has = 'available'; now.active = false;
      return { translate: async (s: string) => { asked.push(s); return translate(s, to); } };
    },
  });
  const m = (await import(/* @vite-ignore */ new URL('../web/src/translator.ts', import.meta.url).href)) as { hearsLines: () => void; dressed: <P extends { id: string; title: string; subtitle?: string }>(l: readonly P[]) => (P & { written?: string })[]; onNames: (f: (read: { id: string; title: string; written?: string; subtitle?: string }[]) => void) => () => void; turnedHere: (id: string) => boolean; namesNow: () => { id: string; title: string; written?: string; subtitle?: string }[] };
  m.hearsLines();
  const say = (type: string, e: unknown = {}): void => { for (const f of hear[type] ?? []) f(e); };
  const frame = (id: string, top = 0, src = `/play/${id}?hl=${langs[0]!.slice(0, 2)}&here=1`) => {
    const said: Said[] = [], f: Frame = { isConnected: true, contentWindow: { postMessage: (x) => said.push(x) }, getAttribute: () => src, getBoundingClientRect: () => ({ top, left: 0, width: 390, height: 844 }) };
    frames.push(f);
    return { said, f, words: () => Object.assign({}, ...said.map((x) => x.words)) as Record<string, string>, tells: (lines: unknown, lang = '') => say('message', { data: { tiffin: 'tongue', lines, lang }, source: f.contentWindow }), taps: () => say('message', { data: { tiffin: 'tongue', tap: true }, source: f.contentWindow }) };
  };
  const rest = (ms = 20): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
  return { ...m, frame, say, rest, made, asked, now, kept };
}

describe('the app, where the browser translates on the device', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('says so in a page\'s address, and in no address where the browser does not', () => {
    expect(playSrc('pg_a', undefined, undefined, undefined, undefined, 'ko')).toBe('/play/pg_a?hl=ko');
    vi.stubGlobal('Translator', {});
    expect(playSrc('pg_a', undefined, undefined, undefined, undefined, 'ko')).toBe('/play/pg_a?hl=ko&here=1');
    expect(playSrc('pg_a', undefined, undefined, undefined, undefined, null)).toBe('/play/pg_a');
  });
  it('gives a work its own lines back in this device\'s tongue, whole, to that work alone, with nothing pressed', async () => {
    const a = await app(), f = a.frame('pg_a1'), other = a.frame('pg_b1', 900);
    f.tells(['해녀의 한 숨', '12초 남음', 'LISTEN', '2026년 12월 26일', 7, '']);
    await a.rest();
    expect(f.said).toHaveLength(1);
    expect(f.words()).toEqual({ '해녀의 한 숨': 'en:해녀의 한 숨', '{0}초 남음': 'En:{0}초 남음', '{0}년 {1}월 {2}일': 'en:{0}년 {1}월 {2}일' });
    expect(other.said).toEqual([]);
    expect([a.made, a.turnedHere('pg_a1'), a.turnedHere('pg_b1')]).toEqual([['ko>en'], true, false]);
  });
  it('leaves a work in this device\'s own tongue as it is, and one whose frame is another page\'s', async () => {
    const a = await app({ langs: ['ko-KR'] }), f = a.frame('pg_a1'), x = a.frame('pg_x', 0, 'https://www.youtube-nocookie.com/embed/x'), plain = a.frame('pg_p', 0, '/play/pg_p?hl=ko');
    f.tells(['해녀의 한 숨', '다시 시작하기', 'LISTEN']); x.tells(['Low tide']); plain.tells(['Low tide']);
    await a.rest();
    expect([f.said, x.said, plain.said, a.made, a.turnedHere('pg_a1')]).toEqual([[], [], [], [], false]);
  });
  it('takes the work on screen first, and what comes later as it comes', async () => {
    const a = await app(), next = a.frame('pg_b1', 900), on = a.frame('pg_a1', 0);
    next.tells(['다음 작품의 말입니다.']); on.tells(['지금 작품의 말입니다.']);
    await a.rest();
    expect(a.asked).toEqual(['지금 작품의 말입니다.', '다음 작품의 말입니다.']);
    on.tells(['새로 나온 말입니다.']); await a.rest();
    expect(on.said.map((x) => Object.keys(x.words))).toEqual([['지금 작품의 말입니다.'], ['새로 나온 말입니다.']]);
  });
  it('goes on with a work it has begun, however much of what it shows is in this device\'s tongue since', async () => {
    const a = await app(), f = a.frame('pg_a1');
    f.tells(['해녀의 한 숨', '바닷속으로 내려간다']); await a.rest();
    f.tells(Array.from({ length: 30 }, (_, i) => `The diver goes down into the cold sea and comes back up number ${'abcdefghijklmnopqrstuvwxyzABCDE'[i]}`)); await a.rest();
    f.tells(['기업 재편이 시작된다']); await a.rest();
    expect(f.words()['기업 재편이 시작된다']).toBe('en:기업 재편이 시작된다');
  });
  it('waits for the person\'s first tap where the browser has the tongue still to fetch, after what the tap was for, and never on a phone\'s own data', async () => {
    const a = await app({ has: 'downloadable' }), f = a.frame('pg_a1');
    f.tells(['해녀의 한 숨']); await a.rest();
    expect([a.made, f.said]).toEqual([[], []]);
    vi.useFakeTimers();
    a.now.active = true; f.taps();
    await vi.advanceTimersByTimeAsync(500); expect(a.made).toEqual([]);
    await vi.advanceTimersByTimeAsync(2000); expect(a.made).toEqual(['ko>en']);
    await vi.advanceTimersByTimeAsync(100); expect(Object.keys(f.words())).toEqual(['해녀의 한 숨']);
    vi.useRealTimers();
    const b = await app({ has: 'downloadable', connection: { type: 'cellular' } }), g = b.frame('pg_a1');
    g.tells(['해녀의 한 숨']); await b.rest(); b.now.active = true; vi.useFakeTimers(); b.say('pointerup'); await vi.advanceTimersByTimeAsync(3000);
    expect([b.made, g.said]).toEqual([[], []]);
  });
  it('takes a tap made just before there was anything to fetch', async () => {
    const a = await app({ has: 'downloadable' }), f = a.frame('pg_a1');
    vi.useFakeTimers();
    a.now.active = true; a.say('pointerup'); await vi.advanceTimersByTimeAsync(1000);
    f.tells(['해녀의 한 숨']); await vi.advanceTimersByTimeAsync(2000);
    expect([a.made, Object.keys(f.words())]).toEqual([['ko>en'], ['해녀의 한 숨']]);
  });
  it('keeps tiffin a name, and leaves as written what comes back without it, or not at all', async () => {
    const back: Record<string, string> = { '티핀에서 만든 작품입니다.': 'This work is made by Tiffin.', '하루 한 번 티핀을 엽니다.': 'Open the lunch box once a day.' };
    const a = await app({ translate: (s) => { if (s === '못 하는 말입니다.') throw new Error('x'); return back[s] ?? 'ok'; } }), f = a.frame('pg_a1');
    f.tells([...Object.keys(back), '못 하는 말입니다.', '되는 말입니다.']); await a.rest();
    expect(f.words()).toEqual({ '티핀에서 만든 작품입니다.': 'This work is made by tiffin.' });
  });
  it('puts a word or two alone as a sentence of its own, which reads a label for what it is', async () => {
    const a = await app({ translate: (s) => ({ '열기.': 'open.', '열기': 'Heat' })[s] ?? s }), f = a.frame('pg_a1');
    f.tells(['열기', '문은 하나뿐이고 열쇠는 서랍에 있습니다']); await a.rest();
    expect(a.asked).toEqual(['열기.', '문은 하나뿐이고 열쇠는 서랍에 있습니다']);
    expect(f.words()).toEqual({ 열기: 'Open' });
  });
  it('has a sentence whole, with what is set apart in it, and by its parts where that is lost', async () => {
    const a = await app({ translate: (s) => ({ '쓰기에는 <b>주소</b>가 남는다': '<b>address</b> remains for writing', '오늘 <b>223,341명</b>이 이 방을 지나갔다.': 'Today <b>223,341 people</b> passed this room.', '백 명 중 <b>일곱</b>': 'Seven out of a hundred' })[s] ?? `(${s})` }), f = a.frame('pg_a1');
    f.tells(['쓰기에는 <b>주소</b>가 남는다', '오늘 <b>223,341명</b>이 이 방을 지나갔다.', '백 명 중 <b>일곱</b>']); await a.rest();
    expect(f.words()).toEqual({ '쓰기에는 <b>주소</b>가 남는다': '<b>Address</b> remains for writing', '오늘 <b>{0}명</b>이 이 방을 지나갔다.': 'Today <b>{0} people</b> passed this room.', '백 명 중': '(백 명 중)', 일곱: '(일곱.)' });
  });
  it('keeps the signs of a line, what stands between its parts, and a name in Latin letters as it is written', async () => {
    const a = await app({ translate: (s) => ({ '검은 수확.': 'black harvest.', 'v4 요청.': 'V4 Request.', '를 누르면 장면이 움직입니다.': 'When you press, the scene moves.', '서버 원장.': 'Server ledger.', '커밋됨.': 'committed.' })[s] ?? `?${s}` }), f = a.frame('pg_a1');
    f.tells(['ARRAKIS · 검은 수확', '↻ v4 요청 →', '▶ 를 누르면 장면이 움직입니다.', '서버 원장 — 커밋됨']); await a.rest();
    expect(f.words()).toEqual({ 'ARRAKIS · 검은 수확': 'ARRAKIS · Black harvest', '↻ v4 요청 →': '↻ v4 Request →', '▶ 를 누르면 장면이 움직입니다.': '▶ When you press, the scene moves.', '서버 원장 — 커밋됨': 'Server ledger — Committed' });
  });
  it('names works in this device\'s tongue with their own names beside, at once the next time, and none while they are played as written', async () => {
    const a = await app(), told: unknown[] = []; a.onNames((r) => told.push(...r));
    const works = [{ id: 'pg_a1', title: '해녀의 한 숨', subtitle: '숨을 참는 하루의 기록입니다.' }, { id: 'pg_b1', title: 'Low tide' }];
    expect(a.dressed(works)).toEqual(works);
    await a.rest(200);
    expect(told).toEqual([{ id: 'pg_a1', title: 'en:해녀의 한 숨', written: '해녀의 한 숨', subtitle: 'en:숨을 참는 하루의 기록입니다.' }]);
    expect(a.dressed(works)).toEqual([told[0], works[1]]);
    expect(['pg_a1', 'pg_b1'].map(a.turnedHere)).toEqual([true, false]);
    a.kept.set('tiffin.as-written', '1'); expect([a.dressed(works), a.turnedHere('pg_a1')]).toEqual([works, false]);
    // Both names of each are known here: a list is named with no asking, as Original language is pressed and pressed again.
    expect(a.namesNow()).toEqual([works[0]]);
    a.kept.delete('tiffin.as-written'); expect(a.namesNow()).toEqual(told);
  });
  it('names a work whose name is in another tongue than its own words', async () => {
    const a = await app({ has: 'downloadable' }), told: unknown[] = []; a.onNames((r) => told.push(...r));
    a.dressed([{ id: 'pg_a1', title: '신호를 지켜라' }]);
    a.frame('pg_a1').tells(['Hold the signal', 'The beacon is still calling you down there', 'Walk to the end of the valley']); await a.rest();
    a.now.has = 'available'; a.now.active = true; vi.useFakeTimers(); a.say('pointerup'); await vi.advanceTimersByTimeAsync(3000);
    expect(told).toEqual([{ id: 'pg_a1', title: 'En:신호를 지켜라', written: '신호를 지켜라' }]);
    expect(a.turnedHere('pg_a1')).toBe(true);
  });
  it('names a work whose own tongue its name does not tell once its lines have told it', async () => {
    const a = await app({ langs: ['ko-KR'] }), told: { id: string; title: string }[] = []; a.onNames((r) => told.push(...r));
    a.dressed([{ id: 'pg_a1', title: 'Moonlight' }, { id: 'pg_b1', title: 'LISTEN' }]); await a.rest();
    expect(told).toEqual([]);
    a.frame('pg_a1').tells(['Find the hidden room and walk to the end.']); a.frame('pg_b1').tells(['숨은 방을 찾아 끝까지 걸어 보세요.']); await a.rest(200);
    expect(told.map((p) => [p.id, p.title])).toEqual([['pg_a1', 'Ko:Moonlight']]);
  });
});

describe('a work\'s page, asked for by such an app', () => {
  it('carries the script that tells its lines; what was translated before goes before that, and a maker\'s own in Mine stays as it is', async () => {
    const w = world({ TRANSLATES: undefined }), page = { id: 'pg_aaaaaaaaaaaa', made_by: 'p1', lounge_at: 5, link_gen: 1 };
    w.page(page.id, { lounge: true });
    const of = (viewer: string | null, here: boolean, p = page) => wordsFor(w.env, p, viewer, null, 'en', undefined, here);
    expect([await of(null, false), await of(null, true)]).toEqual([null, { to: 'en', words: {}, wait: false, here: true }]);
    expect(await of('p1', true, { ...page, lounge_at: null as never })).toBeNull();
    w.env.TRANSLATES = 'on'; await w.make(page.id, 'en'); w.env.TRANSLATES = undefined;
    expect(await of(null, true)).toMatchObject({ wait: false, words: { '다시 시작': expect.any(String) } });
    expect(await of(null, true)).not.toHaveProperty('here');
  });
});

type P = { route(u: string, f: (r: { request(): { url(): string }; fulfill(o: unknown): Promise<void> }) => Promise<void>): Promise<void>; goto(u: string): Promise<unknown>; evaluate(s: string): Promise<unknown>; frames(): { url(): string; evaluate(s: string): Promise<unknown> }[]; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(): Promise<P>; close(): Promise<void> }>).catch(() => null) : null;
afterAll(async () => { await browser?.close(); });

describe.skipIf(!browser)('the frame of such a work', { timeout: 30_000 }, () => {
  const AT = 'https://play.test', EN: Record<string, string> = { '해녀의 한 숨': "The haenyeo's breath", '{0}초 남음': '{0} seconds left', '다시 시작': 'Start again', '이름을 쓰세요': 'Write your name', '점수판을 봅니다': 'The scoreboard', '빗방울이 앉았다': 'A raindrop sat', '2026년 12월 26일': 'December 26, 2026' };
  /** Played with these words told back for what it tells; what it told, and what `ask` answers in it at the end. */
  async function played(body: string, ask = 'document.body.innerText.trim()', { words = EN, ms = 900, to = 'en' }: { words?: Record<string, string>; ms?: number; to?: string } = {}): Promise<{ told: string[]; lang: string; got: unknown }> {
    const page = await browser!.newPage(), given: Given = { to, words: {}, wait: false, here: true };
    try {
      await page.route(AT + '/**', async (r) => (r.request().url() === AT + '/'
        ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<script>window.told=[];const EN=${JSON.stringify(words)};addEventListener('message',e=>{const m=e.data;if(m.tiffin!=='tongue'||!m.lines)return;window.lang=m.lang;told.push(...m.lines);
            const out={};for(const l of m.lines){const k=EN[l]?l:l.replace(/\\d+/g,'{0}');if(EN[k])out[k]=EN[k]}if(Object.keys(out).length)e.source.postMessage({tiffin:'tongue',words:out},'*')})</script><iframe sandbox="allow-scripts allow-pointer-lock" src="/play/pg_1" width="390" height="700"></iframe>` })
        : r.fulfill({ body: withTongue(withBridge(`<!doctype html><html lang="ko"><head></head><body>${body}</body></html>`), given), headers: Object.fromEntries(playHeaders(AT, { own: AT + '/play/pg_1/' })) })));
      await page.goto(AT + '/');
      await new Promise((ok) => setTimeout(ok, ms));
      const got = await page.frames().find((f) => f.url().includes('/play/pg_1'))!.evaluate(ask);
      return { got, ...(JSON.parse(await page.evaluate('JSON.stringify({told,lang:window.lang||""})') as string) as { told: string[]; lang: string }) };
    } finally { await page.close(); }
  }
  it('tells what it shows, once, and has each in its place', async () => {
    const r = await played('<h1>해녀의 한 숨</h1><p>30초 남음</p><p>12초 남음</p><p>2026년 12월 26일</p><p>모르는 말</p><input placeholder="이름을 쓰세요"><b translate="no">해녀의 한 숨</b><p>— 7 —</p>', '[document.body.innerText.trim(),document.querySelector("input").placeholder,document.documentElement.lang].join("|")');
    expect(r.got).toBe("The haenyeo's breath\n\n30 seconds left\n\n12 seconds left\n\nDecember 26, 2026\n\n모르는 말\n\n해녀의 한 숨\n\n— 7 —|Write your name|en");
    expect(new Set(r.told).size).toBe(r.told.length);
    expect(r.lang).toBe('ko');
  });
  it('has a text of an SVG in its place, and each word that stands in a box of its own by itself', async () => {
    const r = await played('<svg width="300" height="40"><text y="20">해녀의 한 숨</text></svg><p><span style="display:inline-block">다시 시작</span><span style="display:inline-block">해녀의 한 숨</span></p>', 'document.querySelector("text").textContent+"|"+document.querySelector("p").textContent');
    expect(r.got).toBe("The haenyeo's breath|Start again The haenyeo's breath");
  });
  it('tells no label it has put there itself', async () => {
    const r = await played('<p>안녕</p><ul><li aria-label="첫 번째 줄">안녕</li></ul><script>setTimeout(()=>{const l=document.querySelector("li");l.parentElement.append(l)},400)</script>', 'document.querySelector("li").getAttribute("aria-label")', { words: { 안녕: 'Hello', '첫 번째 줄': 'The first line' } });
    expect(r.got).toBe('The first line');
    expect([...r.told].sort()).toEqual(['안녕', '첫 번째 줄']);
  });
  it('tells what comes later as it comes, a count once and a line being typed when it is whole', async () => {
    const r = await played('<p id="n"></p><p id="t"></p><script>let i=90;setInterval(()=>{n.textContent=(i--)+"초 남음"},100);const s="점수판을 봅니다";let j=0;setTimeout(function f(){t.textContent=s.slice(0,++j);if(j<s.length)setTimeout(f,40)},100)</script>', 't.textContent+"|"+n.textContent.replace(/\\d+/,"#")');
    expect(r.got).toBe('The scoreboard|# seconds left');
    expect(r.told.filter((l) => /초 남음/.test(l)).length).toBeLessThanOrEqual(4);
    expect(r.told.filter((l) => /^점/.test(l))).toEqual(['점수판을 봅니다']);
  });
  it('tells a line set one letter to an element as the line it is, and what is drawn on a canvas', async () => {
    const r = await played(`<h1>${[...'빗방울이 앉았다'].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</h1><canvas id="c" width="390" height="200"></canvas>
      <script>const x=c.getContext("2d");x.font="20px sans-serif";window.w=[];(function f(){x.clearRect(0,0,390,200);x.fillText("다시 시작",20,50);w.push(Math.round(x.measureText("다시 시작").width));requestAnimationFrame(f)})()</script>`, 'document.querySelector("h1").textContent.replace(/\\s+/g," ").trim()+"|"+(w[0]!==w[w.length-1])');
    expect(r.got).toBe('A raindrop sat|true');
    expect(r.told).toEqual(expect.arrayContaining(['빗방울이 앉았다', '다시 시작']));
  });
  it('tells a text drawn once on a canvas that stands, and leaves it as it was drawn', async () => {
    const r = await played('<canvas id="c" width="390" height="200"></canvas><script>const x=c.getContext("2d");x.font="20px sans-serif";x.fillText("다시 시작",20,50)</script>', 'c.toDataURL().length');
    expect(r.told).toEqual([]);
  });
  it('has a sentence with a word in bold whole, the word where it is said now, and one that lost it by its parts', async () => {
    const words = { '쓰기에는 <b>주소</b>가 남는다': 'The <b>address</b> remains for writing', '<b>열쇠</b>는 <b>서랍</b>에 있다': 'The <b>key</b> is in the <b>drawer</b>', '백 명 중': 'Out of a hundred', 일곱: 'Seven', 홈: 'Home', 설정: 'Settings', '점수 <b>{0}</b>점': 'Score <b>{0}</b>' };
    const r = await played('<h1>쓰기에는 <em>주소</em>가 남는다</h1><p><b>열쇠</b>는 <i>서랍</i>에 있다</p><h2>백 명 중 <em>일곱</em></h2><nav><span>홈</span> <span>설정</span></nav><p id="s">점수 <b>12</b>점</p><script>setTimeout(()=>{document.querySelector("#s b").textContent="13"},500)</script>',
      '[document.querySelector("em").textContent,document.querySelector("i").textContent,document.body.innerText.trim()].join("|")', { words: { ...words } });
    expect(r.told).toEqual(expect.arrayContaining(['쓰기에는 <b>주소</b>가 남는다', '<b>열쇠</b>는 <b>서랍</b>에 있다', '홈', '설정']));
    expect(r.got).toBe('address|drawer|The address remains for writing\n\nThe key is in the drawer\n\n백 명 중 일곱\nHome Settings\n\nScore 13');
  });
  it('changes nothing of a page nobody translates: its text, its counts and its language', async () => {
    const r = await played('<p>100만 명</p><p>해녀의 한 숨</p>', '[document.body.innerText.trim(),document.documentElement.lang,document.adoptedStyleSheets.length].join("|")', { words: {} });
    expect(r.got).toBe('100만 명\n\n해녀의 한 숨|ko|0');
  });
  /** What `ask` answers in a page played so: in this tongue, as written once the app says so, and in this tongue again; and whether it asks to be loaded anew. */
  async function turned(body: string, ask: string, given: Given = { to: 'en', words: EN, wait: false }): Promise<{ got: unknown[]; anew: boolean }> {
    const page = await browser!.newPage(), rest = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
    try {
      await page.route(AT + '/**', async (r) => (r.request().url() === AT + '/'
        ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<script>window.anew=false;addEventListener('message',e=>{if(e.data.tiffin!=='tongue')return;if(e.data.anew)anew=true;if(e.data.lines)e.source.postMessage({tiffin:'tongue',words:${JSON.stringify(EN)}},'*')})</script><iframe sandbox="allow-scripts allow-pointer-lock" src="/play/pg_1" width="390" height="700"></iframe>` })
        : r.fulfill({ body: withTongue(withBridge(`<!doctype html><html lang="ko"><head></head><body>${body}</body></html>`), given), headers: Object.fromEntries(playHeaders(AT, { own: AT + '/play/pg_1/' })) })));
      await page.goto(AT + '/'); await rest(900);
      const frame = page.frames().find((f) => f.url().includes('/play/pg_1'))!, got = [await frame.evaluate(ask)];
      for (const off of [true, false]) { await page.evaluate(`document.querySelector('iframe').contentWindow.postMessage({tiffin:'tongue',off:${off}},'*')`); await rest(80); got.push(await frame.evaluate(ask)); await rest(620); }
      return { got, anew: await page.evaluate('window.anew') as boolean };
    } finally { await page.close(); }
  }
  it('is as its maker wrote it at once, and in this tongue again, where it stands and plays on', async () => {
    const body = `<h1>해녀의 한 숨</h1><input placeholder="이름을 쓰세요"><h2>${[...'빗방울이 앉았다'].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</h2><p id="n"></p><div id="s"></div><script>s.attachShadow({mode:"open"}).innerHTML="<b>다시 시작</b>";window.runs=0;let i=90;setInterval(()=>{runs++;n.textContent=(i--)+"초 남음"},30)</script>`;
    const ask = '[document.querySelector("h1").textContent,document.querySelector("input").placeholder,document.querySelector("h2").textContent.replace(/\\s+/g," ").trim(),n.textContent.replace(/\\d+/,"#"),s.shadowRoot.textContent,document.documentElement.lang,runs>5].join("|")';
    const en = "The haenyeo's breath|Write your name|A raindrop sat|# seconds left|Start again|en|true", ko = '해녀의 한 숨|이름을 쓰세요|빗방울이 앉았다|#초 남음|다시 시작|ko|true';
    for (const given of [{ to: 'en', words: EN, wait: false }, { to: 'en', words: {}, wait: false, here: true }] as Given[]) expect(await turned(body, ask, given)).toEqual({ got: [en, ko, en], anew: false });
  });
  it('has what the page shows later as it is played then, and no size set here on a line as written', async () => {
    const long = { ...EN, '다시 시작': 'Start all of it again from the very beginning of the day' };
    const r = await turned('<b id="b" style="font-size:40px;white-space:nowrap">다시 시작</b><i id="i"></i><script>const d=document.createElement("u");d.textContent="해녀의 한 숨";document.body.append(d);setTimeout(()=>d.remove(),700);setInterval(()=>{i.textContent=document.documentElement.lang==="ko"?"해녀의 한 숨":"";if(i.textContent)document.body.append(d)},20)</script>',
      '[b.style.fontSize==="40px",b.textContent.length,i.textContent,d.textContent].join("|")', { to: 'en', words: long, wait: false });
    expect(r.got).toEqual([`false|${long['다시 시작'].length}||The haenyeo's breath`, 'true|5|해녀의 한 숨|해녀의 한 숨', expect.stringMatching(/^(?:true|false)\|56\|/)]);
  });
  it('asks to be loaded anew where the page has made more of a translation it read back: a copy of it, or its letters each apart', async () => {
    const p = (does: string): string => `<p id="p">해녀의 한 숨</p><p>다시 시작</p><script>addEventListener("load",()=>setTimeout(()=>{${does}},300))</script>`;
    for (const given of [{ to: 'en', words: EN, wait: false }, { to: 'en', words: {}, wait: false, here: true }] as Given[]) {
      expect((await turned(p('document.body.append(p.cloneNode(true))'), '1', given)).anew, 'a copy').toBe(true);
      expect((await turned(p('p.innerHTML=[...p.textContent].map(c=>"<span>"+c+"</span>").join("")'), '1', given)).anew, 'its letters').toBe(true);
      expect((await turned(p('const t=p.textContent;setInterval(()=>{if(document.documentElement.lang==="ko")p.textContent=t},50)'), '1', given)).anew, 'what it keeps').toBe(true);
      expect((await turned(p('document.body.append(document.createElement("hr"))'), '1', given)).anew, 'neither').toBe(false);
    }
  });
  it('asks to be loaded anew only where a canvas that shows a translation is not drawn again', async () => {
    const draws = (again: string) => `<canvas id="c" width="390" height="200"></canvas><script>const x=c.getContext("2d");x.font="20px sans-serif";(function f(){x.clearRect(0,0,390,200);x.fillText("다시 시작",20,50);${again}})()</script>`;
    expect((await turned(draws('requestAnimationFrame(f)'), '1')).anew).toBe(false);
    expect((await turned(draws(''), '1')).anew).toBe(true);
    // One that only measures shows nothing.
    expect((await turned('<script>const x=document.createElement("canvas").getContext("2d");x.measureText("다시 시작")</script>', '1')).anew).toBe(false);
  });
  it('says it was tapped, for the browser that fetches a tongue only then', () => {
    expect(readFileSync(new URL('../src/play/tongue.client.js', import.meta.url), 'utf8')).toMatch(/tiffin: 'tongue', tap: true/);
  });
});
