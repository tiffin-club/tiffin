import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AFTER, BEHIND, bareNow, bares, liveOf, mayLoad, onWeighed, reachOf, roomNow, stagedOf, wantedNow, wants, weighs } from '../web/src/inplace.js';

/*
 * Owner 12-23: "컨텐츠가 미리 좀 다운로드가 되어있어야하나 그리고 화면전환하면 바로 재생되게". The Lounge loads the next two works,
 * not only the next: a phone runs none of them until it is on screen.
 */

describe('the next two works are loaded ahead', () => {
  it('holds the one two down on a phone, never running it, and the one behind only on a wide stage', () => {
    expect(stagedOf(0, 1, 'down')).toBe(1);
    expect(stagedOf(0, 2, 'down')).toBe(AFTER);
    expect(liveOf(AFTER, false, false, reachOf(false))).toBe('held');
    expect(liveOf(BEHIND, false, false, reachOf(false))).toBeNull();
    expect(liveOf(BEHIND, false, false, reachOf(true))).toBe('held');
  });
});

describe('the work on screen loads first, at every turn', () => {
  const at = (staged: number, stands: boolean) => ({ staged, stands });
  it('alone until it stands, then the next, then the one after, then the one behind', () => {
    expect(mayLoad([])).toBe(0);
    expect(mayLoad([at(1, false), at(AFTER, false)])).toBe(0); // none on screen yet
    expect(mayLoad([at(0, false), at(1, false), at(AFTER, false)])).toBe(0);
    expect(mayLoad([at(0, true), at(1, false), at(AFTER, false)])).toBe(1);
    expect(mayLoad([at(0, true), at(1, true), at(AFTER, false), at(BEHIND, false)])).toBe(AFTER);
    expect(mayLoad([at(0, true), at(1, true), at(AFTER, true), at(BEHIND, false)])).toBe(BEHIND);
  });
  it('holds again when a turn brings a work that does not stand yet', () => {
    // The one before stood; the one on screen now does not: nothing new begins beside it.
    expect(mayLoad([at(BEHIND, true), at(0, false), at(1, true), at(AFTER, false)])).toBe(0);
  });
});

describe('a heavy work is loaded ahead as the very next one', () => {
  it('while no more than one other is up, and is told as one goes', () => {
    const a = {}, b = {}; let told = 0; const off = onWeighed(() => { told += 1; });
    expect(roomNow()).toBe(true);
    weighs(a, true); expect(roomNow()).toBe(true);
    weighs(b, true); weighs(b, true); expect(roomNow()).toBe(false);
    weighs(a, false); weighs(a, false); expect(roomNow()).toBe(true);
    expect(told).toBe(3); off(); weighs(b, false); expect(told).toBe(3);
  });
  it('and not while the one on the screen has nothing to show yet', () => {
    const on = {}; let told = 0; const off = onWeighed(() => { told += 1; });
    bares(on, true); bares(on, true); expect(bareNow()).toBe(true);
    bares(on, false); expect(bareNow()).toBe(false); expect(told).toBe(2); off();
    const card = readFileSync(new URL('../web/src/InPlace.tsx', import.meta.url), 'utf8');
    expect(card).toMatch(/bares\(begun, staged === 0 && run !== null && !there\)/);
  });
  it('and the heavy one behind gives its place to it, unless it was in the hand', () => {
    const next = {}; let told = 0; const off = onWeighed(() => { told += 1; });
    expect(wantedNow()).toBe(false);
    wants(next, true); wants(next, true); expect(wantedNow()).toBe(true);
    wants(next, false); expect(wantedNow()).toBe(false); expect(told).toBe(2); off();
    const card = readFileSync(new URL('../web/src/InPlace.tsx', import.meta.url), 'utf8');
    expect(card).toMatch(/gives = heavy && staged === BEHIND && wanted && !handled\.current/);
    expect(card).toMatch(/if \(mine\) handled\.current = true;/);
  });
  it('and in the card: the next alone, kept once it has begun, let go where it is turned past before it stood', () => {
    const card = readFileSync(new URL('../web/src/InPlace.tsx', import.meta.url), 'utf8');
    expect(card).toMatch(/heavy && !\(staged === 1 && \(begun\.current \|\| \(room && alongside\)\)\)/);
    expect(card).toMatch(/waits \? stood :/);
  });
});
