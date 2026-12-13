import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TALK, material } from '../src/model/talk.js';
import { PERSONA } from '../src/model/persona.js';
import type { Person } from '../src/account/auth.js';
import { wordsOf } from '../src/page/bundle.js';
import { ISLAND, REEL } from '../web/src/island.js';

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
describe('the microphone, tapped', () => {
  const composer = web('Composer.tsx');
  const listen = web('listen.ts');

  it('starts on a tap and keeps hearing by itself: the bar of the voice shows, and the next tap ends it', () => {
    // A finger off at once is a tap, not a slip of the hold: the microphone stays, and the bar is drawn for it.
    expect(composer).toMatch(/performance\.now\(\) - pressedAt\.current < SLIP_MS/);
    expect(composer).toMatch(/tappedNow\.current = true;/);
    expect(composer).toMatch(/if \(h\.current\) \{ if \(tappedNow\.current\) stop\(\); return; \}/);
    expect(composer).toMatch(/className="hear-bars"/);
    expect(composer).toMatch(/data-tap=\{tapped \? '' : undefined\}/);
  });

  it('is still held: the finger down hears, the finger up keeps the words in the line', () => {
    expect(composer).toMatch(/onPointerDown=\{press\}/);
    expect(composer).toMatch(/onPointerUp=\{lift\}/);
    expect(composer).toMatch(/setDraft\(join\(now\.base, heardNow\(\)\)\)/);
  });

  it('never borrows the browser’s own speech recognition: the words are Scribe’s on the server (owner 12-13)', () => {
    expect(composer + listen).not.toMatch(/SpeechRecognition/);
  });

  it('says on the button when this server has no hearing at all, instead of quietly not being there', () => {
    // 404 is a server without hearing (HEAR_NOT_HERE); a question that did not get through draws nothing.
    expect(listen).toMatch(/r\.status === 404 \? 'off' : 'unknown'/);
    expect(composer).toMatch(/mic === 'off' \? 'No microphone on this server'/);
    expect(composer).toMatch(/disabled=\{!hearing && mic === 'off'\}/);
    expect(css).toMatch(/\.compose \.hear\[data-miss='off'\]::before/);
  });
});

describe('the taps the agent offers', () => {
  it('stand in one row, scrolled sideways, not three rows down the talk', () => {
    const choices = rule('.choices');
    expect(choices).toMatch(/flex-wrap: nowrap;/);
    expect(choices).toMatch(/overflow-x: auto;/);
    expect(css).toMatch(/\.choices \.btn \{[^}]*flex: 0 0 auto;[^}]*max-width: 78vw;/);
  });

  it('cut a long label with an ellipsis rather than squeezing the talk', () => {
    expect(css).toMatch(/\.choices \.btn > span \{[^}]*text-overflow: ellipsis;[^}]*white-space: nowrap;/);
    expect(web('Curtain.tsx')).toMatch(/<span>\{c\.label\}<\/span>/);
  });

  it('keep that one row with the keys up, pinned above the line', () => {
    expect(css).toMatch(/\.curtain\[data-meet\] \.choices \{ position: sticky; bottom: 0;/);
  });
});

describe('the talk with the keys up', () => {
  it('is carried to its newest line, not left at the top of a long reply', () => {
    const curtain = web('Curtain.tsx');
    expect(curtain).toMatch(/meeted\.current\s*\n?\s*\? Math\.max\(0, el\.scrollHeight - el\.clientHeight\)/);
    expect(curtain).toMatch(/meeted\.current = true;/);
  });

  it('fades a bubble cut at its top edge, so a scroll does not read as a line broken under the capsule', () => {
    expect(css).toMatch(/\.talk\[data-rolled\] \{[^}]*mask-image: linear-gradient\(to bottom, transparent, #000 18px\)/);
    expect(web('Curtain.tsx')).toMatch(/toggleAttribute\('data-rolled', el\.scrollTop > 2\)/);
  });
});

describe('the capsule at the curtain’s top', () => {
  it('keeps its disk one line, so a Korean name is not wrapped out of it', () => {
    expect(rule('.scope b')).toMatch(/white-space: nowrap;/);
    expect(rule('.scope b')).toMatch(/overflow: hidden;/);
    expect(rule('.scope')).toMatch(/white-space: nowrap;/);
  });

  it('hugs the phone’s island and swells wider than it when it opens', () => {
    expect(REEL).toBeGreaterThan(ISLAND);
    expect(REEL).toBeLessThan(260);
    expect(rule('.island')).toMatch(/top: calc\(var\(--safe-top\) \+ 2px\);/);
    expect(rule('.island')).toMatch(/transition: width 280ms/);
    expect(web('Island.tsx')).toMatch(/style=\{\{ width: open \? REEL : ISLAND \}\}/);
  });

  it('turns the talk at once when a tiffin is picked from its reel', () => {
    // Not the rail's 1.2 s wait: a pick in the reel is one tiffin, and the agent is asked about that one now.
    expect(app).toMatch(/onPick=\{\(c\) => \{ setChannel\(c\); setAt\(0\); scopedOn\.current = c; scopeTo\(c\); \}\}/);
  });
});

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
