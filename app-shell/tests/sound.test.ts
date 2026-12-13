import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { AIR_OF_TONE, AMBIENCE, LUFS, PRESENT, SFX, SLOTS, VARIANTS, fileOf, slotName, slotsOf } from '../src/sound/catalog.js';
import { RECIPES, lengthOf } from '../src/sound/synth.js';
import { TONES } from '../web/src/tone.js';
import { SOUND_FILE, soundFor, soundPart, type SoundMaker } from '../src/make/sound.js';

/*
 * The seam for a page's sound (src/make/sound.ts): a maker may be bound, and where none is, or it fails, the page is made without.
 */
const tts = { use: true as const, kind: 'tts' as const, script: 'Easy today.' };

describe('the sound of a page', () => {
  it('is made by the bound maker for a scenario that asks for one, as one file with its kind and script', async () => {
    const maker = vi.fn<SoundMaker>(async () => ({ base64: 'AAAA' }));
    const s = await soundFor(maker, tts);
    expect(s).toEqual({ name: SOUND_FILE, base64: 'AAAA', type: 'audio/mpeg', kind: 'tts', script: 'Easy today.' });
    expect(maker).toHaveBeenCalledWith({ kind: 'tts', script: 'Easy today.' }, undefined);
  });
  it('is skipped with no maker bound, with no request for one, or with a request that is not whole, and the maker is never called for it', async () => {
    const maker = vi.fn<SoundMaker>(async () => ({ base64: 'AAAA' }));
    expect(await soundFor(undefined, tts)).toBeNull();
    for (const audio of [undefined, { use: false }, { use: true }, { use: true, kind: 'sfx' as const }, { use: true, script: 'x' }]) expect(await soundFor(maker, audio)).toBeNull();
    expect(maker).not.toHaveBeenCalled();
  });
  it('is skipped, never failed, where the maker throws or answers nothing', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await soundFor(async () => { throw new Error('no key'); }, tts)).toBeNull();
    expect(await soundFor(async () => null, tts)).toBeNull();
    expect(await soundFor(async () => ({ base64: '' }), tts)).toBeNull();
    expect(quiet).toHaveBeenCalledTimes(1);
    quiet.mockRestore();
  });
  it('is told to the page by its file, to be played after a touch, and it stands whole without it', () => {
    const t = soundPart({ name: SOUND_FILE, base64: 'AAAA', type: 'audio/mpeg', kind: 'sfx', script: 'a soft click' }).text;
    expect(t).toBe('assets/sound-1.mp3: a short sound, "a soft click". Play it only after a touch (a phone refuses sound that starts by itself) and let the page stand whole without it.');
  });
});

describe('the sound catalog', () => {
  it('is twelve sounds and four airs, in sixteen slots, each slot with its own name and file', () => {
    expect(SFX).toHaveLength(12);
    expect(AMBIENCE).toEqual(['wind', 'water', 'city', 'night']);
    expect(SLOTS).toHaveLength(16);
    expect(new Set(SLOTS).size).toBe(16);
    expect(slotName('flip', 0)).toBe('flip');
    expect(slotsOf('paper')).toEqual(['paper1', 'paper2']);
    expect(SFX.every((n) => VARIANTS[n] === 1 || VARIANTS[n] === 2)).toBe(true);
    expect(fileOf('paper1')).toBe('/sounds/sfx/paper1.mp3');
    expect(fileOf('wind')).toBe('/sounds/ambience/wind.mp3');
    expect(LUFS).toEqual({ sfx: -16, ambience: -24 });
  });

  it('gives each of the four tones one air of its own', () => {
    expect(Object.keys(AIR_OF_TONE).sort()).toEqual([...TONES].sort());
    expect([...Object.values(AIR_OF_TONE)].sort()).toEqual([...AMBIENCE].sort());
  });

  it('lists as present only slots that exist, each with a file on disk', () => {
    for (const [slot, ms] of Object.entries(PRESENT)) {
      expect([...SLOTS, ...AMBIENCE]).toContain(slot);
      expect(ms).toBeGreaterThan(0);
      expect(existsSync(new URL('../web/public' + fileOf(slot), import.meta.url))).toBe(true);
    }
    expect(existsSync(new URL('../web/public/sounds/sfx', import.meta.url))).toBe(true);
    expect(existsSync(new URL('../web/public/sounds/ambience', import.meta.url))).toBe(true);
  });
});

describe('the synth that plays a slot with no file', () => {
  it('has every take of every sound, as many as the catalog says', () => {
    for (const n of SFX) expect(RECIPES[n], n).toHaveLength(VARIANTS[n]);
  });

  it('keeps the register: short, quiet and dry, and never a tuned or sustained tone (a beep)', () => {
    for (const n of SFX) for (const take of RECIPES[n]) {
      expect(lengthOf(take), n).toBeLessThanOrEqual(0.5);
      const level = (l: (typeof take)[number]): number => (l.kind === 'noise' ? l.gain : l.gain * l.partials.reduce((a, [, share]) => a + share, 0));
      // What sounds together at the moment each layer begins, which is where the sum can be loudest.
      const peak = Math.max(...take.map((m) => take.filter((l) => l.at <= m.at && m.at < l.at + (l.kind === 'noise' ? l.dur : l.decay)).reduce((a, l) => a + level(l), 0)));
      for (const l of take) {
        expect(l.gain, n).toBeLessThanOrEqual(0.5);
        if (l.kind === 'knock') {
          // A knock dies within a fifth of a second, and its parts are not a harmonic series: wood, not a note.
          expect(l.decay, n).toBeLessThanOrEqual(0.17);
          for (const [ratio] of l.partials) expect(ratio === 1 || !Number.isInteger(ratio), `${n} ${ratio}`).toBe(true);
          expect(l.partials.length, n).toBeGreaterThan(1);
          expect(l.freq, n).toBeLessThan(2400);
        } else {
          expect(l.dur, n).toBeLessThanOrEqual(0.46);
          expect(l.from, n).toBeGreaterThan(0);
        }
      }
      // The layers together stay well under full scale before the engine's own quiet level.
      expect(peak, n).toBeLessThan(1.1);
    }
  });

  it('gives the two takes of a sound a difference, so it never repeats itself exactly', () => {
    for (const n of SFX.filter((x) => VARIANTS[x] === 2)) expect(JSON.stringify(RECIPES[n][0]), n).not.toBe(JSON.stringify(RECIPES[n][1]));
  });
});
