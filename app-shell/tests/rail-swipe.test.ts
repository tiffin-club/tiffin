import { describe, expect, it } from 'vitest';
import { neighbour } from '../web/src/reach.js';

/* A sweep along the screen moves along Mine's rail (owner 12-10): the rail is every page first, then each tiffin as its disk lies. */
describe('a sweep along moves to the next place on the rail', () => {
  const names = ['Yarn', 'Boots', 'Tea'];

  it('on to the next disk, and back to the one before', () => {
    expect(neighbour(names, 'Yarn', 1)).toBe('Boots');
    expect(neighbour(names, 'Tea', -1)).toBe('Boots');
  });

  it('every page sits before the first disk, so the rail has no gap', () => {
    expect(neighbour(names, null, 1)).toBe('Yarn');
    expect(neighbour(names, 'Yarn', -1)).toBeNull();
  });

  it('past either end there is nowhere to go', () => {
    expect(neighbour(names, 'Tea', 1)).toBeUndefined();
    expect(neighbour(names, null, -1)).toBeUndefined();
    expect(neighbour([], null, 1)).toBeUndefined();
  });

  it('a tiffin the rail no longer holds counts as every page', () => {
    expect(neighbour(names, 'Gone', 1)).toBe('Yarn');
  });
});
