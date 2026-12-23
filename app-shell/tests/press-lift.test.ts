import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARMED, depthOf, HOLD_MS, SLOP, pressOf } from '../web/src/shield.js';

/*
 * Owner 12-23: "아직도 스크롤 업다운 할때 포커스 모드 진입되서 소비가 어렵다". At 700 ms Focus opened under a finger still down, so
 * a finger that rested before it swiped went in. Now 700 ms only arms the press: it goes in as the finger lifts, and a
 * finger that moves first, armed or not, only scrolls.
 */
const strip = readFileSync(new URL('../web/src/Strip.tsx', import.meta.url), 'utf8');
const held = strip.slice(strip.indexOf('const tick = (now: number)'), strip.indexOf('const move = '));
const lift = strip.slice(strip.indexOf('const up = (e: Press'), strip.indexOf('const card = '));

describe('a slow press goes in as the finger lifts', () => {
  it('opens nothing while the finger is down: at the hold the card is only armed', () => {
    expect(held).not.toMatch(/onOpen\(|tear\(\)/);
    expect(held).toMatch(/el\.setAttribute\('data-armed', ''\); depthOn\(el, ARMED\); feel\('give'\);/);
    expect(ARMED).toBeGreaterThan(depthOf(HOLD_MS));
  });
  it('tears and opens at the lift', () => {
    expect(lift).toMatch(/const did = pressOf\(e\.timeStamp - q\.t0, q\.moved, true\);\n\s*end\(did === 'focus'\);\n\s*if \(did === 'focus'\) \{[\s\S]*?q\.skin\.tear\(\);[\s\S]*?onOpen\(q\.id, q\.shelf, !still\.current\);/);
  });
  it('a finger that moved, however long it had rested, goes nowhere', () => {
    expect(pressOf(HOLD_MS * 3, SLOP + 1, true)).toBe('none');
    expect(strip).toMatch(/q\.moved = Math\.max\(q\.moved, Math\.hypot\(e\.clientX - q\.x, e\.clientY - q\.y\)\);\n\s*if \(pressOf\(0, q\.moved, false\) === 'none'\) end\(\);/);
  });
});
