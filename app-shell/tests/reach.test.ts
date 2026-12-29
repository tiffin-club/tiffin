import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { likeBack, liking } from '../web/src/fork.js';
import { held, hold, LINE, startTo, wayTo, type Act } from '../web/src/opening/reach.js';

const read = (f: string): string => readFileSync(new URL('../web/src/' + f, import.meta.url), 'utf8');
const app = read('App.tsx'), page = read('opening/Reach.tsx'), css = read('opening/reach.css'), ringed = read('opening/ring.ts'), auth = readFileSync(new URL('../src/account/auth.ts', import.meta.url), 'utf8');
const ID = 'pg_471e0h6h5o6b0u2k4v', KEY = 'g1.' + 'aB3_-'.repeat(8) + 'xyz', ACTS = Object.keys(LINE) as Act[];
const tab = (): Storage => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as Storage; };

describe('where signing in at a work comes back to', () => {
  it('is that work, by the link it was opened by, for each thing pressed; what was said to it is kept with its work', () => {
    expect(wayTo('like', ID, KEY)).toBe(`/?p=${ID}&like=1&k=${KEY}`);
    expect(wayTo('save', ID, KEY)).toBe(`/?p=${ID}&mine=1&k=${KEY}`);
    for (const a of ['favorite', 'comments', 'details', 'follow', 'connect'] as const) expect([a, wayTo(a, ID, KEY), wayTo(a, ID, null)]).toEqual([a, `/?p=${ID}&k=${KEY}`, `/?p=${ID}`]);
    expect(wayTo('ask', ID, KEY)).toBeNull();
    expect(startTo(null)).toBe('/auth/google/start');
    expect(startTo(`/?p=${ID}`)).toBe(`/auth/google/start?then=%2F%3Fp%3D${ID}`);
  });
  it('is an address the server keeps on the way to Google', () => {
    const kept = new RegExp(/const PAGE_THEN = \/(.*)\/;/.exec(auth)![1]!);
    for (const a of ACTS) for (const id of [ID, 't-mejuri-com.1']) for (const k of [KEY, null]) { const to = wayTo(a, id, k); if (to !== null) expect([a, to, kept.test(to)]).toEqual([a, to, true]); }
  });
  it('asks for the like of the page alone', () => {
    expect(likeBack(ID)).toBe(`/?p=${ID}&like=1`);
    expect([liking(`?p=${ID}&like=1`), liking(`?p=${ID}&mine=1`), liking('?p=weather&like=1')]).toEqual([ID, null, null]);
  });
});

describe('what they came for', () => {
  it('is done once, on that work', () => {
    const s = tab(); hold(s, ID, 'details', 1000);
    expect(held(s, ID, 2000)).toBe('details'); expect(held(s, ID, 2000)).toBeNull();
  });
  it('is dropped on another work, an hour later, when they turn back, and when the next thing pressed says itself in the address', () => {
    const s = tab();
    hold(s, ID, 'comments', 0); expect(held(s, 'pg_another000000', 1)).toBeNull(); expect(held(s, ID, 1)).toBeNull();
    hold(s, ID, 'comments', 0); expect(held(s, ID, 61 * 60_000)).toBeNull();
    hold(s, ID, 'follow', 0); hold(s, ID, 'like', 1); expect(held(s, ID, 2)).toBeNull();
    expect(app).toMatch(/const unsign = \(\): void => \{ setSigning\(null\); holdPageAsk\(sessionStorage, null\); heldAsk\(sessionStorage\); heldReach\(sessionStorage, null\); \};/);
  });
  it('is to connect their AI, with what they were writing in the line again, where they pressed one signed out', () => {
    const s = tab(); hold(s, ID, 'connect', 0); expect(held(s, ID, 1)).toBe('connect');
    expect(app).toMatch(/if \(me && !me\.person\) \{ if \(askPage\) takeDraft\(askPage\.id\); if \(!reach\('connect', askPage \?\? undefined\)\) begin\('hello'\); return; \}/);
    expect(app).toContain("else if (act === 'connect') { draftBack(page.id); setBringing(true); }");
  });
  it('is nothing where the tab keeps nothing, or keeps something else', () => {
    const s = tab(); s.setItem('tiffin.reach', '{'); expect(held(s, ID)).toBeNull();
    s.setItem('tiffin.reach', JSON.stringify({ page: ID, act: 'delete', at: Date.now() })); expect(held(s, ID)).toBeNull();
    expect(() => hold({ setItem: () => { throw new Error('full'); }, removeItem: () => undefined }, ID, 'details')).not.toThrow();
  });
  it('is marked after their marks are read, so the answer does not take it off the screen', () => {
    expect(app).toMatch(/if \(!likedIn \|\| likedBack\.current \|\| !me\?\.person \|\| !marksIn\) return;[\s\S]{0,300}api\.mark\(likedIn, 'like', true, likedIn === sharedPage \? sharedKey : null\)/);
    expect(app).toMatch(/if \(reached\.current \|\| !me\?\.person \|\| !marksIn \|\| !focus \|\| !page \|\| page\.id !== sharedPage\) return;/);
  });
});

describe('signing in at a work', () => {
  it('is asked for only of someone known to be signed out, where there is a way in', () => {
    expect(app).toContain('if (!p || !me || me.person || !(me.google || me.test)) return false;');
  });
  it('is what each thing that needs an account leads to, with the sign-in of old where its code does not come', () => {
    for (const a of ["kind === 'like' ? 'like' : 'favorite'", "'save'", "'ask'", "'comments'", "'follow'", "'connect'"]) expect(app).toContain(`if (!reach(${a}, `);
    expect(app).toContain("() => begin('hello'));\n    return true;");
  });
  it('says one short line and one way in, by the work\'s own card: no sentence', () => {
    for (const a of ACTS) expect([a, LINE[a].split(' ').length <= 6, /[.!?…]/.test(LINE[a])]).toEqual([a, true, false]);
    expect(page).toContain('<h1 ref={title}>{LINE[act]}</h1>'); expect(page).not.toMatch(/<p\b|<video\b|<iframe\b/);
  });
  it('is left by Back, Escape, the system\'s back or a press on the card, to the work', () => {
    expect(page).toContain('className="reach-back" type="button" aria-label={`Back to ${said}`} onClick={close}');
    expect(page).toMatch(/e\.key === 'Escape'\) \{ e\.stopImmediatePropagation\(\); close\(\); \}/);
    expect(page).toContain('backCloses(() => close())'); expect(page).toContain('onRound: () => close()');
    expect(css).toMatch(/\.reach-back \{[^}]*width: 48px; height: 48px;/);
  });
  it('hides what is behind the card and shades it, and stands whole and still with less motion', () => {
    // As large as they are, wherever they stand, and none made again in sight: its next look comes behind the card.
    expect(ringed).toContain('round ? { ...placed(d), fog: .10 * (1 - Math.cos(d / N * 2 * PI)), k: 1,'); expect(ringed).toContain('if (far > 2.2 && !it.anew)');
    expect(ringed).toContain('...(card ? { card } : {})'); expect(read('opening/draw.ts')).toContain('(1.-.92*stops(W,uL,.10))');
    expect(page).toContain("matchMedia('(prefers-reduced-motion: reduce)').matches"); expect(css).toMatch(/\.reach-stand \{[^}]*transition: none; \}/);
  });
});
