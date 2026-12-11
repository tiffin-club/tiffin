import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { forkAsked } from '../web/src/fork.js';

/*
 * Lounge Fork step 2 (spec 12-11): right after a page is made the person's own, the curtain opens on one question and two
 * taps. Keep closes it; Twist makes one page into the fork's tiffin, on the original as the server reads it.
 */
describe('after making it yours, one question', () => {
  it('asks it in the person’s language, with keep and twist as the only two taps', () => {
    const ko = forkAsked({ id: 'f-abcdefghijkl.1', title: 'Silk Mohair 20g', tiffin: 'KNIT-A' }, 'ko-KR');
    expect(ko.lines).toEqual(['원본 그대로 유지할까요, 아니면 내 맥락(관심사·위치·일정·수준)에 맞게 변주해 드릴까요?']);
    expect(ko.choices.map((c) => [c.label, c.go])).toEqual([['그대로 유지', 'fork-keep'], ['내 맥락으로 트위스트', 'fork-twist']]);
    expect(ko.twist).toEqual({ brief: expect.stringContaining('Silk Mohair 20g'), into: 'KNIT-A', from: 'f-abcdefghijkl.1' });
    const en = forkAsked({ id: 'f-abcdefghijkl', title: 'knit.example', tiffin: 'KNIT-A' }, 'en-US');
    expect(en.choices.map((c) => c.go)).toEqual(['fork-keep', 'fork-twist']);
    expect(en.lines[0]).toMatch(/as it is/);
  });

  it('opens the curtain on it once the copy is in Mine; keep only closes, twist makes the one page', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/openPage\(r\.page\);[\s\S]{0,200}const asked: Turn = forkAsked\([\s\S]{0,120}setTurns\(\(t\) => \(scopeMay\(t\) \? \[asked\] : \[\.\.\.t, asked\]\)\);\s*setCurtain\('open'\);/);
    expect(app).toMatch(/if \(c\.go === 'fork-keep'\) \{[^}]*setCurtain\('closed'\); return; \}/);
    expect(app).toMatch(/c\.go === 'fork-twist' && tw\)[\s\S]{0,300}makePage\(id, tw, \[\]\)/);
  });
});
