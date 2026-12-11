import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TURN_MS, turnFrames, turnOver } from '../web/src/turn.js';

/*
 * Owner 12-11: front to back is one spatial turn in every page, not a cut. The app turns the page itself (its frame) a
 * quarter away, the page changes face while it stands edge-on, and the frame comes round the last quarter.
 */
describe('a page turns over in depth', () => {
  it('goes a quarter away from where it stands, then comes round from the other side', () => {
    const [away, back] = turnFrames('translateX(0%)');
    expect(away).toEqual([{ transform: 'translateX(0%) perspective(1400px) rotateY(0deg)' }, { transform: 'translateX(0%) perspective(1400px) rotateY(90deg)' }]);
    expect(back).toEqual([{ transform: 'translateX(0%) perspective(1400px) rotateY(-90deg)' }, { transform: 'translateX(0%) perspective(1400px) rotateY(0deg)' }]);
  });
  it('is brief: each half under a quarter second', () => {
    expect(TURN_MS * 2).toBeLessThanOrEqual(480);
  });
  it('every way a page is turned goes through it: the rail, a tap on the page', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(pages.match(/tell\(\{ tiffin: 'flip' \}\)/g)).toHaveLength(1);
    expect(pages).toMatch(/turnFrame\(frames\.current\[current\.id\], \(\) => tell\(\{ tiffin: 'flip' \}\)\)/);
    expect(pages.match(/turnOver\(\)/g)?.length).toBeGreaterThanOrEqual(2);
  });
});

describe('the page changes face edge-on', () => {
  const motion = (reduce: boolean) => { (globalThis as { matchMedia?: unknown }).matchMedia = () => ({ matches: reduce }); };
  it('tells the page only once the frame has gone a quarter away, then brings it round', async () => {
    motion(false);
    const said: string[] = [];
    let done!: () => void;
    const el = { style: { transform: '' }, animate: (k: { transform: string }[]) => { said.push(k[1]!.transform); return { finished: new Promise<void>((r) => { done = r; }) }; } };
    turnOver(el, () => said.push('flip'));
    expect(said).toEqual(['perspective(1400px) rotateY(90deg)']);
    done(); await Promise.resolve(); await Promise.resolve();
    expect(said).toEqual(['perspective(1400px) rotateY(90deg)', 'flip', 'perspective(1400px) rotateY(0deg)']);
  });
  it('with reduced motion, or nothing to animate, it only changes face', () => {
    motion(true);
    const said: string[] = [];
    turnOver({ style: { transform: '' }, animate: () => { said.push('moved'); return { finished: Promise.resolve() }; } }, () => said.push('flip'));
    turnOver(null, () => said.push('flip'));
    expect(said).toEqual(['flip', 'flip']);
  });
});
