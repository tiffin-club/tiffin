import { describe, expect, it } from 'vitest';
import { FILL, fillMaterial, filledSpec, uncheckedIn, uncheckedLines } from '../src/make/unchecked.js';
import type { Spec } from '../src/make/order.js';
import type { Rail, Rails } from '../src/model/ask.js';
import { makePage, type MakeEnv } from '../src/page/make.js';
import type { Row } from '../src/run/runs.js';
import { bucket } from './bucket.js';
import { d1 } from './d1.js';

/*
 * #512 (QA #7): a page on three hot springs came out with all 18 figure cells "확인 전", though the same run's search had
 * read a price guide; the done card looked like any other. The order's lines left unchecked are now looked up once more
 * by a search that must name the page it read each figure on, and the cells still unchecked are counted for the card.
 */
const spec = (copy: string[], back: string[] = []): Spec => ({ title: '겨울, 온천 세 곳', theme: '#24343a', palette: ['#24343a', '#f3ede3'], kit: null, front: '', touch: '', back: back.map((text) => ({ role: 'cell', text, link: null })), pictures: [], copy, scene: null });

describe('what is left unchecked', () => {
  it('counts each unchecked cell of a page, in its words or its script, in Korean and English', () => {
    const html = '<style>.ph{color:red}</style><div class="ph">확인 전</div><td>미확인</td><script>var d=[{fee:"요금 미확인"},{km:"not checked yet"}]</script><p>TBD</p>';
    expect(uncheckedIn(html)).toBe(5);
    expect(uncheckedIn('<p>65,000원 · 19,000원 (15시 이후)</p>')).toBe(0);
  });
  it('a line that only promises to fill later is not a cell', () => {
    expect(uncheckedIn('<p>확인되면 채워 둘게요.</p>')).toBe(0);
  });
  it('names the order\'s lines that hold an unchecked figure', () => {
    expect(uncheckedLines(spec(['아산 스파비스 · 거리 확인 전', '오후권 19,000원'], ['파라다이스 스파 도고 12월 입장료: 미확인']))).toEqual(['아산 스파비스 · 거리 확인 전', '파라다이스 스파 도고 12월 입장료: 미확인']);
  });
});

describe('a figure found is put in its line', () => {
  const read = ['https://www.spavis.co.kr/price', 'https://www.paradisedogo.com/'];
  const s = spec(['아산 스파비스 · 12월 입장료 확인 전', '거리 확인 전'], ['파라다이스 스파 도고 12월 입장료: 미확인']);
  it('takes a line filled from a page the search read, in the copy and on the back', () => {
    const answer = JSON.stringify({ filled: [
      { line: '아산 스파비스 · 12월 입장료 확인 전', with: '아산 스파비스 · 12월 입장료 성인 32,000원', source: 'https://www.spavis.co.kr/price' },
      { line: '파라다이스 스파 도고 12월 입장료: 미확인', with: '파라다이스 스파 도고 12월 입장료: 성인 25,000원', source: 'https://www.paradisedogo.com/' },
    ] });
    const out = filledSpec(s, answer, read);
    expect(out.copy).toEqual(['아산 스파비스 · 12월 입장료 성인 32,000원', '거리 확인 전']);
    expect(out.back[0]!.text).toBe('파라다이스 스파 도고 12월 입장료: 성인 25,000원');
  });
  it('keeps the line unchecked where the source was not read, the figure is missing, or the line is not one left open', () => {
    const answer = JSON.stringify({ filled: [
      { line: '아산 스파비스 · 12월 입장료 확인 전', with: '아산 스파비스 · 12월 입장료 성인 32,000원', source: 'https://made-up.example/' },
      { line: '거리 확인 전', with: '거리 꽤 멂', source: read[0] },
      { line: '오후권 19,000원', with: '오후권 9,000원', source: read[0] },
    ] });
    expect(filledSpec(s, answer, read)).toEqual(s);
    expect(filledSpec(s, 'not json', read)).toEqual(s);
  });
  it('asks for a figure only as a page states it, and for its source', () => {
    expect(FILL).toMatch(/source/);
    expect(FILL).toMatch(/Leave out every line you did not find/);
  });
});

/*
 * #512, after: a page on three Asan hot springs (staging 12-15) left distances and prices open, and the search for them
 * read English Wikipedia pages on train stations (Asan station, Osan station) and a Mexican hotel. The lines were bare
 * cells ("확인 전", "거리 확인 전") with no place in them, so the search did not know what to look for, and one figure
 * found for a bare cell went into every cell of the same words.
 */
