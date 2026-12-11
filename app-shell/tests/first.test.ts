import { describe, expect, it } from 'vitest';
import { firstDue } from '../web/src/first.js';

/*
 * Spec 12-11 (baseline 4): Mine with nothing of the person's own does not leave them stuck. The house page stays (it is
 * the tutorial and the health check, owner 12-10); under it, in the rail's place, one question and one button that makes
 * their first page now.
 */
describe('the first page, asked for in one tap', () => {
  const weather = { id: 'weather', tiffin: 'Weather' };
  it('is offered to someone signed in whose Mine holds only the house page', () => {
    expect(firstDue([weather], true)).toBe(true);
  });
  it('is not offered signed out, or once they have a page or a store tiffin of their own', () => {
    expect(firstDue([weather], false)).toBe(false);
    expect(firstDue([{ id: 'pg_abcdefghijkl', tiffin: 'F1 2026' }], true)).toBe(false);
    expect(firstDue([{ id: 't-yarn-a-com', tiffin: 'YARN-A' }, weather], true)).toBe(false);
  });
  it('is not offered once Mine holds a tiffin they forked from the Lounge (#334)', () => {
    expect(firstDue([{ id: 'f-abcdefghijkl', tiffin: 'YARN-A' }, weather], true)).toBe(false);
    expect(firstDue([{ id: 'f-abcdefghijkl.2', tiffin: 'YARN-A' }, weather], true)).toBe(false);
  });
  it('is not offered before the pages have loaded', () => {
    expect(firstDue([], true)).toBe(false);
  });
});
