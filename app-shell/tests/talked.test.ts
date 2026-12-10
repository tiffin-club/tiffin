import { describe, expect, it } from 'vitest';
import { joined, noModel, WIN, type TalkTurn as Turn } from '../web/src/talked.js';

/* Owner 12-09: "챗 창이 여러개의 창에서 열려있을때 연동되지 않음". What another window said joins this one's talk. */
describe('the talk said in another window', () => {
  const other = 'w_windowBBBBBBBB';
  it('the person\'s words answer the last turn, and the agent\'s come as a turn of their own with its taps and visual', () => {
    const turns: Turn[] = [{ step: 'home' }];
    expect(joined(turns, [
      { n: 1, win: other, who: 'me', text: 'Ramen in Seoul?' },
      { n: 2, win: other, who: 'agent', text: 'Three places.\n\nAll near Euljiro.', offers: ['Map them'], unsure: 'Not sure', visual: '<b>3</b>' },
    ])).toEqual([
      { step: 'home', answer: 'Ramen in Seoul?' },
      { step: 'talk', lines: ['Three places.', 'All near Euljiro.'], choices: [{ label: 'Map them', kind: 'quiet', say: true }, { label: 'Not sure', kind: 'quiet', say: true }], visual: '<b>3</b>' },
    ]);
  });
  it('a turn this window is still waiting on stays last', () => {
    const turns: Turn[] = [{ step: 'talk', lines: ['Hi'], answer: 'Mine' }, { step: 'talk', lines: [], waiting: true }];
    expect(joined(turns, [{ n: 3, win: other, who: 'agent', text: 'From the other window.' }])).toEqual([
      { step: 'talk', lines: ['Hi'], answer: 'Mine' },
      { step: 'talk', lines: ['From the other window.'] },
      { step: 'talk', lines: [], waiting: true },
    ]);
  });
  it('each window has its own id, in the shape the server keeps', () => {
    expect(WIN).toMatch(/^w_[A-Za-z0-9]{8,32}$/);
  });
});

/*
 * Owner 12-10: "I can't talk here yet." came back for every line, saying nothing of why or what to do. And (audit 12-10,
 * hermes.tiffin.club): with Hermes silent the curtain fell to one fixed English apology and a single tap, whatever language
 * the person wrote in, and no way to just try again.
 */
describe('no model answering here', () => {
  it('names what is missing and offers the way out as taps, not the same line again', () => {
    const a = noModel(false, 'Any news?');
    expect(a.lines.join(' ')).toContain('no model');
    expect(a.choices).toEqual([{ label: 'Use my ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' }]);
  });
  it('with a Hermes that is not answering, says that first and offers to try again with the same line', () => {
    const a = noModel(true, 'Any news?');
    expect(a.lines[0]).toBe('Hermes isn’t answering just now.');
    expect(a.choices).toEqual([{ label: 'Try again', kind: 'quiet', retry: 'Any news?' }, { label: 'Use my ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' }]);
  });
  it('speaks the language of the person’s last line: Korean for Hangul', () => {
    const a = noModel(true, '반도체 공급망 오늘 뭐가 제일 중요해?');
    expect(a.lines[0]).toBe('Hermes가 지금 답하지 않아요.');
    expect(a.choices.map((c) => c.label)).toEqual(['다시 시도', 'ChatGPT로 이어가기']);
    expect(a.choices[0]).toMatchObject({ retry: '반도체 공급망 오늘 뭐가 제일 중요해?' });
    expect(noModel(false, '안녕').lines.join(' ')).toMatch(/[가-힣]/);
  });
});
