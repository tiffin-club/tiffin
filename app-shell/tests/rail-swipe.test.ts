import { describe, expect, it } from 'vitest';
import { moveOf, shownOf, tiffinsOf } from '../web/src/reach.js';

/* A tiffin is its pages in order, and Mine shows one tiffin at a time, picked on the rail at the foot (owner 12-10). */
describe('Mine shows one tiffin at a time', () => {
  const names = ['Yarn', 'Boots', 'Tea'];

  it('the rail is the tiffins in the order the pages bring them, each once', () => {
    expect(tiffinsOf([{ tiffin: 'Yarn' }, { tiffin: 'Yarn' }, { tiffin: 'Boots' }, { tiffin: 'Yarn' }])).toEqual(['Yarn', 'Boots']);
  });

  it('what shows is the tiffin picked, else the first, and never every page mixed', () => {
    expect(shownOf(names, 'Boots')).toBe('Boots');
    expect(shownOf(names, null)).toBe('Yarn');
    expect(shownOf(names, 'Gone')).toBe('Yarn');
    expect(shownOf([], null)).toBeNull();
  });
});

/* The one line, sideways (owner 12-11): Mine's gallery, then Mine's page full screen, then the Lounge. A sweep from right to
   left goes on along it (step 1), from left to right goes back (step -1). */
describe('the gallery, the page and the Lounge are one line, sideways', () => {
  it('from the page, on is the Lounge and back is the gallery', () => {
    expect(moveOf('mine', 'page', 1)).toEqual({ tab: 'lounge' });
    expect(moveOf('mine', 'page', -1)).toEqual({ floor: 'gallery' });
  });

  it('from the gallery, on is the page, and back has nothing before it', () => {
    expect(moveOf('mine', 'gallery', 1)).toEqual({ floor: 'page' });
    expect(moveOf('mine', 'gallery', -1)).toBeNull();
  });

  it('a tiffin with no gallery (the house page) is the page alone: on is the Lounge, back has nothing', () => {
    expect(moveOf('mine', null, 1)).toEqual({ tab: 'lounge' });
    expect(moveOf('mine', null, -1)).toBeNull();
  });

  it('in the Lounge back is Mine, and on has nothing after it', () => {
    expect(moveOf('lounge', null, -1)).toEqual({ tab: 'mine' });
    expect(moveOf('lounge', null, 1)).toBeNull();
  });

  it('no other tab takes part', () => {
    expect(moveOf('like', null, 1)).toBeNull();
    expect(moveOf('favorite', null, -1)).toBeNull();
  });
});
