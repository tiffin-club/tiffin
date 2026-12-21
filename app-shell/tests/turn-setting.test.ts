import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { profile } from '../src/account/profile.js';
import { CHOICES, TURNS, keptTurning } from '../web/src/turning.js';
import { TurnPicker, turnName, turnWord } from '../web/src/Turnings.js';
import { d1 } from './d1.js';

/*
 * Owner 12-13: the person picks how pages turn: one row of the settings opens its page, where the four are named and two
 * sample cards turn under the finger with the one picked; a tap takes it at once; it is kept on the account (signed out:
 * on the device); the words follow the talk's language.
 */
const ORIGIN = 'https://staging.tiffin.club';
async function person() {
  const { db } = d1();
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
  const go = async (path: string, body?: unknown): Promise<Response> => {
    const req = new Request(ORIGIN + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const r = (await account(req, env)) ?? (await profile(req, env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me'); await go('/auth/test', {}); await go('/api/age', { year: 1990 }); await go('/api/join', {});
  const turn = async () => ((await (await go('/api/me')).json()) as { person: { turn: string | null } }).person.turn;
  return { go, turn };
}

describe('the turn, kept on the account', () => {
  it('starts unchosen, keeps one of the four, and refuses anything else, a cover or a cut too', async () => {
    const { go, turn } = await person();
    expect(await turn()).toBeNull();
    expect((await go('/api/turn', { turn: 'cube' })).status).toBe(200);
    expect(await turn()).toBe('cube');
    expect((await go('/api/turn', { turn: 'spin' })).status).toBe(400);
    expect((await go('/api/turn', { turn: 'cover' })).status).toBe(400);
    expect((await go('/api/turn', { turn: 'cut' })).status).toBe(400);
    expect(await turn()).toBe('cube');
  });
  it('the server knows the same four as the app', () => {
    const src = readFileSync(new URL('../src/account/profile.ts', import.meta.url), 'utf8');
    expect(src).toContain(`const TURNS = [${TURNS.map((t) => `'${t}'`).join(', ')}];`);
  });
  it('the account\'s turn is the one shown once signed in; with none there, the device\'s', () => {
    expect(keptTurning('push', 'fade')).toBe('push');
    expect(keptTurning(null, 'fade')).toBe('fade');
    expect(keptTurning(undefined, null)).toBe('paper');
    expect(keptTurning('cut', 'cover')).toBe('paper');
    // A cube kept on the account before reads as paper: the cube is the pill's alone (owner 2026-12-20); the device's pick shows over it.
    expect(keptTurning('cube', 'fade')).toBe('fade');
  });
});

describe('the row and its page', () => {
  const profile = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  // Owner 12-13: the tiles moving in the middle of the profile were too much; the turn has its own page, as Look & Tone.
  it('is one row in the settings that opens the turn\'s page, with no tiles in it', () => {
    expect(profile).toMatch(/<Row label=\{turnWord\(p\.ko\)\} value=\{turnName\(p\.turning, p\.ko\)\} onClick=\{\(\) => setPage\('turn'\)\} \/>/);
    expect(profile).not.toMatch(/<Turnings /);
    expect(css).not.toMatch(/\.turnings/);
    expect(css).not.toMatch(/animation-iteration-count: infinite;[^}]*\}\s*\.turnings/);
  });
  it('the page shows paper, push and fade by name and the two ways, the chosen ones checked, and no sentence about them', () => {
    const html = renderToStaticMarkup(createElement(TurnPicker, { on: 'cube', ko: true, onPick: () => undefined, way: 'down', onWay: () => undefined }));
    expect(html.match(/role="radio"/g)).toHaveLength(5);
    // A cube kept from before is shown as paper, the turn it plays.
    // P1-1 (audit 12-21): English on a Korean phone too.
    expect(html).toMatch(/aria-checked="true" data-turn="paper">Paper</);
    expect(html).toMatch(/aria-checked="true" data-way="down">Up and down</);
    expect(html.replace(/<[^>]+>/g, '')).toBe('PaperPushFadeAcrossUp and down');
    expect(html).toContain('class="turn-sample"');
    expect(html.match(/class="turn-card"/g)).toHaveLength(2);
  });
  it('its word and names are the app\'s English, whatever the talk speaks (P1-1)', () => {
    expect(turnWord(true)).toBe('Page turn');
    expect(turnName('paper', true)).toBe('Paper');
    expect(turnWord(false)).toBe('Page turn');
    expect(CHOICES.map((t) => turnName(t, false))).toEqual(['Paper', 'Push', 'Fade']);
  });
  it('a pick plays at once, is kept on this device and, signed in, on the account', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/localStorage\.setItem\(TURNING_KEY, t\); setPageTurn\(t\);\n\s+if \(me\?\.person\) void api\.turn\(t\)/);
  });
});
