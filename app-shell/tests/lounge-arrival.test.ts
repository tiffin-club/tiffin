import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arrivalOf, orderLounge, RESUME, type Feat } from '../web/src/rank.js';
import type { Sig, Sigs } from '../web/src/signals.js';

/*
 * Owner 2026-12-20, Phase 3 item 12 (the concierge note's prepared arrival): the first Lounge work is chosen for the time of
 * day and for where the person left off, and the leaving counts only within 45 minutes.
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const NOW = 1797750000000, MIN = 60_000;
const left = (page: string, ago: number, done = false): Sig => ({ page, read_at: NOW - ago - MIN, used: null, w: 1, w_at: NOW - ago, h: 21, left_at: NOW - ago, done });
const pages = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('the prepared arrival', () => {
  it('opens on the work left unfinished less than 45 minutes ago, even one already read', () => {
    expect(arrivalOf(pages, { b: left('b', 20 * MIN) }, { b: NOW - 21 * MIN }, NOW)).toEqual({ page: { id: 'b' }, why: 'resume' });
  });
  it('lets the leaving go after 45 minutes, and never resumes what was finished or skipped', () => {
    expect(RESUME).toBe(45 * MIN);
    expect(arrivalOf(pages, { b: left('b', 46 * MIN) }, {}, NOW)).toEqual({ page: { id: 'a' }, why: 'fit' });
    expect(arrivalOf(pages, { b: left('b', 5 * MIN, true) }, {}, NOW)!.page.id).toBe('a');
    expect(read('../web/src/App.tsx')).toMatch(/\{ done: ms >= FINISH \|\| ms < QUICK \}/);
  });
  it('otherwise opens on the best unread fit at this hour', () => {
    expect(arrivalOf(pages, {}, { a: NOW }, NOW)!.page.id).toBe('b');
    const dark = (d: boolean): Feat => ({ kind: 'canvas', hue: 8, dark: d, motion: 2 });
    const two = [{ id: 'light', feat: dark(false) }, { id: 'dark', feat: dark(true) }];
    // At night, before the person has said anything for the night, a dark ground comes first; by day the newest does.
    expect(orderLounge(two, {}, {}, 23, NOW)[0]!.id).toBe('dark');
    expect(orderLounge(two, {}, {}, 13, NOW)[0]!.id).toBe('light');
    const s: Sigs = { light: { ...left('light', 0), h: 23, left_at: null } };
    expect(orderLounge([...two, { id: 'light2', feat: dark(false) }], s, { light: NOW }, 23, NOW)[0]!.id).toBe('light2');
  });
  // Owner 12-23: what was uploaded today comes first.
  it('prefers today\'s latest unread upload to the best fit, and still resumes first', () => {
    const days = [{ id: 'a' }, { id: 'b', made: NOW - 2 * MIN }, { id: 'c', made: NOW - MIN }];
    expect(arrivalOf(days, {}, {}, NOW)!.page.id).toBe('c');
    expect(arrivalOf(days, {}, { c: NOW }, NOW)!.page.id).toBe('b');
    expect(arrivalOf(days, { a: left('a', 5 * MIN) }, {}, NOW)!.page.id).toBe('a');
  });
  it('is chosen once a load, from the signals as they stood then', () => {
    expect(read('../web/src/App.tsx')).toMatch(/const featured = useMemo\(\(\) => lounge\.find\(\(p\) => p\.id === held\.current\) \?\? arrivalOf\(lounge, sigsThen\.current, readThen\.current, Date\.now\(\)\)\?\.page \?\? featuredOf\(lounge, readThen\.current\), \[lounge\]\)/);
  });
});