describe('the search knows what each open line is about', () => {
  const s = spec(['안성시청 출발, 온천 세 곳', '아산 스파비스', '확인 전', '파라다이스 스파 도고', '확인 전', '오후권 19,000원'], ['거리 확인 전']);
  it('is given the whole order, so a bare cell has its place beside it', () => {
    const parts = fillMaterial('안성시청에서 아산 온천 세 곳 비교', s);
    expect(parts.map((p) => p.name)).toEqual(['brief', 'page', 'open']);
    expect(parts[1]!.text).toContain('아산 스파비스\n확인 전\n파라다이스 스파 도고');
    expect(parts[2]!.text).toBe('확인 전\n거리 확인 전');
  });
  it('never puts one figure into two cells of the same words', () => {
    const answer = JSON.stringify({ filled: [{ line: '확인 전', with: '32,000원', source: 'https://www.spavis.co.kr/price' }] });
    expect(filledSpec(s, answer, ['https://www.spavis.co.kr/price'])).toEqual(s);
  });
  it('searches each place in the language its own pages use, and keeps a figure only from a page about that very place', () => {
    expect(FILL).toMatch(/language the place's own pages/);
    expect(FILL).toMatch(/about that very place or thing/);
    expect(FILL).toMatch(/between the same two points/);
  });
});


/*
 * QA 12-15, after #512: a page of five subway stations showed the right figures and all five rows "확인 전". Its run's fill
 * made no search (run_cost: 0 searches), so nothing could be kept. A fill that searched nothing is asked once more, and once
 * the fill has checked every open line, a page that still marks figures unchecked is a fault sent back to the builder.
 */
describe('figures the fill checked are not shown unchecked', async () => {
  const { overMarked } = await import('../src/make/unchecked.js');
  const page = '<script type="application/json" id="tiffin-kit">{"motif":"확인 전인 값마다 점선"}</script><td>시청</td><td>1</td><td class="st">확인 전</td><td>잠실</td><td>1</td><td class="st">확인 전</td>';
  it('every open line filled: a page still marking cells unchecked is told to show them checked', () => {
    expect(overMarked(page, 0, 5)).toHaveLength(1);
    expect(overMarked(page, 0, 5)[0]).toMatch(/marks 2 as unchecked/);
  });
  it('the kit\'s own words are not cells', () => {
    expect(overMarked('<script type="application/json" id="tiffin-kit">{"motif":"확인 전"}</script><td>1</td>', 0, 5)).toEqual([]);
  });
  it('nothing filled, or lines still open: an unchecked mark stays, as it is true', () => {
    expect(overMarked(page, 0, 0)).toEqual([]);
    expect(overMarked(page, 2, 3)).toEqual([]);
  });
});

describe('the make asks the fill once more when it searched nothing', () => {
  /** The searches a make asks for its open lines, where the first `idle` of them read no page. */
  async function fills(idle: number): Promise<number> {
    let asked = 0;
    const order = { ...spec(['Spa entry: not checked yet'], ['The price page']), touch: 'drag' };
    const rail: Rail = { chat: async (q) => {
      if (!q.system.includes(FILL)) return { text: q.system.includes('you do not write the page') ? JSON.stringify(order) : '<!doctype html><html><body><h1>Spa</h1></body></html>' };
      asked++;
      return asked <= idle ? { text: '{"filled":[]}', searches: 0, read: [] } : { text: '{"filled":[]}', searches: 1, read: ['https://www.spavis.co.kr/price'] };
    } };
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
    const run = { id: 'run_1', person_id: 'p1', kind: 'make', lock: 'make:p1', track_id: null, asked: JSON.stringify({ brief: 'Three hot springs', into: 'Hot springs', talk: '', name: 'A', likes: [] }), state: 'making', stop: 0, steps: '[]', tiffin: null, page_id: null, code: '', rules: '', release: null, started_at: 0, ended_at: null } as Row;
    await makePage({ DB: db, R2: bucket() } as unknown as MakeEnv, run, { house: rail } as Rails, () => undefined);
    return asked;
  }
  it('asks again on a fill with no search and no page read, once and no more', async () => {
    expect(await fills(0)).toBe(1);
    expect(await fills(1)).toBe(2);
    expect(await fills(9)).toBe(2);
  });
  it('src/page/make.ts names the cells still unchecked for the card', async () => {
    expect((await import('node:fs')).readFileSync(new URL('../src/page/make.ts', import.meta.url), 'utf8')).toMatch(/\.\.\.overMarked\(h, open, filled\)/);
  });
});
