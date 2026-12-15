import { describe, expect, it } from 'vitest';
import { FILL, filledSpec, uncheckedIn, uncheckedLines } from '../src/make/unchecked.js';
import type { Spec } from '../src/make/order.js';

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

describe('the done card says what is left unchecked', async () => {
  const { uncheckedOf } = await import('../web/src/doing.js');
  it('in the talk\'s language, and nothing when every cell was found', () => {
    expect(uncheckedOf([{ step: 'check' }, { step: 'unchecked', n: 7 }], true)).toBe('확인 못 한 항목 7개');
    expect(uncheckedOf([{ step: 'unchecked', n: 7 }], false)).toBe('7 not checked');
    expect(uncheckedOf([{ step: 'check' }], true)).toBeNull();
  });
});
