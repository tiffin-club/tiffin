import { describe, expect, it } from 'vitest';
import { neighbour, shownOf, tiffinsOf } from '../web/src/reach.js';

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
