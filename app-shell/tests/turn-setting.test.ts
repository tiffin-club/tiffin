import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { profile } from '../src/account/profile.js';
import { TURNS, keptTurning } from '../web/src/turning.js';
import { Turnings, turnWord } from '../web/src/Turnings.js';
import { d1 } from './d1.js';

/*
 * Owner 12-13: the person picks how pages turn, in one row of the settings; each choice is a small tile playing its own
 * turn, with no words; a tap takes it at once; it is kept on the account (signed out: on the device); the row's word
 * follows the talk's language.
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
    expect(keptTurning('cube', 'fade')).toBe('cube');
    expect(keptTurning(null, 'fade')).toBe('fade');
    expect(keptTurning(undefined, null)).toBe('push');
    expect(keptTurning('cut', 'cover')).toBe('push');
  });
});

describe('the row', () => {
  it('four tiles that play their turn, named only to a screen reader, the chosen one checked', () => {
    const html = renderToStaticMarkup(createElement(Turnings, { on: 'cube', ko: true, onPick: () => undefined }));
    expect(html.match(/role="radio"/g)).toHaveLength(4);
    expect(html).toContain('aria-checked="true" aria-label="큐브" data-turn="cube"');
    // No visible words: each tile is two pages and nothing else.
    expect(html.replace(/<[^>]+>/g, '')).toBe('');
    for (const t of TURNS) expect(html).toContain(`data-turn="${t}"><i></i><i></i></button>`);
  });
  it('its word follows the talk', () => {
    expect(turnWord(true)).toBe('넘김');
    expect(turnWord(false)).toBe('Page turn');
  });
  it('every tile has its own turn, and holds still half way for less motion', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    for (const t of TURNS) expect(css).toMatch(new RegExp(`\\[data-turn='${t}'\\] i:nth-child`));
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.turnings i \{ animation-play-state: paused/);
  });
  it('a pick plays at once, is kept on this device and, signed in, on the account', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/localStorage\.setItem\(TURNING_KEY, t\); setPageTurn\(t\);\n\s+if \(me\?\.person\) void api\.turn\(t\)/);
  });
});
