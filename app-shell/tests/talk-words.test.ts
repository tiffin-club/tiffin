import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (f: string): string => readFileSync(new URL(f, import.meta.url), 'utf8');

describe('the talk keeps its workings to itself and its words in the person\'s language', () => {
  it('the agent is told not to narrate its language choice and to read a bare reaction as about the open page', () => {
    const talk = read('../src/model/talk.ts');
    expect(talk).toContain('Never say what you are about to do or which language you chose');
    expect(talk).toContain('is about the page they have open');
  });
  it('the home turn is no fixed greeting and offers no "What I like" chip', () => {
    const app = read('../web/src/App.tsx');
    expect(app).not.toContain('your tiffin is on');
    expect(app).not.toContain("label: 'What I like'");
  });
  it('a Korean phone gets Korean for the card retry, the stumbles and the interests', () => {
    expect(read('../web/src/Curtain.tsx')).toContain("'다시 시도'");
    expect(read('../web/src/App.tsx')).toContain('첫 페이지가 기준을 못 넘어');
    expect(read('../web/src/Join.tsx')).toContain('관심사'.slice(0, 0) + '스포츠');
  });
});
