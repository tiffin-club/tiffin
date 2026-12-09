import { describe, expect, it } from 'vitest';
import { AFTER_TURNS, cueIn, googleOf, missionText, stageOf } from '../src/workspace/mission.js';
import { d1 } from './d1.js';
import { missionOpen, workspaceLater, type WorkspaceEnv } from '../src/workspace/workspace.js';
import { shownOf } from '../src/model/craft.js';
import { seal } from '../src/model/vault.js';

/*
 * Owner 12-09: connecting Google is the agent's first mission, once the model is connected. It is never asked for
 * straight away: the agent talks first, and only after three turns of talk says why connecting would help.
 */
describe('Google is the agent’s first mission, asked only after the talk has gone three turns', () => {
  it('is closed where it cannot be done, or is done, or the person said later', () => {
    expect(stageOf(false, 0, true)).toBe('closed');
    expect(stageOf(false, 9, true)).toBe('closed');
  });
  it('is warming up (not mentioned) through the first three turns of their talk, whatever they say', () => {
    for (let n = 0; n <= AFTER_TURNS; n++) expect(stageOf(true, n, true)).toBe('warming');
  });
  it('asks only after more than three turns AND a sign of their routine, schedule, subscriptions or bookings; talk alone is never enough', () => {
    expect(stageOf(true, AFTER_TURNS + 1, true)).toBe('ask');
    expect(stageOf(true, 20, false)).toBe('warming');
  });
  it('a sign is something they said about their week, plans, subscriptions or bookings, in English or Korean; small talk is not one', () => {
    expect(cueIn(['I love ramen', 'my week is packed, piano on tuesdays'])).toBe(true);
    expect(cueIn(['I have a flight to Jeju next month'])).toBe(true);
    expect(cueIn(['I read a newsletter about cameras every morning'])).toBe(true);
    expect(cueIn(['hotel reservation is a pain'])).toBe(true);
    expect(cueIn(['다음 주 일정이 너무 많아요'])).toBe(true);
    expect(cueIn(['매주 수요일에 피아노 가요'])).toBe(true);
    expect(cueIn(['예약해 둔 식당이 있어요'])).toBe(true);
    expect(cueIn(['I love ramen', 'the broth matters most', 'thanks'])).toBe(false);
    expect(cueIn([])).toBe(false);
  });
  it('warming up tells the model to keep Google out of the talk; asking tells it to give the reason first, then one line', () => {
    expect(missionText('warming', ['calendar'])).toMatch(/Do not mention/i);
    expect(missionText('ask', ['calendar', 'mail'])).toContain('⊞ calendar');
    expect(missionText('ask', ['calendar'])).not.toContain('⊞ mail');
    expect(missionText('closed', ['calendar'])).toBe('');
  });
  it('takes the ask off the end of a reply, and only a place the person can be asked about, and only when asking', () => {
    expect(googleOf('Your week looks full of piano. Reading your calendar I could line pages up with it.\n⊞ calendar', 'ask', ['calendar'])).toEqual({ text: 'Your week looks full of piano. Reading your calendar I could line pages up with it.', google: 'calendar' });
    expect(googleOf('Words.\n⊞ mail', 'ask', ['calendar'])).toEqual({ text: 'Words.' });
    expect(googleOf('Words.\n⊞ calendar', 'warming', ['calendar'])).toEqual({ text: 'Words.' });
    expect(googleOf('Words.\n⊞ calendar', 'closed', ['calendar'])).toEqual({ text: 'Words.' });
    expect(googleOf('Words ⊞ calendar in the middle.', 'ask', ['calendar'])).toEqual({ text: 'Words ⊞ calendar in the middle.' });
  });
});

describe('Google mission: the ask never flashes in words while a reply is written', () => {
  it('hides its line from the preview, as the other signs are', () => {
    expect(shownOf('Reading your calendar would help.\n⊞ calendar')).toBe('Reading your calendar would help.');
    expect(shownOf('Reading your calendar would help.\n⊞ cal')).toBe('Reading your calendar would help.');
  });
});

describe('Google mission: who is asked', () => {
  const env = (db: D1Database, more: Partial<WorkspaceEnv> = {}): WorkspaceEnv => ({ DB: db, APP_ORIGIN: 'https://x', VAULT_SECRET: btoa('0123456789abcdef0123456789abcdef'), GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b', ...more });
  it('is open for someone with Google possible and not connected; not once they said later; not where it cannot be done', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@b.c', 'A', '', 1)").run();
    expect(await missionOpen(env(db), 'p1')).toBe(true);
    expect(await missionOpen(env(db, { VAULT_SECRET: '' }), 'p1')).toBe(false);
    await workspaceLater(env(db), 'p1');
    expect(await missionOpen(env(db), 'p1')).toBe(false);
  });
  it('is not open once connected', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@b.c', 'A', '', 1)").run();
    const e = env(db);
    raw.prepare("INSERT INTO workspaces (person_id, email, scopes, refresh_enc, client, connected_at) VALUES ('p1', 'a@b.c', ?, ?, 'agent', 1)")
      .run(JSON.stringify(['https://www.googleapis.com/auth/calendar.events.readonly']), JSON.stringify(await seal(e, 'p1', 'google:refresh', 'r')));
    expect(await missionOpen(e, 'p1')).toBe(false);
  });
});
