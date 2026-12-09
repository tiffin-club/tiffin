import { describe, expect, it } from 'vitest';
import { greet } from '../web/src/greet.js';

describe('the concierge greets by the hour, by name, and says no more', () => {
  it('morning, afternoon, evening', () => {
    expect(greet(5, 'Kiwon')).toBe('Good morning, Kiwon.');
    expect(greet(11, 'Kiwon')).toBe('Good morning, Kiwon.');
    expect(greet(12, 'Kiwon')).toBe('Good afternoon, Kiwon.');
    expect(greet(17, 'Kiwon')).toBe('Good afternoon, Kiwon.');
    expect(greet(18, 'Kiwon')).toBe('Good evening, Kiwon.');
    expect(greet(2, 'Kiwon')).toBe('Good evening, Kiwon.');
  });
  it('without a name, the greeting stands alone', () => {
    expect(greet(9, '')).toBe('Good morning.');
  });
});
