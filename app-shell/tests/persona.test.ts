import { describe, expect, it } from 'vitest';
import { BANNED, PERSONA, VOICE, withoutBanned } from '../src/model/persona.js';
import { talkFor } from '../src/model/talk.js';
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
