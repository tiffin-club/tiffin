import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { asksBack } from '../src/model/talk.js';

// Owner spec 2026-12-13: a rough ask is talked over with a sketch, and the page is begun only on their yes.
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const curtain = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');

describe('a reply that asks whether to go', () => {
  it('is told by a question in its last paragraph', () => {
    expect(asksBack('흐름이 좋겠어요.\n\n이 분야로 티핀을 하나 만들어 볼까요? 제가 매일 모아 볼게요.')).toBe(true);
    expect(asksBack('Shall I make it so?')).toBe(true);
    expect(asksBack('What do you like?\n\nRamen it is.')).toBe(false);
    expect(asksBack('Ramen it is.')).toBe(false);
  });
  it('holds its page as a card in the talk, under the sketch, for them to start', () => {
    expect(app).toMatch(/\.\.\.\(r\.card \? \{ card: r\.card \} : \{\}\)/);
    expect(curtain).toMatch(/t\.card && end && !telling \? <>\{t\.visual && <Visual/);
  });
});
