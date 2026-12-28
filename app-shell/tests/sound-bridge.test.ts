import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { kindOf } from '../src/page/bundle.js';
import { PLAYBOOK } from '../src/page/make.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { fromPage, limiter } from '../src/sound/bridge.js';
import { AMBIENCE, SFX, SOUND_NOTE, SOUND_ON } from '../src/sound/catalog.js';
import { FRAME } from '../src/connector/frame.js';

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

  it('is offered to no agent while the app is silent: a page is told its sound is its own (2026-12-22)', () => {
    // 4 of the 21 Lounge pages with sound code asked the app for a sound nobody heard, because this note told them to.
    for (const note of [SOUND_NOTE, SOUND_ON]) expect(note).not.toMatch(/tiffin\.(sound|ambience)/);
    expect(SOUND_NOTE).toMatch(/its own recordings[\s\S]*first tap/);
    expect(SOUND_NOTE).not.toMatch(/never for music/);
    // The kinds of file it names are kinds a page carries.
    for (const ext of ['mp3', 'm4a']) { expect(SOUND_NOTE).toContain(ext); expect(kindOf('a.' + ext)).toMatch(/^audio\//); }
    expect(SOUND_NOTE.length).toBeLessThan(800);
    expect(PLAYBOOK).toContain(SOUND_NOTE);
    expect(readFileSync(new URL('../src/make/maker.ts', import.meta.url), 'utf8')).toContain('SOUND_NOTE');
  });
  it('is on by default for a connected agent, which brings its own files, and asked of nobody who cannot (owner 12-26)', () => {
    expect(FRAME.in_the_page.sound).toBe(SOUND_ON);
    expect(SOUND_ON).toMatch(/^Sound is on by default: .*voice.*music.*sound of its place.*first tap.*no button to find/);
    expect(SOUND_ON).toMatch(/Give the page one touch that turns it off: tiffin draws no switch for it, save in a chat, where it starts muted.*Not everyone hears.*can be seen too.*quiet needs none/);
    expect(SOUND_ON).not.toMatch(/optional|never required/i);
    expect(SOUND_ON.length).toBeLessThan(800);
    // The in-app maker is handed no recording: told the same, it could only answer with an oscillator.
    expect(SOUND_NOTE).toContain('never required'); expect(PLAYBOOK).not.toContain(SOUND_ON);
  });
});
