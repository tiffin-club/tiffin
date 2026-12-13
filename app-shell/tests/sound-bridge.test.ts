import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLAYBOOK } from '../src/page/make.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { fromPage, limiter } from '../src/sound/bridge.js';
import { AMBIENCE, SFX, SOUND_NOTE } from '../src/sound/catalog.js';

/*
 * What a page may ask of the app's sound. A page is other people's code: only the catalog's names get through, a volume
 * is clamped, an air is one of four or none, and a page that asks too often is not heard.
 */
describe('what a page asks of the sound', () => {
  it('takes a sound of the catalog at a volume from 0 to 1, and nothing else', () => {
    for (const s of SFX) expect(fromPage({ tiffin: 'sound', kind: s, volume: 0.4 })).toEqual({ sound: s, volume: 0.4 });
    expect(fromPage({ tiffin: 'sound', kind: 'tick' })).toEqual({ sound: 'tick', volume: 1 });
    expect(fromPage({ tiffin: 'sound', kind: 'tick', volume: 9 })).toEqual({ sound: 'tick', volume: 1 });
    expect(fromPage({ tiffin: 'sound', kind: 'tick', volume: -3 })).toEqual({ sound: 'tick', volume: 0 });
    expect(fromPage({ tiffin: 'sound', kind: 'tick', volume: NaN })).toEqual({ sound: 'tick', volume: 1 });
    for (const kind of ['beep', '../sfx/tick', 'TICK', '', 7, null, {}, ['tick']]) expect(fromPage({ tiffin: 'sound', kind })).toBeNull();
  });

  it('takes one of the four airs, or none', () => {
    for (const m of AMBIENCE) expect(fromPage({ tiffin: 'ambience', mood: m })).toEqual({ ambience: m });
    expect(fromPage({ tiffin: 'ambience', mood: 'off' })).toEqual({ ambience: 'off' });
    for (const mood of ['rain', 'Wind', '', 1, null, undefined]) expect(fromPage({ tiffin: 'ambience', mood })).toBeNull();
  });

  it('takes nothing that is not a sound or an air', () => {
    for (const m of [null, undefined, 'sound', 4, [], {}, { tiffin: 'tap' }, { tiffin: 'sounds', kind: 'tick' }, { kind: 'tick' }]) expect(fromPage(m)).toBeNull();
  });

  it('lets a page through eight times a second, and again as the second passes', () => {
    let t = 0;
    const ok = limiter(() => t);
    for (let i = 0; i < 8; i++) expect(ok()).toBe(true);
    expect(ok()).toBe(false);
    t = 999; expect(ok()).toBe(false);
    t = 1000; expect(ok()).toBe(true);
  });

  it('is in the bridge every page gets, as window.tiffin.sound and window.tiffin.ambience', () => {
    expect(BRIDGE_CLIENT).toContain('"sound"');
    expect(BRIDGE_CLIENT).toContain('"ambience"');
    expect(BRIDGE_CLIENT).toMatch(/sound:function\(\w+,\w+\)/);
    expect(BRIDGE_CLIENT).toMatch(/ambience:function\(\w+\)/);
  });

  it('is told to the agents that make a page, as optional, with the names the app has', () => {
    expect(SOUND_NOTE).toContain('never required');
    for (const n of [...SFX, ...AMBIENCE]) expect(SOUND_NOTE).toContain(n);
    expect(SOUND_NOTE.length).toBeLessThan(800);
    expect(PLAYBOOK).toContain(SOUND_NOTE);
    expect(readFileSync(new URL('../../plugins/tiffin/skills/make-page/SKILL.md', import.meta.url), 'utf8')).toContain(SOUND_NOTE);
    expect(readFileSync(new URL('../src/make/maker.ts', import.meta.url), 'utf8')).toContain('SOUND_NOTE');
  });
});
