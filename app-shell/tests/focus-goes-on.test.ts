import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { offer, offersOf, onTake, take, takenFrame, takenNow, withdraw } from '../web/src/inplace.js';

/*
 * Owner 12-21: a slow press on a Lounge card opened Focus with the page loaded again from its start. Focus now takes the
 * card's own frame as it stands (an iframe moved in the DOM loads again, so it stays where it is): the page goes on.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const pages = read('Pages.tsx'), inPlace = read('InPlace.tsx'), app = read('App.tsx'), css = read('styles.css');

describe('a page in place, offered and taken', () => {
  it('is offered by its card, taken by Focus, and given back, one at a time, each heard', () => {
    const frame = { id: 'f' }, heard: (string | null)[] = [];
    const stop = onTake(() => heard.push(takenNow()));
    offer('pg_a', frame);
    expect(offersOf('pg_a')).toEqual([frame]);
    take('pg_a', frame); take('pg_a', frame);
    expect(takenNow()).toBe('pg_a');
    expect(takenFrame()).toBe(frame);
    take(null);
    expect(heard).toEqual(['pg_a', null]);
    withdraw('pg_a', frame);
    expect(offersOf('pg_a')).toEqual([]);
    stop(); take('pg_b', frame); take(null);
    expect(heard).toEqual(['pg_a', null]);
  });
  it('a page on two cards (the featured one and its shelf) is two offers, and only the frame taken is Focus\'s', () => {
    const a = { id: 'a' }, b = { id: 'b' };
    offer('pg_c', a); offer('pg_c', b);
    expect(offersOf('pg_c')).toEqual([a, b]);
    take('pg_c', b);
    expect(takenFrame()).toBe(b);
    expect(takenFrame()).not.toBe(a);
    withdraw('pg_c', a);
    expect(offersOf('pg_c')).toEqual([b]);
    take(null); withdraw('pg_c', b);
    // The card knows itself by its frame, never by the page's id, which both cards share.
    expect(inPlace).toMatch(/mine = held !== null && held === frame\.current/);
    expect(pages).toMatch(/sort\(\(a, b\) => seen\(b\) - seen\(a\)\)\[0\]/);
    // The card pressed is the one taken, never its twin under or over it.
    expect(pages).toMatch(/el\.parentElement === pressedNow\(\) \? 1e9 : 0/);
    expect(read('Reel.tsx')).toMatch(/onPointerDown=\{\(e\) => \{ pressedOn\(e\.currentTarget\.parentElement\);/);
  });
  it('is offered once it has played on screen, and made as Focus makes its own frames', () => {
    expect(inPlace).toMatch(/const f = run && \(shown \|\| \(drawn && run === 'live'\) \|\| mine\) \? frame\.current : null; if \(!f\) return; offer\(p\.id, f\); return \(\) => withdraw\(p\.id, f\);/);
    expect(inPlace).toMatch(/sandbox="allow-scripts allow-pointer-lock" allow="fullscreen"/);
  });
  it('taken, is neither paused nor refused by its card: Focus answers it', () => {
    expect(inPlace).toMatch(/if \(takenFrame\(\) !== frame\.current\) frame\.current\?\.contentWindow\?\.postMessage\(\{ tiffin: 'pause'/);
    expect(inPlace).toMatch(/m\.tiffin === 'ask' && takenFrame\(\) !== frame\.current/);
    expect(inPlace).toMatch(/aria-hidden=\{mine \? undefined : 'true'\} tabIndex=\{mine \? 0 : -1\}/);
  });
});

describe('Focus on a page it took', () => {
  it('loads no frame of its own for it, and counts the taken one as its own', () => {
    expect(pages).toMatch(/\{holds\(p\.id\) && swap\?\.id !== p\.id \? null : <iframe/);
    expect(pages).toMatch(/frames\.current\[id\] = el; take\(id, el\); drewIn\(id, el\);/);
    expect(pages).toMatch(/el\.isConnected && el\.closest\('\.face'\)\?\.hasAttribute\('data-on'\)/);
  });
  it('goes on from where it was: no seek to the start', () => {
    // A page the card held resumes only while it is not inside: the pause is lifted before 'inside' (the e2e's line stood at 0).
    expect(pages).toMatch(/postMessage\(\{ tiffin: 'pause', on: coveredRef\.current \}, '\*'\);\n    w\?\.postMessage\(\{ tiffin: 'inside', on: true, game: gameRef\.current \}, '\*'\);/);
    expect(pages).toMatch(/if \(!current \|\| takenNow\(\) !== current\.id\) tell\(\{ tiffin: 'seek', t: 0 \}\);/);
  });
  it('tells the page it gives back that it left Focus, before the card holds or plays it', () => {
    // Untold, a page back in its card ran on under the curtain, and the press that led in again clicked it (12-22).
    expect(pages).toMatch(/const giveBack = [\s\S]{0,300}postMessage\(\{ tiffin: 'inside', on: false \}, '\*'\); delete frames\.current\[id\];[\s\S]{0,240}take\(null\);/);
  });
  it('takes the keys back from a page no longer on stage, as the turn begins and as it is given back (12-22: Ctrl+→ and Escape were dead after a turn)', () => {
    expect(pages).toMatch(/if \(p\.id !== current\?\.id\) \{ freeKeys\(frames\.current\[p\.id\]\);/);
    expect(pages).toMatch(/if \(el\) \{ freeKeys\(el\);/);
  });
  it('gives it back, its pose taken off, when it closes or has turned away', () => {
    expect(pages).toMatch(/if \(id && !\(focus && \(id === current\?\.id \|\| id === pair\)\)\) giveBack\(\);/);
    expect(pages).toMatch(/useEffect\(\(\) => giveBack, \[\]\);/);
  });
  it('lays a clear stage over it, and leaves the Lounge it stands in touchable', () => {
    expect(app).toMatch(/inert=\{\(focus && !taken\) \|\| undefined\}/);
    expect(css).toMatch(/\.app\[data-taken\] \.player-stage \{ background: transparent; animation: none; pointer-events: none; \}/);
    expect(css).toMatch(/\.card-live\[data-focus\] \{ pointer-events: auto;/);
    // The card above its frame gives every touch to the page in Focus (the e2e's link tapped the card).
    expect(css).toMatch(/\.slot:has\(> \.card-live\[data-focus\]\) > \.card, \.slot:has\(> \.card-live\[data-focus\]\) > \.card \* \{ pointer-events: none; \}/);
    expect(css).toMatch(/\.slot:has\(> \.card-live\[data-focus\]\) > :not\(\.card\):not\(\.card-live\) \{ visibility: hidden; \}/);
  });
});
