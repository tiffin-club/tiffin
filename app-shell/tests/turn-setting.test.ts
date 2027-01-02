import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CHOICES, TURNS, keptTurning } from '../web/src/turning.js';
import { TurnPicker, turnName, turnWord } from '../web/src/Turnings.js';

/*
 * Owner 12-13: the person picks how pages turn: one row of the settings opens its page, where the four are named and two
 * sample cards turn under the finger with the one picked; a tap takes it at once; it is kept on the account (signed out:
 * on the device); the words follow the talk's language.
 */
describe('the turn, kept on the account', () => {
  it('the server knows the same four as the app', () => {
    const src = readFileSync(new URL('../src/account/profile.ts', import.meta.url), 'utf8');
    expect(src).toContain(`const TURNS = [${TURNS.map((t) => `'${t}'`).join(', ')}];`);
  });
  it('the account\'s turn is the one shown once signed in; with none there, the device\'s', () => {
    expect(keptTurning('push', 'fade')).toBe('push');
    expect(keptTurning(null, 'fade')).toBe('fade');
    expect(keptTurning(undefined, null)).toBe('push');
    expect(keptTurning('cut', 'cover')).toBe('push');
    // A cube kept on the account before reads as paper: the cube is the pill's alone (owner 2026-12-20); the device's pick shows over it.
    expect(keptTurning('cube', 'fade')).toBe('fade');
  });
});

describe('the row and its page', () => {
  const profile = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  // Owner 12-13: the tiles moving in the middle of the profile were too much; the turn has its own page, as Look & Tone.
  it('is one row in the settings that opens the turn\'s page, with no tiles in it', () => {
    expect(profile).toMatch(/<Row label=\{turnWord\(p\.ko\)\} value=\{turnName\(p\.turning, p\.ko\)\} chevron onClick=\{\(\) => setPage\('turn'\)\} \/>/);
    expect(profile).not.toMatch(/<Turnings /);
    expect(css).not.toMatch(/\.turnings/);
    expect(css).not.toMatch(/animation-iteration-count: infinite;[^}]*\}\s*\.turnings/);
  });
  it('the page shows push, paper and fade by name and the two ways, the chosen ones checked, and no sentence about them', () => {
    const html = renderToStaticMarkup(createElement(TurnPicker, { on: 'cube', ko: true, onPick: () => undefined, way: 'down', onWay: () => undefined }));
    expect(html.match(/role="radio"/g)).toHaveLength(5);
    // A cube kept from before is shown as push, the turn it plays.
    // P1-1 (audit 12-21): English on a Korean phone too.
    expect(html).toMatch(/aria-checked="true" data-turn="push">Push</);
    expect(html).toMatch(/aria-checked="true" data-way="down">Up and down</);
    expect(html.replace(/<[^>]+>/g, '')).toBe('PushPaperFadeAcrossUp and down');
    expect(html).toContain('class="turn-sample"');
    expect(html.match(/class="turn-card"/g)).toHaveLength(2);
  });
  it('its word and names are the app\'s English, whatever the talk speaks (P1-1)', () => {
    expect(turnWord(true)).toBe('Page turn');
    expect(turnName('paper', true)).toBe('Paper');
    expect(turnWord(false)).toBe('Page turn');
    expect(CHOICES.map((t) => turnName(t, false))).toEqual(['Push', 'Paper', 'Fade']);
  });
  it('a pick plays at once, is kept on this device and, signed in, on the account', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/localStorage\.setItem\(TURNING_KEY, t\); setPageTurn\(t\);\n\s+if \(me\?\.person\) void api\.turn\(t\)/);
  });
});
