import { describe, expect, it } from 'vitest';
import { offersOf, pulse } from '../src/model/craft.js';

const me = (...lines: string[]) => lines.flatMap((text) => [{ who: 'agent', text: '...' }, { who: 'me', text }]);

describe('the pulse: how the person is answering', () => {
  it('is warm when they ask, ask for more, or show delight', () => {
    expect(pulse(me('뜨개 트렌드', '오오 이거 더 보여주세요'))).toBe('warm');
    expect(pulse(me('ok', 'what do people knit in Japan?'))).toBe('warm');
    expect(pulse(me('ㅋㅋㅋ 귀엽다'))).toBe('warm');
    expect(pulse(me('trends', 'I started last winter and I keep making the same scarf over and over'))).toBe('warm');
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
