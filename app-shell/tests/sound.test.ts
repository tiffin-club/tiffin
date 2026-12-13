import { describe, expect, it, vi } from 'vitest';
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
