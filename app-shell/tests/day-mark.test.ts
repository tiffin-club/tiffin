import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dayOf } from '../src/page/bundle.js';
import { dayMark } from '../web/src/day.js';

/*
 * Owner 12-18 (VC Lounge A3): a page its keeper keeps up every day shows it by shape, not a sentence: the day it last
 * changed, as a calendar leaf at its foot, lit when it is today.
 */
describe('the day a kept page last changed', () => {
  it('is carried only for a tiffin its keeper keeps, from the page\'s own change', () => {
    expect(dayOf({ updated_at: 5, upkeep: JSON.stringify({ keeper: 'tiffin', grows: 'one' }) })).toEqual({ day: 5 });
    expect(dayOf({ updated_at: 5, upkeep: null })).toEqual({});
    expect(dayOf({ updated_at: 5, upkeep: '{}' })).toEqual({});
    expect(dayOf({ updated_at: 5, upkeep: 'not json' })).toEqual({});
  });

  it('is drawn as the day\'s number, lit today, and not at all after a week', () => {
    const now = new Date(2026, 11, 18, 15).getTime();
    expect(dayMark(new Date(2026, 11, 18, 5).getTime(), now)).toEqual({ n: 18, today: true, label: 'Kept Dec 18' });
    expect(dayMark(new Date(2026, 11, 16, 5).getTime(), now)).toEqual({ n: 16, today: false, label: 'Kept Dec 16' });
    expect(dayMark(new Date(2026, 11, 10, 5).getTime(), now)).toBeNull();
    expect(dayMark(undefined, now)).toBeNull();
  });

  it('stands before the tiffin\'s name at the foot, with no words of its own but its label', () => {
    const rail = readFileSync(new URL('../web/src/Rail.tsx', import.meta.url), 'utf8');
    expect(rail).toMatch(/<span className="from">.*\{mark && <i className="day" data-today=\{mark\.today \? '' : undefined\} role="img" aria-label=\{mark\.label\}>\{mark\.n\}<\/i>\}<span className="name">\{p\.tiffin\}<\/span>/);
    expect(readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8')).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.info \.from \.day\[data-today\] \{ animation: none; \} \}/);
  });

  it('stays at the foot when the app\'s marks step back: the names go, the day stays (owner 12-18, VC Lounge A3)', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    const calm = css.match(/^\.app\[data-calm\] :is\(([^)]*)\) \{ opacity: 0; pointer-events: none; \}$/m)?.[1] ?? '';
    expect(calm.split(',').map((s) => s.trim())).not.toContain('.info .line');
    expect(css).toMatch(/^\.app\[data-calm\] :is\(\.info \.title, \.info \.from > :not\(\.day, \.by\)\) \{ opacity: 0; \}$/m);
    expect(css).toMatch(/^\.app\[data-calm\] \.info \.from \{ text-overflow: clip; \}$/m); // no lone … where the name was
  });
});

describe('the foot\'s line of names', () => {
  it('is not the page\'s progress line: that rule holds only the stage\'s own line, so the foot\'s names and day are drawn', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).not.toMatch(/^\.line \{/m);
    expect(css).toMatch(/^\.pages > \.line \{ position: absolute;/m);
  });
});
