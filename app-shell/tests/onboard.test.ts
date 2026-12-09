import { describe, expect, it } from 'vitest';
import { inView } from '../web/src/onboard.js';

describe('the first talk after Google', () => {
  it('shows only the question at hand: an answered one does not stay piled above it', () => {
    const turns = [{ step: 'born' }, { step: 'agree' }];
    expect(inView(turns)).toEqual([{ step: 'agree' }]);
    expect(inView([...turns, { step: 'about' }])).toEqual([{ step: 'about' }]);
  });
  it('the talk itself still keeps everything said', () => {
    const turns = [{ step: 'home', answer: 'hi' }, { step: 'talk', lines: ['hello'] }];
    expect(inView(turns)).toEqual(turns);
  });
});
