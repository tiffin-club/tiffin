import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BADGES, greetingOf } from '../web/src/hello.js';

/* Spec 12-11 (baseline 1): the greeting from what was read is asked into a talk with nothing kept, and its sources are drawn as marks, not emoji. */
describe('the greeting from what was read', () => {
  it('has a word and a drawn mark for every source the server names, and no emoji', () => {
    expect(Object.keys(BADGES).sort()).toEqual(['calendar', 'drive', 'gmail', 'hermes', 'tiffins']);
    for (const b of Object.values(BADGES)) expect(b.label).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('shows at most two paragraphs of a greeting, whatever the model wrote', () => {
    expect(greetingOf('One.\n\nTwo.\n\nThree.')).toEqual(['One.', 'Two.']);
    expect(greetingOf('Only one.')).toEqual(['Only one.']);
  });
});

/*
 * Owner 12-11: a talk kept is never covered by a greeting. The app speaks first only into a talk with nothing kept, and every
 * way back to the home reads the kept talk again; no daily greeting, no home line that lists tiffins.
 */
describe('the app and the talk kept', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('greets only where nothing is kept, and the home reads the kept talk again', () => {
    // Moved into a tiffin with no talk of its own, the app does not greet: that tiffin's proposal opens it.
    expect(app).toMatch(/if \(r\.lines\.length\) setTurns\(\(t\) => restored\(quiet \? startOver\(t, \{ step: 'home' \}\) : t, r\.lines\)\); else if \(!quiet\) greet\(\)/);
    expect(app).not.toMatch(/helloDue|helloMark/);
    expect(app).toMatch(/if \(step === 'home'\) resume\.current\(\)/);
    expect(app).not.toMatch(/I’m keeping/);
  });
});
