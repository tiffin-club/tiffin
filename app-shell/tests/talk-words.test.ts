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
});
