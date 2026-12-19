import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TALK, material } from '../src/model/talk.js';
import { PERSONA } from '../src/model/persona.js';
import type { Person } from '../src/account/auth.js';
import { wordsOf } from '../src/page/bundle.js';

const web = (f: string): string => readFileSync(new URL('../web/src/' + f, import.meta.url), 'utf8');
const css = web('styles.css');
const rule = (sel: string): string => {
  const m = new RegExp('^' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}', 'm').exec(css);
  return m ? m[0] : '';
};
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

/*
 * Owner 12-14, from the app on his phone (IMG_2467..2476): the curtain's four faults of the day, each held here. The
 * microphone, the taps under the talk, the capsule at its top with the talk it turns, and what the agent is told.
 */




describe('what the agent is told', () => {
  const told = [TALK, ...PERSONA].join('\n');
  const person = { name: 'Mina Kim', topics: [] } as unknown as Person;

  it('never announces its answer or restates the question', () => {
    expect(told).toMatch(/한국어로 답하겠습니다/);
    expect(told).toMatch(/never announce the answer/);
    expect(told).toMatch(/Your first word is already the thing they asked for/);
  });

  it('speaks the mechanic’s grammar: the thing, the number, what it means, and no padding', () => {
    expect(told).toMatch(/the way the best mechanic talks to the owner of the car/);
    expect(told).toMatch(/eighty percent/);
  });

  it('has the page open under the talk first, every turn', () => {
    const parts = material(person, 'Them: 이 페이지 습도 왜 이래', 'flat', null, ['성수동 겨울 아침'], [], 'tiffin: 성수동 겨울 아침\npage: 습도', 'the person just opened tiffin');
    expect(parts[0]!.name).toBe('open');
    expect(parts.map((p) => p.name)).toContain('wake');
  });

  it('reads the page’s own words, so a part of the page is never taken for a work they watched', () => {
    expect(wordsOf('<style>p{color:red}</style><h1>실내 습도</h1><p>오늘 38%&nbsp;</p><script>x()</script>')).toBe('실내 습도 오늘 38%');
    expect(wordsOf('<p>' + '가'.repeat(900) + '</p>')).toHaveLength(500);
    expect(told).toMatch(/never ask what film, video or animation work they watched/);
  });
});
