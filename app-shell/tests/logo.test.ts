import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { atHome, logoGoes } from '../web/src/logo.js';

/* Owner 12-13: the mark was onTab('mine') and did nothing on Mine. Every tap now shows a change. */
describe('a tap on the mark', () => {
  it('opens a page made for the person that they have not seen yet, first of all', () => {
    expect(logoGoes({ unseen: 'pg_1', waiting: true, home: true })).toEqual({ open: 'pg_1' });
  });
  it('opens the talk when the agent has something waiting there', () => {
    expect(logoGoes({ unseen: null, waiting: true, home: true })).toBe('talk');
  });
  it('goes home from anywhere else, and on to the Lounge from home', () => {
    expect(logoGoes({ unseen: null, waiting: false, home: false })).toBe('home');
    expect(logoGoes({ unseen: null, waiting: false, home: true })).toBe('lounge');
  });
});

describe('home', () => {
  const h = { tab: 'mine', shown: 'Tides', first: 'Tides', at: 0, gallery: false };
  it('is Mine\'s first tiffin, on its first page, playing', () => expect(atHome(h)).toBe(true));
  it('is not the Lounge, another tiffin, a later page or the gallery', () => {
    expect(atHome({ ...h, tab: 'lounge' })).toBe(false);
    expect(atHome({ ...h, shown: 'Ridge' })).toBe(false);
    expect(atHome({ ...h, at: 1 })).toBe(false);
    expect(atHome({ ...h, gallery: true })).toBe(false);
  });
});

describe('the mark is wired to it', () => {
  const header = readFileSync(new URL('../web/src/Header.tsx', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('calls onMark, not onTab(\'mine\')', () => {
    expect(header).toMatch(/className="mark tap"[^>]*onClick=\{onMark\}/);
    expect(app).toMatch(/onMark=\{onMark\}/);
  });
  it('a page made while the person was elsewhere is the one it opens, until it has been on stage', () => {
    expect(app).toMatch(/setUnseen\(p\.id\)/);
    expect(app).toMatch(/if \(pages\[at\]\?\.id === unseen\) setUnseen\(null\)/);
  });
});
