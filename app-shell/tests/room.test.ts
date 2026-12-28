import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { within } from '../web/src/opening/within.js';

/* What follows the sign-in stands where it stood (web/src/opening/Room.tsx): the ask to be let in, joining, and a first agent. */
const read = (f: string): string => readFileSync(new URL('../web/src/' + f, import.meta.url), 'utf8');
const app = read('App.tsx'), room = read('opening/Room.tsx'), asking = read('opening/Asking.tsx'), one = read('OneAgent.tsx'), ring = read('opening/ring.ts');

describe('the ring after the sign-in', () => {
  it('is made where it is open to them, and lines where something is waited for', () => {
    expect(asking).toContain("made={state === null || state === 'approved'}");
    expect(one).toContain('made={came}');
    expect(app).toMatch(/<Room key="join"[^\n]*? made end=/);
  });
  it('is made before the app opens on their first agent, and at once with less motion', () => {
    expect(one).toMatch(/setCame\(true\); goes = window\.setTimeout\(\(\) => done\.current\?\.\(m\), making\(\)\)/);
    expect(room).toMatch(/prefers-reduced-motion: reduce\)'\)\.matches \? 0 : 1500/);
    expect(Number(/MADE_S = ([\d.]+)/.exec(ring)![1]) * 1000 <= 1500).toBe(true);
  });
  it('is brought after the words, which stand without it', () => {
    expect(room).toMatch(/import\('\.\/ring\.js'\)/);
    expect(room + asking + one).not.toMatch(/^import [^\n]*ring\.js/m);
  });
});

describe('lines alone', () => {
  it('hide what is behind them', () => {
    const box: [number, number][] = [[0, 0], [0, 1], [1, 1], [1, 0]];
    expect([within([.5, .5], box), within([1.5, .5], box), within([.5, -.1], box)]).toEqual([true, false, false]);
  });
});

describe('asking to join', () => {
  it('stands on the first screen after Google, and for whoever asks to sign in again', () => {
    expect(app).toMatch(/m\.asking && !m\.person && \(arrival\.ask/);
    expect(app).toMatch(/me\?\.asking && !me\.person && way\.href && <Asking /);
  });
  it('looks for the answer only while it is asked and in sight', () => {
    expect(asking).toMatch(/if \(state !== 'asked'\) return;/);
    expect(asking).toMatch(/document\.visibilityState === 'visible'/);
  });
});
