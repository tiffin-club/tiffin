import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { goesWith, sentSays } from '../web/src/lounge-send.js';

/*
 * Owner 2026-12-26: one press sends a work to the Lounge as its maker sees it, and nothing is asked or told over it. The mark on the rail
 * says where it stands; a message says only that it could not go (web/src/lounge-send.ts, tests/lounge-send.e2e.mjs in a real browser).
 */
const web = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const change = { change: 'c1', before: 1, ready: true };

describe('a work sent to the Lounge', () => {
  it('goes with the change that is on the stage, and as it was where they turned back to that', () => {
    expect(goesWith(change, null)).toBe(change);
    expect(goesWith(change, 'an older one')).toBe(change);
    expect(goesWith(change, 'c1')).toBeNull();
    expect(goesWith(null, null)).toBeNull();
  });
  it('is told of only where it did not go, with the reason', () => {
    for (const lounge of ['in', 'waits', 'out'] as const) expect(sentSays({ lounge }, 'Tides')).toBeNull();
    expect(sentSays({ lounge: 'no', says: ['The first screen stays empty on a phone'] }, 'Tides')).toEqual({ title: 'It did not go up', line: 'The first screen stays empty on a phone' });
    expect(sentSays({ lounge: 'no' }, 'Tides')).toEqual({ title: 'It did not go up', line: 'Tides' });
  });
  it('on its way by itself, it is told over no work that plays, nor over the one a link is about to open', () => {
    expect(web('App.tsx')).toMatch(/const watching = Boolean\(focus \|\| wanted\.current\);\n  useEffect\(\(\) => \{\n    if \(watching\) return;/);
  });
  it('and no notice asks a question', () => {
    expect(web('App.tsx')).not.toMatch(/As it was, until you press Keep|Keep in Mine\?|Going to the Lounge', line/);
    expect(web('Notice.tsx')).not.toMatch(/\bask\b|onSend|notice-turn/);
  });
});
