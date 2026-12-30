import { describe, expect, it } from 'vitest';
import { forgetPerson } from '../src/account/forget.js';
import { erasePage } from '../src/page/bundle.js';
import { record, type Next } from '../src/page/versions.js';
import { ROOM, capabilitiesOf } from '../src/room/limits.js';
import { d1 } from './d1.js';

/*
 * A room (CONTEXT.md, Room; docs/ROOMS-AND-LIMITS.md), its first step: what is kept of one, and the numbers it is held to.
 * Nothing opens a room yet, so every page plays as it did.
 */
const base = () => {
  const { db, raw } = d1();
  for (const p of ['g_1', 'g_2']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ? || '@x.example', 'A', '', 1)").run(p, p);
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_' || ?, ?, 't', 'T', 1, 1)").run(p, p);
    raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, origin, place) VALUES ('pg_' || ?, 'tr_' || ?, ?, 'T', '#000', 1, 1, 'app', '')").run(p, p, p);
    raw.prepare("INSERT INTO rooms (id, page_id, version, person_id, people, opened_at, until) VALUES ('rm_' || ?, 'pg_' || ?, 1, ?, 4, 1, 2)").run(p, p, p);
  }
  const rooms = (): unknown[] => (raw.prepare('SELECT id FROM rooms ORDER BY id').all() as { id: string }[]).map((r) => r.id);
  return { db, raw, rooms };
};
const r2 = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined } as unknown as R2Bucket;
const next = (html: string): Next => ({ title: 'T', subtitle: null, cover: null, color: '#000', html, sent: null, data: null, files: {}, by: 'person', via: 'http', message: null });

describe('what a version says it can do', () => {
  it('is a list of names tiffin knows, and nothing for a page that says none', () => {
    expect(capabilitiesOf('["room"]')).toEqual(['room']);
    expect(capabilitiesOf('["room","room","teleport",7]')).toEqual(['room']);
    for (const none of [null, '', '[]', '{}', '"room"', 'null', 'room', '["ROOM"]']) expect(capabilitiesOf(none), String(none)).toEqual([]);
  });

  it('is kept with that version alone: the one before it still plays by itself, under the same page and link', async () => {
    const { db, raw } = base();
    await record(db, 'pg_g_1', next('a'));
    await record(db, 'pg_g_1', next('b'));
    const page = (): unknown => raw.prepare("SELECT id, link_gen, remixed_from FROM pages WHERE id = 'pg_g_1'").get(), was = page();
    raw.prepare("UPDATE page_versions SET capabilities = '[\"room\"]' WHERE page_id = 'pg_g_1' AND version = 2").run();
    const kept = raw.prepare("SELECT capabilities FROM page_versions WHERE page_id = 'pg_g_1' ORDER BY version").all() as { capabilities: string | null }[];
    expect(kept.map((v) => capabilitiesOf(v.capabilities))).toEqual([[], ['room']]);
    expect(page()).toEqual(was);
  });
});

describe('what is kept of a room', () => {
  it('goes with its page, with the account it counted on, and with its page\'s maker', async () => {
    const { db, raw, rooms } = base();
    raw.prepare("INSERT INTO rooms (id, page_id, version, person_id, people, opened_at, until) VALUES ('rm_x', 'pg_g_2', 1, 'g_1', 4, 1, 2)").run();
    await erasePage({ DB: db, R2: r2 }, 'g_1', 'pg_g_1');
    expect(rooms()).toEqual(['rm_g_2', 'rm_x']);
    await forgetPerson({ DB: db }, 'g_1');
    expect(rooms()).toEqual(['rm_g_2']);
    raw.prepare("UPDATE rooms SET person_id = 'g_1'").run();
    await forgetPerson({ DB: db, R2: r2 }, 'g_2');
    expect(rooms()).toEqual([]);
  });

  it('names no player and holds nothing that was said in it', () => {
    const { raw } = base();
    expect((raw.prepare('PRAGMA table_info(rooms)').all() as { name: string }[]).map((c) => c.name)).toEqual(['id', 'page_id', 'version', 'person_id', 'people', 'opened_at', 'until', 'closed_at']);
  });
});

describe('the numbers a room is held to', () => {
  it('fit in one another: every room that may be open, held to its whole life, is inside the day, and the day inside the month', () => {
    expect(ROOM.idle_ms).toBeLessThan(ROOM.life_ms);
    expect(ROOM.token_ms).toBeLessThan(ROOM.idle_ms);
    expect(ROOM.open * ROOM.life_ms / 60_000).toBeLessThanOrEqual(ROOM.minutes_day);
    expect(ROOM.minutes_day).toBeLessThan(ROOM.minutes_month);
    expect(ROOM.frames_burst).toBeGreaterThanOrEqual(ROOM.frames_s);
  });
});
