import { describe, expect, it } from 'vitest';
import { framesOf, kindOf, tells } from '../web/src/pace.js';

describe('what is timed', () => {
  it('says the longest the screen stood still, and all that was over what a person sees', () => {
    expect(framesOf([0, 16, 33, 233, 250, 320])).toEqual({ g: 200, s: 170, f: 5, w: 320 });
    expect(framesOf([])).toEqual({ g: 0, s: 0, f: 0, w: 0 });
  });
  it('names a press by what it is on, and nothing else of it', () => {
    const on = (has: string) => ({ closest: (q: string) => (q.split(', ').includes(has) ? {} : null) });
    expect([on('.tabs button'), on('.focus-exit'), on('.lead-play'), on('.card'), on('.x'), null].map((e) => kindOf(e))).toEqual(['box', 'back', 'play', 'open', 'press', 'press']);
  });
  it('is told by a twin alone', () => { expect(['staging.tiffin.club', 'hermes.tiffin.club', 'app.tiffin.club', 'tiffin.club'].map(tells)).toEqual([true, true, false, false]); });
});
