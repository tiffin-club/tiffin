import { describe, expect, it } from 'vitest';
import { BANNED, PERSONA } from '../src/model/persona.js';
import { talkFor } from '../src/model/talk.js';
import { missionText } from '../src/workspace/mission.js';
import { mannerOf } from '../src/market/packs.js';

/*
 * Owner 12-09, the Tiffin agent playbook: the agent is a concierge curator and the maintainer of the person's tiffin, not a
 * call centre. The character is code, held here: every talk carries it, and the words it never says are named.
 */
const talk = talkFor(mannerOf(''));

describe('the tiffin agent’s character is in every talk', () => {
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
});

describe('Google, when the agent asks, is asked in the character’s own way', () => {
  it('names what they said, then why reading it helps the next issue, then that it only reads, then leaves the choice to them', () => {
    const ask = missionText('ask', ['calendar']);
    expect(ask).toMatch(/name what they said/i);
    expect(ask).toMatch(/next issue/i);
    expect(ask).toMatch(/only read/i);
    expect(ask).toMatch(/the choice is theirs/i);
  });
});
