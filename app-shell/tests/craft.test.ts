import { describe, expect, it } from 'vitest';
import { briefOf, offersOf, pulse } from '../src/model/craft.js';

const me = (...lines: string[]) => lines.flatMap((text) => [{ who: 'agent', text: '...' }, { who: 'me', text }]);

describe('the pulse: how the person is answering', () => {
  it('is warm when they ask, ask for more, or show delight', () => {
    expect(pulse(me('뜨개 트렌드', '오오 이거 더 보여주세요'))).toBe('warm');
    expect(pulse(me('ok', 'what do people knit in Japan?'))).toBe('warm');
    expect(pulse(me('ㅋㅋㅋ 귀엽다'))).toBe('warm');
    expect(pulse(me('trends', 'I started last winter and I keep making the same scarf over and over'))).toBe('warm');
  });

  it('is warm when they tap an offer: a choice made is a person leaning in, not a plain answer', () => {
    expect(pulse([{ who: 'agent', text: '...' }, { who: 'me', text: '뜨개 유튜버', tap: true }])).toBe('warm');
    expect(pulse([{ who: 'me', text: '잘 몰라요, 골라 주세요', tap: true }])).toBe('warm');
  });

  it('does not take the Korean particle 와 for delight', () => {
    expect(pulse(me('친구와 같이 뜨개질해요'))).toBe('flat');
    expect(pulse(me('와 예쁘다'))).toBe('warm');
  });

  it('is quiet on a nod, a word, or a reply far shorter than the last', () => {
    expect(pulse(me('네'))).toBe('quiet');
    expect(pulse(me('좋아요.'))).toBe('quiet');
    expect(pulse(me('okay'))).toBe('quiet');
    expect(pulse(me('I like the colours of the Scandinavian ones a lot', 'colours mostly'))).toBe('quiet');
  });

  it('is flat on a plain answer, and when they have said nothing but a link', () => {
    expect(pulse(me('trends in knitting'))).toBe('flat');
    expect(pulse(me('https://m.yarn-a.com'))).toBe('flat');
    expect(pulse([])).toBe('flat');
  });
});

describe('offers come off the end of a reply, three or none', () => {
  it('takes three short, distinct offers off the last line', () => {
    expect(offersOf('뜨개질에 관심이 많으시군요.\n» 트렌드 | 유튜버 | 해외')).toEqual({ text: '뜨개질에 관심이 많으시군요.', offers: ['트렌드', '유튜버', '해외'] });
  });

  it('drops an offer line that is not three, repeats itself, or runs long, and leaves a reply without one alone', () => {
    expect(offersOf('Hi.\n» a | b')).toEqual({ text: 'Hi.' });
    expect(offersOf('Hi.\n» a | A | b')).toEqual({ text: 'Hi.' });
    expect(offersOf(`Hi.\n» a | b | ${'x'.repeat(41)}`)).toEqual({ text: 'Hi.' });
    expect(offersOf('Just a reply.')).toEqual({ text: 'Just a reply.' });
  });
});

describe('a page brief is read wherever the ▸ line stands', () => {
  it('takes the brief before an offer line, and drops the offers, so neither shows in the reply', () => {
    expect(briefOf('Ramen it is.\n▸ Ramen nights — The broth shops open late\n» Tonkotsu | Shoyu | Miso')).toEqual({ text: 'Ramen it is.', into: 'Ramen nights', brief: 'The broth shops open late' });
  });
  it('takes the last ▸ line when there are two, and keeps words said after it', () => {
    const r = briefOf('Here.\n▸ Old — first\nOne more thing.\n▸ Ramen nights — The broth');
    expect(r).toEqual({ text: 'Here.\nOne more thing.', into: 'Ramen nights', brief: 'The broth' });
    expect(briefOf('Here.\n▸ Ramen — broth\nSee you soon.').text).toBe('Here.\nSee you soon.');
  });
  // Owner 12-13: feedback on the open page makes that page again; the agent marks such a brief with ↻.
  it('reads a brief that makes the open page again (↻) apart from one that adds a page', () => {
    expect(briefOf('바꿀게요.\n▸ 뜨개질 — ↻ 한 화면, 실이 움직이는 장면')).toEqual({ text: '바꿀게요.', into: '뜨개질', brief: '한 화면, 실이 움직이는 장면', redo: true });
    expect(briefOf('Here.\n▸ Ramen — broth').redo).toBeUndefined();
  });
  it('leaves a reply with no ▸ line as it is', () => {
    expect(briefOf('Just talk.\n» a | b | c')).toEqual({ text: 'Just talk.\n» a | b | c' });
  });
});
