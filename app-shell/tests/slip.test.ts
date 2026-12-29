import { describe, expect, it } from 'vitest';
import { GOES } from '../web/src/agents.js';
import { SLIP, slipAt, slipFrames } from '../web/src/slip.js';

/* The line of 342 x 72 at 24,-110 on a phone, on its way into the third face: the measures of the drawing at each of its moments. */
const DX = 134, DY = -248, box = (ms: number): number[] => { const s = slipAt(ms, DX, DY), w = 342 * s.wide, h = 72 * s.tall; return [195 + s.x - w / 2, -74 + s.y - h / 2, w, h]; };
describe('the line going into the face that was pressed', () => {
  it('lies where it lay, leaves narrow and tall, and is in the face', () => {
    expect(box(0)).toEqual([24, -110, 342, 72]);
    // The picture of a moment is up to a frame older than its name.
    const near = (ms: number, want: number[], by: number): void => { const l = [0, 4, 8, 12, 16].map((d) => box(ms - d)); expect(Math.min(...l.map((b) => Math.max(...b.map((x, i) => Math.abs(x - want[i]!)))))).toBeLessThan(by); };
    near(80, [119.7, -235.6, 248.1, 75.5], 3);
    near(330, [287, -330.9, 84, 17.9], 3);
  });
  it('is not seen once it is in, and the AI opens at 820 ms', () => {
    expect([slipAt(80, DX, DY).on, slipAt(330, DX, DY).on, SLIP.ms + SLIP.hold]).toEqual([1, 0, 820]);
    expect(slipFrames(DX, DY)).toHaveLength(25);
  });
  it('opens the AI once the face lies in its field, and while the press still counts: Safari lets a page open a tab for one second after it', () => {
    expect(SLIP.hold).toBeGreaterThanOrEqual(SLIP.lands); expect(SLIP.ms + SLIP.hold).toBeLessThanOrEqual(850);
  });
  it('goes to six places, each its own page for a new talk, and the code is in none of the addresses', () => {
    expect(GOES.map((g) => [g.name, g.to])).toEqual([['ChatGPT', 'https://chatgpt.com/'], ['Claude', 'https://claude.ai/new'], ['Gemini', 'https://gemini.google.com/app'], ['Grok', 'https://grok.com/'], ['Codex', 'https://chatgpt.com/codex'], ['Claude Code', 'https://claude.ai/code']]);
  });
});
