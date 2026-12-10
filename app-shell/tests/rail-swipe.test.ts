import { describe, expect, it } from 'vitest';
import { moveOf, neighbour, shownOf, tiffinsOf } from '../web/src/reach.js';

/* A tiffin is its pages in order, and a sweep along the screen moves along Mine's rail to another tiffin (owner 12-10). */
describe('Mine shows one tiffin at a time, and a sweep along moves to the next on the rail', () => {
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

  it('on to the next disk, and back to the one before', () => {
    expect(neighbour(names, 'Yarn', 1)).toBe('Boots');
    expect(neighbour(names, 'Tea', -1)).toBe('Boots');
  });

  it('past either end there is nowhere to go', () => {
    expect(neighbour(names, 'Tea', 1)).toBeUndefined();
    expect(neighbour(names, 'Yarn', -1)).toBeUndefined();
    expect(neighbour([], null, 1)).toBeUndefined();
  });
});

/* The sideways line (owner 12-10): Lounge, then Mine's tiffins in the rail's order. A sweep from right to left goes on along it,
   from left to right goes back, so the first tiffin on the rail has the Lounge on its left and the Lounge has Mine on its right. */
describe('Lounge and Mine are one line, sideways', () => {
  const names = ['Yarn', 'Boots', 'Tea'];

  it('in Mine a sweep goes to the next tiffin on the rail, and back to the one before', () => {
    expect(moveOf('mine', names, 'Yarn', 1)).toEqual({ tiffin: 'Boots' });
    expect(moveOf('mine', names, 'Tea', -1)).toEqual({ tiffin: 'Boots' });
  });

  it('back from the first tiffin on the rail is the Lounge', () => {
    expect(moveOf('mine', names, 'Yarn', -1)).toEqual({ tab: 'lounge' });
    expect(moveOf('mine', [], null, -1)).toEqual({ tab: 'lounge' });
  });

  it('on from the last tiffin there is nowhere to go', () => {
    expect(moveOf('mine', names, 'Tea', 1)).toBeNull();
  });

  it('in the Lounge a sweep on goes to Mine, and back has nothing before it', () => {
    expect(moveOf('lounge', names, null, 1)).toEqual({ tab: 'mine' });
    expect(moveOf('lounge', names, null, -1)).toBeNull();
  });

  it('no other tab takes part', () => {
    expect(moveOf('like', names, null, 1)).toBeNull();
    expect(moveOf('favorite', names, null, -1)).toBeNull();
  });
});
