import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { scopeMay } from '../web/src/talked.js';

/*
 * Spec 12-11 (baseline 2): turning to another tiffin turns the talk to it, but only when no talk is going on. A talk the
 * person is in is never replaced by a proposal for the tiffin they swiped to.
 */
describe('a tiffin turned to may speak first', () => {
  it('over the talk at rest: the greeting, a question waiting, or another tiffin’s proposal', () => {
    expect(scopeMay([{ step: 'home' }])).toBe(true);
    expect(scopeMay([{ step: 'align' }])).toBe(true);
    expect(scopeMay([{ step: 'talk', scope: 'F1 2026', lines: ['Abu Dhabi is next.'] }])).toBe(true);
  });
  it('never over a talk the person is in, a page being made, or a step of joining', () => {
    expect(scopeMay([{ step: 'home', answer: 'Keep F1' }, { step: 'talk', lines: ['On it.'] }])).toBe(false);
    expect(scopeMay([{ step: 'talk', scope: 'F1 2026', answer: 'Race preview' }, { step: 'talk', waiting: true }])).toBe(false);
    expect(scopeMay([{ step: 'talk', lines: [], making: { id: 1, from: 0, steps: [] } }])).toBe(false);
    expect(scopeMay([{ step: 'born' }])).toBe(false);
    expect(scopeMay([{ step: 'apps' }])).toBe(false);
  });
});

describe('the curtain’s top', () => {
  it('always shows the tiffin picked on Mine, talk or no talk (the proposal alone waits for a talk at rest)', async () => {
    const { readFileSync } = await import('node:fs');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    // Save over a talk opened on a new tiffin (the rail's +, the island's last row, owner 12-13): that talk has no tiffin yet.
    expect(app).toMatch(/<Curtain ko=\{ko\} first=\{firstVisit\} picked=\{me\?\.person && tab === 'mine' && !blank \? shown : null\}/);
    expect(readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8')).toMatch(/\(picked \?\? last\?\.scope\) \? <span className="scope"/);
  });
});

/*
 * Staging 12-11, a test person with a real model: after any talk at all, turning to a tiffin brought no taps, because the
 * talk comes back on every load and the proposal spoke only over an empty one. A talk is "going on in that tiffin" only
 * when it is mid-answer, making a page, waiting on its own taps, or already turned to that tiffin.
 */
describe('where a tiffin turned to speaks', () => {
  it('over a talk at rest, as before', async () => {
    const { scopeAt } = await import('../web/src/talked.js');
    expect(scopeAt([{ step: 'home' }], 'F1 2026')).toBe('over');
  });
  it('after a finished talk about something else', async () => {
    const { scopeAt } = await import('../web/src/talked.js');
    expect(scopeAt([{ step: 'home', answer: 'Keep F1' }, { step: 'talk', lines: ['On it.'] }], 'Sports technology')).toBe('after');
  });
  it('in place of another tiffin’s proposal left unanswered', async () => {
    const { scopeAt } = await import('../web/src/talked.js');
    expect(scopeAt([{ step: 'talk', answer: 'Hi' }, { step: 'talk', scope: 'F1 2026', lines: ['Abu Dhabi is next.'] }], 'Sports technology')).toBe('swap');
  });
  it('in place of another tiffin’s proposal still on its way, so its late answer lands nowhere', async () => {
    const { scopeAt } = await import('../web/src/talked.js');
    expect(scopeAt([{ step: 'talk', answer: 'Hi' }, { step: 'talk', scope: 'Sports technology', lines: [], waiting: true }], 'F1 2026')).toBe('swap');
    expect(scopeAt([{ step: 'talk', answer: 'Hi' }, { step: 'talk', scope: 'F1 2026', lines: [], waiting: true }], 'F1 2026')).toBeNull();
  });
  it('never over a talk going on in it', async () => {
    const { scopeAt } = await import('../web/src/talked.js');
    expect(scopeAt([{ step: 'talk', answer: 'Hi' }, { step: 'talk', waiting: true }], 'F1 2026')).toBeNull();
    expect(scopeAt([{ step: 'talk', lines: [], making: { id: 1 } }], 'F1 2026')).toBeNull();
    expect(scopeAt([{ step: 'talk', answer: 'Hi' }, { step: 'talk', lines: ['Which one?'], choices: [{ label: 'A' }] }], 'F1 2026')).toBeNull();
    expect(scopeAt([{ step: 'talk', answer: 'Hi' }, { step: 'talk', scope: 'F1 2026', lines: ['Abu Dhabi is next.'] }], 'F1 2026')).toBeNull();
    expect(scopeAt([{ step: 'home', answer: 'x' }, { step: 'born' }], 'F1 2026')).toBeNull();
  });
  it('is what the app asks', () => {
    // A tiffin turned to is asked about by name: the rail's swipe (after its wait) and the island's pick (at once, owner 12-14).
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/const at = scopeAt\(turnsNow\.current, name\)/);
  });
});
