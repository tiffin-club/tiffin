import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { seatName } from '../web/src/seat.js';

// P1-13, P1-14 (usability audit 12-21): Hermes named its machine by a hash, said nothing of away, sent the four letters only by
// Enter and showed a 280 px camera; Tokens made a token with a lone tick.
const profile = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
const hermes = readFileSync(new URL('../web/src/HermesConnect.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('Hermes', () => {
  it('names a machine whose name is only a hash as a computer, and keeps any other name', () => {
    expect(seatName('e0a4ed90819d')).toBe('Computer e0a4');
    expect(seatName('kiwon-mbp')).toBe('kiwon-mbp');
  });
  it('says whether each machine is listening or away', () => {
    expect(profile).toMatch(/<span className="pf-val">\{s\.live \? 'Listening' : 'Away'\}<\/span>/);
  });
  it('sends the four letters by a Connect button too, and the camera takes less of the screen', () => {
    expect(hermes).toMatch(/<button className="tap hc-go" type="submit" disabled=\{letters\.trim\(\)\.length < 4\}>Connect<\/button>/);
    expect(css).toMatch(/\.sc-view \{[^}]*width: min\(100%, 220px\)/);
  });
});

describe('Tokens', () => {
  it('makes a token by a button that says so', () => {
    expect(profile).toMatch(/<button className="tap pf-make" type="submit">Create token<\/button>/);
    expect(profile).not.toMatch(/aria-label="Make token"/);
  });
});
