import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GIVE_UP_AFTER, NUDGE_AFTER, waitOf } from '../web/src/hermes.js';

/*
 * Owner spec 2026-12-13 ("Hermes QR 온보딩 전역 격리"): the install line and the QR camera that connect a Hermes are a
 * thing of the whole account, so they live in Profile → Hermes alone, never inside a tiffin's or a page's talk.
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const curtain = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');

describe('connecting a Hermes lives in Profile → Hermes, not in the talk', () => {
  it('no step of the talk holds the install line, the camera or the four letters', () => {
    expect(app).not.toMatch(/install\.sh/);
    expect(app).not.toMatch(/<Scan\b/);
    expect(app).not.toMatch(/Four letters/);
    expect(curtain).not.toMatch(/command\??:/);
  });
  it('Profile → Hermes carries the whole connection', () => {
    expect(profile).toMatch(/<HermesPage\b/);
    expect(readFileSync(new URL('../web/src/Extras.tsx', import.meta.url), 'utf8')).toMatch(/<HermesConnect\b/);
    const sheet = readFileSync(new URL('../web/src/HermesConnect.tsx', import.meta.url), 'utf8');
    expect(sheet).toMatch(/install\.sh/);
    expect(sheet).toMatch(/<Scan\b/);
  });
  it('a QR opened with the phone camera, and the onboarding answer "Hermes", open Profile → Hermes', () => {
    expect(app).toMatch(/setProfile\('hermes'\)/);
  });
});

describe('the wait for a Hermes just approved', () => {
  it('is here once its seat listens', () => expect(waitOf(1, 'live')).toBe('here'));
  it('asks for a restart only after a restart\'s worth, and only when it has its token', () => {
    expect(waitOf(NUDGE_AFTER - 1, 'asleep')).toBe('wait');
    expect(waitOf(NUDGE_AFTER, 'asleep')).toBe('wake');
    expect(waitOf(NUDGE_AFTER, 'none')).toBe('wait');
  });
  it('gives up after GIVE_UP_AFTER looks', () => expect(waitOf(GIVE_UP_AFTER, 'none')).toBe('lost'));
});
