import { describe, expect, it } from 'vitest';
import { BANNED, PERSONA, VOICE, floorOf, withoutBanned } from '../src/model/persona.js';
import { talkFor } from '../src/model/talk.js';
import { mannerOf } from '../src/market/packs.js';

/*
 * Owner 12-09, the Tiffin agent playbook: the agent is a concierge curator and the maintainer of the person's tiffin, not a
 * call centre. The character is code, held here: every talk carries it, and the words it never says are named.
 */
const talk = talkFor(mannerOf(''));

describe('the tiffin agent’s character is in every talk', () => {
  it('is a very young French gentleman of a concierge, in the app and for a guest alike (owner 12-23)', () => {
    for (const text of [PERSONA.join('\n'), VOICE.join('\n')]) expect(text).toMatch(/very young, very capable French gentleman who controls everything/);
  });
  it('is the curator, the maintainer and the concierge, each by what it does', () => {
    for (const word of ['curator', 'maintainer', 'concierge']) expect(PERSONA.join('\n').toLowerCase()).toContain(word);
    expect(talk).toContain(PERSONA[0]);
  });
  it('never speaks as a call centre: every banned line is named, in both languages the person may write in', () => {
    expect(BANNED.length).toBeGreaterThanOrEqual(8);
    for (const phrase of BANNED) expect(talk).toContain(phrase);
    expect(BANNED).toEqual(expect.arrayContaining(['How can I help you?', 'Great question!', '무엇을 도와드릴까요?', '좋은 질문이에요!', '더 필요하시면 말씀하세요.']));
  });
  it('matches their rhythm, reacts before it works, and keeps its decoration to almost nothing', () => {
    expect(talk).toMatch(/one line from them gets one or two sentences/i);
    expect(talk).toMatch(/react to what they said first, then do the work/i);
    expect(talk).toMatch(/at most one exclamation mark/i);
    expect(talk).toMatch(/at most one emoji/i);
  });
  it('after setup it never asks again what they already chose, and offers one thing, not a form', () => {
    expect(talk).toMatch(/never ask again what they already chose/i);
    expect(talk).toMatch(/one proposal for the first issue or one light question/i);
    expect(talk).toMatch(/never a list of options|no survey/i);
  });
  it('keeps the tiffin up: feedback goes into the next issue at once, and settled taste is not asked twice', () => {
    expect(talk).toMatch(/leave that out/i);
    expect(talk).toMatch(/next issue/i);
    expect(talk).toMatch(/stale|duplicate/i);
  });
  it('says only what it has checked as fact, and marks the rest; where it cannot, one line why and the next choice', () => {
    expect(talk).toMatch(/not checked yet/i);
    expect(talk).toMatch(/next choice|what can be done next/i);
  });
  it('opens on what it has prepared, never on how it could help, and never claims an act that waits for their tap', () => {
    for (const text of [talk, VOICE.join('\n')]) {
      expect(text).toMatch(/prepare[sd]? .*before you speak of it/i);
      expect(text).toMatch(/never on how you could help|never .*whether to start/i);
      expect(text).toMatch(/never say .*(sent|paid|deleted|published).*wait for their tap/i);
    }
  });
  it('gives a choice its grounds and its pick, then the taps; a guest agent has no taps to give', () => {
    expect(talk).toMatch(/say your pick and the one or two lines it rests on/i);
    expect(talk).toMatch(/then the taps/i);
    expect(VOICE.join('\n')).not.toMatch(/the taps/i);
  });
});


describe('no command or model to switch to reaches the person', () => {
  it('a line that tells a CLI command or a model change goes whole; the rest stays', () => {
    expect(withoutBanned('Tide tables are in.\nRun hermes config set model x to switch.')).toBe('Tide tables are in.');
    expect(withoutBanned('Codex is on it.\nThe low is at 7.')).toBe('The low is at 7.');
  });
});

/*
 * Owner 12-15: the talk is written in the skeleton of ASD-STE100 at about 80% (active voice, one fact to a sentence, one
 * word to a thing, numbers and doubt kept, no opener about itself), and the tone of a gentleman concierge sits on it.
 */
describe('the talk is in plain short sentences, in the concierge\'s tone', () => {
  it('speaks in the active voice: who does what', () => {
    for (const text of [talk, VOICE.join('\n')]) expect(text).toMatch(/active voice: say who does what/i);
  });
  it('holds one fact to a sentence: at most 25 words to explain and 20 to instruct', () => {
    for (const text of [talk, VOICE.join('\n')]) {
      expect(text).toMatch(/one fact to a sentence/i);
      expect(text).toMatch(/at most 25 words to explain/i);
      expect(text).toMatch(/at most 20 to instruct/i);
    }
  });
  it('keeps one word for one thing, and keeps their numbers and conditions as they are', () => {
    for (const text of [talk, VOICE.join('\n')]) {
      expect(text).toMatch(/one word for one thing/i);
      expect(text).toMatch(/never swap in a synonym/i);
      expect(text).toMatch(/keep every number and every condition/i);
    }
  });
  it('opens on the answer, with no line about the question, the language or its own workings', () => {
    for (const text of [talk, VOICE.join('\n')]) expect(text).toMatch(/no opener about the question, the language you chose or your own workings/i);
  });
  it('sets the gentleman concierge on top: courteous and restrained, in the app and for a guest alike', () => {
    for (const text of [talk, VOICE.join('\n')]) expect(text).toMatch(/on those short sentences, speak as a gentleman concierge/i);
  });
  it('reads the page they have open before every reply, so a short line is answered about that page', () => {
    expect(talk).toMatch(/read "open" before every reply/i);
    expect(talk).toMatch(/a short line .* is about that page/i);
  });
});

describe('an opener about the question or the language never reaches the person', () => {
  it.each([
    ['Good question! The tide turns at 7.', 'The tide turns at 7.'],
    ['That is a great question. The tide turns at 7.', 'The tide turns at 7.'],
    ["I'll answer in Korean. 조수는 7시에 바뀝니다.", '조수는 7시에 바뀝니다.'],
    ['I will reply in English.\nThe tide turns at 7.', 'The tide turns at 7.'],
    ['한국어로 답하겠습니다. 조수는 7시에 바뀝니다.', '조수는 7시에 바뀝니다.'],
    ['좋은 질문입니다. 조수는 7시에 바뀝니다.', '조수는 7시에 바뀝니다.'],
  ])('%j opens on the answer', (said, heard) => expect(floorOf(said)).toBe(heard));
  it('keeps a sentence of the answer that only mentions a question or a language', () => {
    for (const s of ['A good question to ask the harbour office is when the tide turns.', 'The guide is in Korean and English.', '이 질문은 어제 다룬 조수와 같습니다.']) expect(floorOf(s)).toBe(s);
  });
  it('takes only the opener: a reply that is nothing but one is left as it was, never emptied', () => {
    expect(floorOf('Good question!')).toBe('Good question!');
  });
});
