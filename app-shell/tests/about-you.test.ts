import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stepOr } from '../web/src/who.js';

// P0-1 (usability audit 12-21): Profile > About you began 'about', a step the curtain no longer has: an empty panel, and after
// folding, the agents button opened the same empty panel until a reload.
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
const has = (s: string): boolean => ['hello', 'test', 'born', 'young', 'agree', 'tone', 'home'].includes(s);

describe('a curtain step it does not have', () => {
  it('opens at its start instead: home signed in, hello signed out', () => {
    expect(stepOr('about', has, true)).toBe('home');
    expect(stepOr('about', has, false)).toBe('hello');
    expect(stepOr('tone', has, true)).toBe('tone');
  });
  it('is never begun, and folding on one starts over', () => {
    expect(app).toMatch(/startOver\(t, \{ step: stepOr\(step, \(x\) => x in steps, Boolean\(me\?\.person\)\) \}\)/);
    expect(app).toMatch(/curtain === 'closed' && \(!steps\[now\] \|\| steps\[now\]\?\.foldAfter/);
  });
  it('has no About you row to reach it', () => {
    expect(profile).not.toMatch(/About you/);
    expect(app).not.toMatch(/begin\('about'\)/);
  });
});
