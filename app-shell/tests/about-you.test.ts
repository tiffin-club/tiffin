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

// Owner 12-22 (staging, 1905 by 915): "항상 저 창은 열려있나요? 왜 죠?" The last step of joining turned the open panel to the agents'
// dial, and nothing folded it: it stood over a fifth of the screen until the person found its grip.
describe('joining, once done', () => {
  it('folds the curtain, from the agreement and from the tone', () => {
    expect(app).toMatch(/const joined = \(\): void => \{ begin\('home', false\); setCurtain\('closed'\); \};/);
    expect(app).toMatch(/if \(currentLook\(\) === 'dark'\) advance\('Agreed', 'tone'\); else joined\(\);/);
    expect(app).toMatch(/if \(c\.go === 'home'\) \{ joined\(\); return; \}/);
    expect(app).not.toMatch(/advance\([^)]*'home'/);
  });
  it('never opens it by itself for someone signed in', () => {
    const boot = app.slice(app.indexOf('if (arrival.young'), app.indexOf('if (arrival.young') + 1400);
    expect(boot).toMatch(/if \(m\.person\) begin\('home', false\);/);
    expect(boot).not.toMatch(/begin\('home'\)/);
  });
});
