import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { startOver } from '../web/src/talked.js';

type T = { step: string; making?: { id: number; made?: unknown; failed?: string } };
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('a page being made stays in the talk when it starts over (outside review 12-11)', () => {
  it('keeps the card of a run still making, drops the rest, and the new step comes last', () => {
    const turns: T[] = [{ step: 'home' }, { step: 'talk', making: { id: 1 } }, { step: 'talk', making: { id: 2, made: {} } }, { step: 'talk', making: { id: 3, failed: 'x' } }, { step: 'talk' }];
    expect(startOver<T>(turns, { step: 'home' })).toEqual([{ step: 'talk', making: { id: 1 } }, { step: 'home' }]);
    expect(startOver<T>([{ step: 'talk' }], { step: 'about' })).toEqual([{ step: 'about' }]);
  });
  it('the app starts the talk over this way, by a new step and by a fold', () => {
    expect(app).toMatch(/const begin = \(step: string, open = true\): void => \{ setTurns\(\(t\) => startOver\(t, \{ step \}\)\)/);
    expect(app).toMatch(/setTurns\(\(t\) => startOver\(t, \{ step: me\?\.person \? 'home' : 'hello' \}\)\)/);
  });
  it('a page that fails while the talk is folded says so, as a made one does', () => {
    expect(app).toMatch(/else \{ const why = STUMBLE\[v\.code\] \?\? STUMBLE\.PAGE_FAILED!; card\?\.\(\{ failed: why \}\); if \(curtainNow\.current !== 'open' \|\| !card\) notify/);
  });
});
