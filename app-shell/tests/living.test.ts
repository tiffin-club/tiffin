import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { afterTab, cubeAngle, faceAngle } from '../web/src/cube.js';
import { LINES } from '../src/page/changes.js';
import { ago, fold, inOrder, isFresh, keyIn, lineOf, orderOf, pageOf, type LivingItem } from '../web/src/living.js';

/*
 * Living: the pages a person keeps an eye on, each saying the one line of its last change (CONTEXT.md). On hermes.tiffin.club
 * alone; staging, the product without agents, neither draws it nor asks for it.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const item = (id: string, x: Partial<LivingItem> = {}): LivingItem => ({
  id, title: id, tr: 'tr_1', tiffin: 'Harbor', color: '#102a33', kind: 'pin', at: 1, muted: false, updated_at: 100, changed_at: 100, change_id: 10,
  changelog_line: 'High water moved to 18:42', version: 1, unread: true, unread_changes: 1, ...x,
});

describe('what stands out in Living', () => {
  it('is what changed since the person last looked, here or on another device', () => {
    expect(isFresh(item('a'), {})).toBe(true);
    expect(isFresh(item('a', { unread: false }), {})).toBe(false);
    expect(isFresh(item('a', { muted: true }), {})).toBe(false);
  });
  it('stops standing out the moment they look, and an answer already on its way does not bring it back', () => {
    const seen = { a: 10 };
    expect(isFresh(item('a'), seen)).toBe(false);
    expect(isFresh(fold([item('a')], { items: [item('a')], removed: [] })[0]!, seen)).toBe(false);
    expect(isFresh(fold([item('a')], { items: [item('a', { change_id: 11 })], removed: [] })[0]!, seen)).toBe(true);
  });
});

describe('what changed, laid over what is known', () => {
  const known = [item('a'), item('b'), item('c')];
  it('gives a page its new line where it stands, adds one that joined, and takes one let go away', () => {
    const next = fold(known, { items: [item('c', { changelog_line: 'New' }), item('d')], removed: [{ id: 'b', removed_at: 5 }] });
    expect(next.map((i) => i.id)).toEqual(['a', 'c', 'd']);
    expect(next[1]!.changelog_line).toBe('New');
  });
  it('keeps a page let go and kept again', () => {
    expect(fold(known, { items: [item('b')], removed: [{ id: 'b', removed_at: 5 }] }).map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });
  it('reads what changed first, then by when, quiet ones last, and holds that order while the person looks', () => {
    const list = [item('old', { unread: false, updated_at: 1 }), item('quiet', { muted: true, updated_at: 900 }), item('late', { unread: false, updated_at: 500 }), item('new', { updated_at: 50 })];
    const order = orderOf(list, {});
    expect(order).toEqual(['new', 'late', 'old', 'quiet']);
    expect(inOrder([...list, item('came')], order).map((i) => i.id)).toEqual(['new', 'late', 'old', 'quiet', 'came']);
  });
});

describe('a page of Living on stage', () => {
  it('is played as it stands now, never from the copy of an older version, by its own link where only that opens it', () => {
    const p = pageOf(item('a', { updated_at: 777, link: 'https://hermes.tiffin.club/?p=a&k=abc' }));
    expect(p).toMatchObject({ id: 'a', changed: 777, key: 'abc' });
    expect(keyIn(null)).toBeUndefined();
    expect(keyIn('not a link')).toBeUndefined();
  });
  it('says when, as short as it reads', () => {
    expect([5e3, 24 * 60e3, 5 * 3600e3, 3 * 86400e3].map((d) => ago(1e12 - d, 1e12))).toEqual(['now', '24m', '5h', '3d']);
  });
});

describe('the line of a change', () => {
  it('stands as it was said, and what nobody described is said in the app’s language', () => {
    expect(lineOf('High water moved to 18:42')).toBe('High water moved to 18:42');
    expect(lineOf('자동 갱신을 저녁 6시로 옮김')).toBe('자동 갱신을 저녁 6시로 옮김');
    expect([LINES.publish('Harbor tide'), LINES.update(3), LINES.update(null), LINES.data(['now', 'high']), LINES.pipe([]), LINES.back(2), LINES.dataBack, LINES.system].map(lineOf))
      .toEqual(['Uploaded', 'Changed', 'Changed', 'New data', 'Refreshed', 'Back to version 2', 'Data brought back', 'Made better by tiffin']);
  });
});

describe('where Living is', () => {
  it('is the face to the left of the Lounge, and the two others stay where they were', () => {
    expect([faceAngle('living'), faceAngle('lounge'), faceAngle('mine')]).toEqual([-90, 0, 90]);
    expect([cubeAngle('living'), cubeAngle('lounge'), cubeAngle('mine')]).toEqual([90, 0, -90]);
    expect(afterTab({ tab: 'living', drawn: 'lounge', turning: false, leaning: false })).toBe('turn');
  });
  it('is on hermes alone, for a person signed in: without agents nothing is drawn and nothing is asked', () => {
    const app = read('App.tsx'), hook = read('useLiving.ts');
    expect(app).toMatch(/const agents = Boolean\(me\?\.agents && me\.person\);/);
    expect(app).toMatch(/useLiving\(agents,/);
    expect(app).toMatch(/\{lives && <div className="face" data-face="living"/);
    expect(app).toMatch(/<Header [^\n]*living=\{lives\}/);
    expect(hook).toMatch(/if \(on\) void whole\(\); else/);
    expect(hook).toMatch(/if \(!on \|\| !awake\) return;/);
    expect(read('Header.tsx')).toMatch(/\{living && <button[^\n]*>Living<\/button>\}/);
  });
  it('says new by shape and weight alone: no dot, no count', () => {
    expect(read('Living.tsx')).not.toMatch(/unread_changes|badge-|\.length\}/);
  });
});
