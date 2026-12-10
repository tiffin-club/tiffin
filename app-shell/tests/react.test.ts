import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STAMP_IDS, shownOf, stampOf } from '../src/model/craft.js';
import { TALK } from '../src/model/talk.js';
import { STAMPS } from '../web/src/stampIds.js';

describe('the agent can put a stamp on a line of theirs', () => {
  it('knows the same stamps the app draws', () => { expect([...STAMP_IDS]).toEqual([...STAMPS]); });
  it('takes the ✦ line off the reply and keeps the words', () => {
    expect(stampOf('Glad it worked.\n✦ smile')).toEqual({ text: 'Glad it worked.', stamp: 'smile' });
    expect(stampOf('No stamp here.')).toEqual({ text: 'No stamp here.' });
  });
  it('drops a stamp it does not have, and never shows the line', () => {
    expect(stampOf('Fine.\n✦ umbrella')).toEqual({ text: 'Fine.' });
    expect(shownOf('Fine.\n✦ sm')).toBe('Fine.');
  });
  it('is told to use one rarely, and never for bad news', () => {
    expect(TALK).toMatch(/✦ and one name from smile, grin/);
    expect(TALK).toMatch(/Rarely/);
    expect(TALK).toMatch(/never stands in for an answer or comes with bad news/);
  });
  it('lands on the last answer, drawn at the bubble corner', () => {
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/r\.stamp[\s\S]*i === t\.length - 2/);
    expect(readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8')).toMatch(/\.say\.me \.stamp/);
  });
});
