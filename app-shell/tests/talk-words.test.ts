import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (f: string): string => readFileSync(new URL(f, import.meta.url), 'utf8');

describe('the talk keeps its workings to itself and speaks English unless the person does not', () => {
  it('the agent defaults to English, follows the person\'s language, and never announces a switch', () => {
    const talk = read('../src/model/talk.ts');
    expect(talk).toContain('Speak English by default');
    expect(talk).toContain('never say that you are switching');
    expect(talk).toContain('is about the page they have open');
  });
  it('the home turn is no fixed greeting and offers no "What I like" chip', () => {
    const app = read('../web/src/App.tsx');
    expect(app).not.toContain('your tiffin is on');
    expect(app).not.toContain("label: 'What I like'");
    expect(app).toContain('OPENINGS[Math.floor(Math.random()');
  });
  it('the UI wording stays English, and the curtain\'s own words follow a Korean talk (#508)', async () => {
    const { cardWords, failedOf } = await import('../web/src/makeWords.js');
    expect(cardWords(false).again).toBe('Try again');
    expect(failedOf('PAGE_FAILED', false)).toMatch(/^The page/);
    expect(read('../web/src/Curtain.tsx')).toContain('{w.again}');
    expect(read('../web/src/Join.tsx')).not.toContain('스포츠');
    expect(read('../web/src/App.tsx')).toContain("CHECK_FAILED: 'The first page didn’t hold up");
  });
});
