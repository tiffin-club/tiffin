import { describe, expect, it } from 'vitest';
import { inTurn } from '../web/src/turn.js';

/*
 * QA 12-12 (staging, external sign-in) and QA #628 §2.5: Turn over did not turn on the second tap, because two flips met at the edge and cancelled.
 */

describe('Turn over turns every time', () => {
  const run = () => {
    const log: string[] = [];
    let open = 0, most = 0;
    const turn = async () => { open++; most = Math.max(most, open); log.push('flip'); await new Promise((r) => setTimeout(r, 5)); open--; };
    return { log, turn, most: () => most };
  };
  it('ten taps in a row are ten turns, one after the other and never two in the air', async () => {
    const t = run(), q = inTurn(t.turn);
    for (let i = 0; i < 10; i++) q.ask();
    await new Promise((r) => setTimeout(r, 120));
    expect(t.log).toHaveLength(10);
    expect(t.most()).toBe(1);
  });
  it('a page change drops the turns that wait, and a turn asked after goes at once', async () => {
    const t = run(), q = inTurn(t.turn);
    q.ask(); q.ask(); q.ask(); q.drop();
    await new Promise((r) => setTimeout(r, 60));
    expect(t.log).toHaveLength(1);
    q.ask();
    await new Promise((r) => setTimeout(r, 30));
    expect(t.log).toHaveLength(2);
  });
  it('a turn that throws does not stop the next', async () => {
    let n = 0;
    const q = inTurn(async () => { n++; if (n === 1) throw new Error('gone'); });
    q.ask();
    await new Promise((r) => setTimeout(r, 10));
    q.ask();
    await new Promise((r) => setTimeout(r, 10));
    expect(n).toBe(2);
  });
});
