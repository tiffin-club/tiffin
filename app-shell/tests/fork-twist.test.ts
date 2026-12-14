import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { forkAsked, forkAskNow } from '../web/src/fork.js';

/*
 * Lounge Fork step 2 (spec 12-11): right after a page is made the person's own, the curtain opens on one question and two
 * taps. Keep closes it; Twist makes one page into the fork's tiffin, on the original as the server reads it.
 */
describe('after making it yours, one question', () => {
  it('asks it in the person’s language, with keep and twist as the only two taps', () => {
    const ko = forkAsked({ id: 'f-abcdefghijkl.1', title: 'Silk Mohair 20g', tiffin: 'KNIT-A' }, 'ko-KR');
    // Owner spec 12-13: it opens on where the copy went (Mine), then the two ways on from there.
    expect(ko.lines).toEqual(['내 Mine에 담겼어요. 이제 내 데이터와 취향으로 바꿀 수 있어요.']);
    expect(ko.choices.map((c) => [c.label, c.go])).toEqual([['그대로 보기', 'fork-keep'], ['내 버전으로 변형', 'fork-twist']]);
    expect(ko.twist).toEqual({ brief: expect.stringContaining('Silk Mohair 20g'), into: 'KNIT-A', from: 'f-abcdefghijkl.1' });
    const en = forkAsked({ id: 'f-abcdefghijkl', title: 'knit.example', tiffin: 'KNIT-A' }, 'en-US');
    expect(en.choices.map((c) => c.go)).toEqual(['fork-keep', 'fork-twist']);
    expect(en.lines[0]).toMatch(/^In your Mine\./);
    expect(en.choices.map((c) => c.label)).toEqual(['See it as it is', 'Make my version']);
  });

  /*
   * Staging 12-13: asked at the tap, the question stood over the tiffin Mine happened to show (Weather), and the turn to the
   * fork's own tiffin started the talk over: the question was gone and the tiffin's proposal greeted in its place.
   */
  it('is asked only once the fork’s own tiffin is the one on screen in Mine', () => {
    const waiting = { tiffin: 'KNIT-A' };
    expect(forkAskNow(waiting, 'mine', 'KNIT-A', true)).toBe(true);
    expect(forkAskNow(waiting, 'mine', 'Weather', true)).toBe(false);
    expect(forkAskNow(waiting, 'mine', null, true)).toBe(false);
    expect(forkAskNow(waiting, 'lounge', 'KNIT-A', true)).toBe(false);
    expect(forkAskNow(null, 'mine', 'KNIT-A', true)).toBe(false);
    // Staging 12-13 (#473): put before the thread's kept talk came back, the talk restored over it and the question was lost.
    expect(forkAskNow(waiting, 'mine', 'KNIT-A', false)).toBe(false);
  });

  it('opens the curtain on it there; keep only closes, twist makes the one page', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/openPage\(r\.page\);[\s\S]{0,200}setForked\(\{ tiffin: was\.tiffin, turn: forkAsked\(/);
    // Put after the talk's own effects for the tiffin moved into, so their start-over runs first and the question stays.
    const put = app.match(/if \(!forked \|\| !forkAskNow\(forked, tab, shown, heardIn === room\)\) return;[\s\S]{0,200}setTurns\(\(t\) => \(scopeMay\(t\) \? \[asked\] : \[\.\.\.t, asked\]\)\);\s*setCurtain\('open'\);/);
    expect(put).not.toBeNull();
    expect(app.indexOf(put![0])).toBeGreaterThan(app.indexOf('roomWas.current = room;'));
    // The thread's first read of its kept talk says so, after it has put that talk back. A thread is a page of the tiffin
    // (threadOf, #480), so it is the thread on screen that must have been heard, never the tiffin's name (staging 12-13, #479).
    expect(app).toMatch(/if \(opened\) \{ if \(r\.lines\.length\) setTurns\(\(t\) => restored\([^\n]*setHeardIn\(room\); return; \}/);
    expect(app).toMatch(/if \(c\.go === 'fork-keep'\) \{[^}]*setCurtain\('closed'\); return; \}/);
    expect(app).toMatch(/c\.go === 'fork-twist' && tw\)[\s\S]{0,300}makePage\(id, tw, \[\]\)/);
  });
});
