import { describe, expect, it } from 'vitest';
import { backOf, dayEnds, joined, limited, noModel, offered, paragraphs, restored, WIN, type TalkTurn as Turn } from '../web/src/talked.js';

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
  it('the talk so far stands in place of the home greeting, above a making card that came back first (owner 12-11)', () => {
    const turns: Turn[] = [{ step: 'home' }, { step: 'talk', lines: [], making: { id: 1 } } as Turn];
    expect(restored(turns, [
      { n: 1, win: other, who: 'me', text: 'A 3D page of the planets?' },
      { n: 2, win: other, who: 'agent', text: 'Making it now.' },
    ])).toEqual([
      { step: 'talk', lines: [], answer: 'A 3D page of the planets?' },
      { step: 'talk', lines: ['Making it now.'] },
      { step: 'talk', lines: [], making: { id: 1 } },
    ]);
    expect(restored(turns, [])).toBe(turns);
    // A card kept over the start stays above; the kept talk takes the home's place.
    const kept = [{ step: 'talk', lines: [], making: { id: 2 } } as Turn, { step: 'home' }];
    expect(restored(kept, [{ n: 3, win: other, who: 'agent', text: 'Back.' }])).toEqual([kept[0], { step: 'talk', lines: ['Back.'] }]);
  });
  it('a talk that opens with the agent\'s line (the greeting kept) leaves no empty turn before it', () => {
    expect(restored([{ step: 'home' }], [{ n: 1, win: other, who: 'agent', text: 'Abu Dhabi on Sunday.' }])).toEqual([{ step: 'talk', lines: ['Abu Dhabi on Sunday.'] }]);
  });
  it('a step the person was led to (not the home) keeps its turn, the talk goes under it', () => {
    expect(restored([{ step: 'apps' }], [{ n: 1, win: other, who: 'me', text: 'Hi' }])).toEqual([{ step: 'apps', answer: 'Hi' }]);
  });
  it('a second line from the person before any answer is a turn of its own, the first stays (QA 2026-12-11)', () => {
    expect(joined([{ step: 'home' }], [
      { n: 1, win: other, who: 'me', text: 'first' },
      { n: 2, win: other, who: 'me', text: 'second' },
      { n: 3, win: other, who: 'agent', text: 'answer' },
    ])).toEqual([{ step: 'home', answer: 'first' }, { step: 'talk', lines: [], answer: 'second' }, { step: 'talk', lines: ['answer'] }]);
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
  it('with Hermes silent, the first tap says the same line again; with no model at all there is none', () => {
    expect(noModel(true, 'Any news?', 'en-US').choices).toEqual([{ label: 'Try again', kind: 'quiet', retry: 'Any news?' }, { label: 'Use my ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' }]);
    expect(noModel(true, '반도체 공급망 오늘 뭐가 제일 중요해?').choices.map((c) => c.label)).toEqual(['다시 시도', 'ChatGPT로 이어가기']);
    expect(noModel(true, '반도체 공급망 오늘 뭐가 제일 중요해?').choices[0]).toMatchObject({ retry: '반도체 공급망 오늘 뭐가 제일 중요해?' });
    expect(noModel(false, 'Any news?', 'en-US').choices).toEqual([{ label: 'Use my ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' }]);
  });
  // Owner 12-10: a question asked in Korean came back in English, "Hermes isn't answering", with no word of what to do.
  it('answers in the language the person spoke, plainly, with the way out as a tap', () => {
    const away = noModel(true, '오늘 환율이 왜 올랐어요?');
    expect(away.lines).toEqual(['죄송합니다, 지금 Hermes가 답하지 않고, 대신 말할 모델도 없습니다.', 'ChatGPT로 이어갈까요?']);
    expect(away.choices.map((c) => c.label)).toEqual(['다시 시도', 'ChatGPT로 이어가기']);
    expect(noModel(false, '안녕하세요').lines[0]).toBe('아직 대신 말할 모델이 없습니다.');
  });
  it('follows the phone when the last words say nothing of a language', () => {
    expect(noModel(false, '👍', 'ko-KR').lines[0]).toBe('아직 대신 말할 모델이 없습니다.');
    expect(noModel(false, '👍', 'en-US').lines[0]).toBe('Pardon me, I have no model to speak with yet.');
    expect(noModel(false, 'What matters today?', 'ko-KR').lines[0]).toBe('Pardon me, I have no model to speak with yet.');
  });
});

