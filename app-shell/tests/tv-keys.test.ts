import { describe, expect, it, vi } from 'vitest';
import { actionOf, exitTv, registerTvKeys, TIZEN_KEYS, TIZEN_REGISTER, tizenOf, TV_NAMES } from '../web/src/tv/tvKeys.js';

/*
 * The remote in the room: Samsung's white SolarCell remote (D-pad + OK, ↩, ⏯, the channel rocker 427/428, the volume rocker
 * the set itself holds, and the mic key that Samsung's Bixby/Alexa holds — no Rewind/FF, no colour buttons on the body).
 * The TV reads either the Tizen keyCode or the keyboard's key name, and asks the TV only for keys the remote really has.
 */
describe('the remote, whichever way the key came', () => {
  it('reads the SolarCell remote\'s Tizen keyCodes: arrows, OK, Return 10009, ⏯ 10252, the channel rocker 427/428', () => {
    expect(TIZEN_KEYS[37]).toBe('left');
    expect(TIZEN_KEYS[39]).toBe('right');
    expect(TIZEN_KEYS[38]).toBe('up');
    expect(TIZEN_KEYS[40]).toBe('down');
    expect(TIZEN_KEYS[13]).toBe('ok');
    expect(TIZEN_KEYS[10009]).toBe('back');
    expect(TIZEN_KEYS[10252]).toBe('playpause');
    expect(TIZEN_KEYS[427]).toBe('chup');
    expect(TIZEN_KEYS[428]).toBe('chdown');
    // Not on the white remote: kept for a keyboard or an older set, never drawn in the hints.
    expect(TIZEN_KEYS[403]).toBe('red');
    expect(TIZEN_KEYS[406]).toBe('blue');
    expect(TIZEN_KEYS[412]).toBe('rew');
  });

  it('reads a keyboard or a preview browser by key name, and the name wins over the keyCode', () => {
    expect(actionOf('ArrowLeft', 0)).toBe('left');
    expect(actionOf('Enter', 13)).toBe('ok');
    expect(actionOf('Escape', 27)).toBe('back');
    expect(actionOf('Backspace', 8)).toBe('back');
    expect(actionOf('XF86Back', 0)).toBe('back');
    expect(actionOf('MediaPlayPause', 19)).toBe('playpause');
    expect(actionOf('ChannelUp', 0)).toBe('chup');
    expect(actionOf('ChannelDown', 0)).toBe('chdown');
    expect(actionOf('v', 86)).toBe('voice');
    expect(actionOf('V', 86)).toBe('voice');
    expect(actionOf('ArrowLeft', 40)).toBe('left');
    expect(actionOf('Unidentified', 10009)).toBe('back');
    expect(actionOf('a', 65)).toBeNull();
    expect(actionOf('', 0)).toBeNull();
    expect(Object.keys(TV_NAMES)).toContain('Enter');
  });

  it('registers on a Tizen TV only keys the remote has, and keeps going if the set does not know one', () => {
    const seen: string[] = [];
    const tizen = { tvinputdevice: { registerKey: (k: string) => { seen.push(k); } } };
    const done = registerTvKeys(tizen);
    expect(seen).toEqual([...TIZEN_REGISTER]);
    expect(done).toHaveLength(TIZEN_REGISTER.length);
    expect(seen).toContain('MediaPlayPause');
    expect(seen).toContain('ChannelUp');
    expect(seen).toContain('ChannelDown');
    expect(registerTvKeys(undefined)).toEqual([]);
    expect(registerTvKeys({})).toEqual([]);
    expect(registerTvKeys({ tvinputdevice: {} })).toEqual([]);

    const some: string[] = [];
    const picky = { tvinputdevice: { registerKey: (k: string) => { if (k === 'ColorF0Red') throw new Error('no such key'); some.push(k); } } };
    expect(registerTvKeys(picky)).not.toContain('ColorF0Red');
    expect(some).toHaveLength(TIZEN_REGISTER.length - 1);
  });

  it('leaves the Tizen app only where there is one: the browser preview gets false, never a thrown error', () => {
    const exit = vi.fn();
    expect(exitTv({ application: { getCurrentApplication: () => ({ exit }) } })).toBe(true);
    expect(exit).toHaveBeenCalledOnce();
    expect(exitTv(undefined)).toBe(false);
    expect(exitTv({ application: { getCurrentApplication: () => null } })).toBe(false);
    expect(exitTv({ application: { getCurrentApplication: () => { throw new Error('gone'); } } })).toBe(false);
    expect(tizenOf({})).toBeUndefined();
    expect(tizenOf({ tizen: { tvinputdevice: {} } })).toEqual({ tvinputdevice: {} });
  });
});
