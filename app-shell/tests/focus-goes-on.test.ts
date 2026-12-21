import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { offer, offerOf, onTake, take, takenNow } from '../web/src/inplace.js';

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
    expect(offerOf('pg_a')).toBe(frame);
    take('pg_a'); take('pg_a');
    expect(takenNow()).toBe('pg_a');
    take(null);
    expect(heard).toEqual(['pg_a', null]);
    offer('pg_a', null);
    expect(offerOf('pg_a')).toBeUndefined();
    stop(); take('pg_b'); take(null);
    expect(heard).toEqual(['pg_a', null]);
  });
  it('is offered once it has played on screen, and made as Focus makes its own frames', () => {
    expect(inPlace).toMatch(/offer\(p\.id, run && shown \? frame\.current : null\)/);
    expect(inPlace).toMatch(/sandbox="allow-scripts allow-pointer-lock" allow="fullscreen"/);
  });
  it('taken, is neither paused nor refused by its card: Focus answers it', () => {
    expect(inPlace).toMatch(/if \(!mine\) frame\.current\?\.contentWindow\?\.postMessage\(\{ tiffin: 'pause'/);
    expect(inPlace).toMatch(/m\.tiffin === 'ask' && takenNow\(\) !== p\.id/);
    expect(inPlace).toMatch(/aria-hidden=\{mine \? undefined : 'true'\} tabIndex=\{mine \? 0 : -1\}/);
  });
});

describe('Focus on a page it took', () => {
  it('loads no frame of its own for it, and counts the taken one as its own', () => {
    expect(pages).toMatch(/\{holds\(p\.id\) \? null : <iframe/);
    expect(pages).toMatch(/frames\.current\[id\] = el; take\(id\); drewIn\(id, el\);/);
    expect(pages).toMatch(/el\?\.isConnected && el\.closest\('\.face'\)\?\.hasAttribute\('data-on'\)/);
  });
  it('goes on from where it was: no seek to the start', () => {
    expect(pages).toMatch(/if \(!current \|\| takenNow\(\) !== current\.id\) tell\(\{ tiffin: 'seek', t: 0 \}\);/);
  });
  it('gives it back, its pose taken off, when it closes or has turned away', () => {
    expect(pages).toMatch(/if \(id && !\(focus && \(id === current\?\.id \|\| id === pair\)\)\) giveBack\(\);/);
    expect(pages).toMatch(/useEffect\(\(\) => giveBack, \[\]\);/);
  });
  it('lays a clear stage over it, and leaves the Lounge it stands in touchable', () => {
    expect(app).toMatch(/inert=\{\(focus && !taken\) \|\| undefined\}/);
    expect(css).toMatch(/\.app\[data-taken\] \.player-stage \{ background: transparent; animation: none; pointer-events: none; \}/);
    expect(css).toMatch(/\.card-live\[data-focus\] \{ pointer-events: auto;/);
    expect(css).toMatch(/\.slot:has\(> \.card-live\[data-focus\]\) > :not\(\.card\):not\(\.card-live\) \{ visibility: hidden; \}/);
  });
});