describe('Google, asked in the agent’s own words (owner 12-10)', () => {
  it('comes as one tap to connect and one to put it off, the address being the app’s', () => {
    expect(offered({ google: ['Connect Google', 'Not now'] })).toEqual([
      { label: 'Connect Google', kind: 'solid', href: '/auth/google/workspace/start' },
      { label: 'Not now', kind: 'quiet' },
    ]);
    expect(offered({})).toEqual([]);
  });
});

/* Owner 12-10: "모바일 채팅창에서 나가기 위해서 뒤로가기를 다섯여섯번 눌렀어". */
describe('the way back at the curtain\'s top left', () => {
  it('leaves a free talk in one tap, however long it has run', () => {
    expect(backOf([{ step: 'home' }, { step: 'talk' }, { step: 'talk' }, { step: 'talk' }, { step: 'talk' }, { step: 'talk' }])).toBe('fold');
  });
  it('folds at the first step', () => {
    expect(backOf([{ step: 'hello' }])).toBe('fold');
    expect(backOf([])).toBe('fold');
  });
  it('goes one step back in a guided step', () => {
    expect(backOf([{ step: 'hello' }, { step: 'birthday' }])).toBe('step');
    expect(backOf([{ step: 'talk' }, { step: 'lead' }])).toBe('step');
  });
});

describe('the agent\'s words as bubbles', () => {
  it('a paragraph to a bubble', () => {
    expect(paragraphs('one\n\ntwo')).toEqual(['one', 'two']);
  });
  // Owner 12-11: a reply's fifth paragraph and on were never shown.
  it('nothing past the fourth bubble is dropped: the last one holds the rest', () => {
    expect(paragraphs('1\n\n2\n\n3\n\n4\n\n5\n\n6')).toEqual(['1', '2', '3', '4\n\n5\n\n6']);
  });
  it('a fence with blank lines in it stays one bubble', () => {
    expect(paragraphs('see:\n\n```\na\n\nb\n```\n\nend')).toEqual(['see:', '```\na\n\nb\n```', 'end']);
  });
});

/*
 * Owner 12-11: a person who reaches the house's share must not take it for a fault. The agent says which share it is, when
 * it comes back in the person's own clock, and the tap to go on at once is always there where it can be of use.
 */
describe('the house share reached', () => {
  const seoul = 'Asia/Seoul';
  // 22:00 in Seoul on the 11th: the share comes back at 09:00 on the 12th, the next day.
  const night = Date.UTC(2026, 11, 11, 13);
  // 05:00 in Seoul on the 12th: the same share comes back at 09:00 that morning.
  const dawn = Date.UTC(2026, 11, 11, 20);

  it('the day ends at UTC midnight, where the house counts it', () => {
    expect(dayEnds(night)).toBe(Date.UTC(2026, 11, 12));
    expect(dayEnds(Date.UTC(2026, 11, 12))).toBe(Date.UTC(2026, 11, 13));
  });

  it('says the time in the person\'s clock, with tomorrow only where it is another day there', () => {
    expect(limited('talk', 'connect', night, seoul).lines).toEqual(['We’ve reached today’s free chat limit. It resets at 9:00 AM tomorrow, or you can connect your ChatGPT to keep going right away.']);
    expect(limited('talk', 'connect', dawn, seoul).lines[0]).toContain('It resets at 9:00 AM, or');
    expect(limited('talk', 'connect', night, 'America/Los_Angeles').lines[0]).toContain('It resets at 4:00 PM, or');
  });

  it('says the making share as its own, and keeps the way on at hand', () => {
    expect(limited('make', 'connect', night, seoul)).toEqual({
      lines: ['Today’s free page-making limit is reached. It resets at 9:00 AM tomorrow, or connect your ChatGPT to create more now.'],
      choices: [{ label: 'Use my ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' }],
    });
    expect(limited('talk', 'connect', night, seoul).choices).toEqual([{ label: 'Use my ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' }]);
  });

  it('a ChatGPT OpenAI signed out is reconnected, and one that works is not offered again', () => {
    const r = limited('make', 'reconnect', night, seoul);
    expect(r.choices).toEqual([{ label: 'Reconnect ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' }]);
    expect(r.lines[0]).toBe('Today’s free page-making limit is reached. It resets at 9:00 AM tomorrow, or reconnect your ChatGPT to create more now.');
    expect(limited('talk', 'none', night, seoul)).toEqual({ lines: ['We’ve reached today’s free chat limit. It resets at 9:00 AM tomorrow.'], choices: [] });
  });
});
