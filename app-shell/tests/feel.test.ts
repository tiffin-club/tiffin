import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BEAT_MS, FEELS, patternOf } from '../web/src/feeling.js';
import { RAIL_OUT_MS, crestsLeave } from '../web/src/wave.js';

/*
 * The card's quick tap (owner 2026-12-20, from his iPhone): not the dark list but the see-through rail beside the page, as in
 * Focus, and a touch of "징 — 징 — 징": longer, spaced, heavy, not a short crisp "찡찡찡".
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('what the hand feels', () => {
  it('the rail lands three beats as the ripple\'s three crests leave the finger; the tear one heavy beat, never a rattle', () => {
    expect(FEELS.rail.at).toEqual(crestsLeave());
    expect(FEELS.rail.at).toEqual([0, BEAT_MS, BEAT_MS * 2]);
    expect(FEELS.breach.at).toEqual([0]);
    expect(BEAT_MS).toBeGreaterThanOrEqual(200);
    for (const f of [FEELS.rail, FEELS.breach]) expect(f.ms).toBeGreaterThanOrEqual(60);
    expect(FEELS.breach.ms).toBeGreaterThan(FEELS.rail.ms);
  });
  it('where a phone holds a pulse, each lasts as asked and the gaps keep the beat', () => {
    expect(patternOf(FEELS.rail)).toEqual([70, 150, 70, 150, 70]);
    expect(patternOf(FEELS.breach)).toEqual([140]);
    expect(patternOf(FEELS.tick)).toEqual([4]);
  });
  it('on iPhone a beat is the system switch tick, one per beat, and less motion asked for means none', () => {
    const f = read('feel.ts');
    expect(f).toMatch(/setAttribute\('switch', ''\)/);
    expect(f).toMatch(/f\.at\.map\(\(t\) => \(t === 0 \? \(tick\(\), 0\) : window\.setTimeout\(tick, t\)\)\)/);
    expect(f).toMatch(/prefers-reduced-motion: reduce/);
  });
});

describe('a quick tap on a card brings up its rail', () => {
  const app = read('App.tsx');
  it('the tap sets the rail up with its beats, and the same tap again puts it away', () => {
    expect(app).toMatch(/if \(railUp && pick\?\.id === id\) \{ setRailUp\(false\); return; \}\n    by\.current = picture \?\? null; setPick\(\{ id, shelf \}\); setTap\(at \?\? null\); setRailUp\(true\); feel\(.rail.\);/);
    expect(app.match(/onMenu=\{tapped\}/g)).toHaveLength(1);
  });
  it('it is the Focus rail itself, with Open where Turn over stands, and no dark list of rows', () => {
    expect(app).toMatch(/\{!focus && railOn && pick && page && !closed && <Rail key=\{pick\.id\} leaving=\{!railUp\} page=\{page\}/);
    expect(read('Rail.tsx')).toMatch(/\{onOpen && <button className="tap" type="button" data-bare aria-label="Open" title="Open" onClick=\{onOpen\}><Focus \/><\/button>\}/);
    expect(app).not.toMatch(/head=\{pick && !focus/);
  });
  it('goes as it came, over 220 ms and not in one frame: still on its page, answering nothing (owner 12-23: "빠르게 사라지고")', () => {
    const css = read('styles.css');
    expect(RAIL_OUT_MS).toBe(220);
    expect(app).toMatch(/const railOn = railUp \|\| !railGone;\n\s*useEffect\(\(\) => \{ if \(!more && !railOn && !said\) setPick\(null\); \}/);
    expect(read('Rail.tsx')).toMatch(/inert=\{leaving\}/);
    expect(css).toMatch(/\.app:not\(\[data-focus\]\) \.rail \{ animation: none; transition: opacity 220ms /);
    expect(css).toMatch(/@starting-style \{ \.app:not\(\[data-focus\]\) \.rail \{ opacity: 0; /);
    // An entrance that holds its last frame keeps a later fade from ever starting.
    expect(css).not.toMatch(/animation: rail-(in|rise)[^;]* (both|forwards)/);
  });
  it('a touch elsewhere, a swipe along the shelves, Escape, Focus or the pill put it away', () => {
    expect(app).toMatch(/addEventListener\('pointerdown', away, true\); addEventListener\('scroll', scrolled, true\)/);
    expect(app).toMatch(/useEffect\(\(\) => \{ if \(focused \|\| more \|\| said\) setRailUp\(false\); \}/);
    expect(app).toMatch(/useEffect\(\(\) => \{ setRailUp\(false\); \}, \[tab\]\);/);
  });
  it('the shield tears with its own heavy beat, as the hole opens', () => {
    expect(read('Strip.tsx')).toMatch(/feel\('breach'\); q\.skin\.tear\(/);
  });
});
