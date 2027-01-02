import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetPerson } from '../src/account/forget.js';
import { erasePage } from '../src/page/bundle.js';
import { FREE_ROOMS, PACES, ROOM, STATE, capabilitiesOf, freeSoFar } from '../src/room/limits.js';
import { d1 } from './d1.js';
import { fakeClock, html, world } from './look-world.js';
import { pressKeep } from './press-keep.js';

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
    raw.prepare("INSERT INTO rooms (id, page_id, version, person_id, people, pace, purse, opened_at, until) VALUES ('rm_' || ?, 'pg_' || ?, 1, ?, 4, 'moving', 'free', 1, 2)").run(p, p, p);
  }
  const rooms = (): unknown[] => (raw.prepare('SELECT id FROM rooms ORDER BY id').all() as { id: string }[]).map((r) => r.id);
  return { db, raw, rooms };
};
const r2 = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined } as unknown as R2Bucket;

describe('what a version says it can do', () => {
  beforeEach(fakeClock);
  afterEach(() => { vi.useRealTimers(); });
  it('is a list of names tiffin knows, and nothing for a page that says none', () => {
    expect(capabilitiesOf('["room"]')).toEqual(['room']);
    expect(capabilitiesOf('["room","room","teleport",7]')).toEqual(['room']);
    for (const none of [null, '', '[]', '{}', '"room"', 'null', 'room', '["ROOM"]']) expect(capabilitiesOf(none), String(none)).toEqual([]);
  });

  it('comes with a change and moves nothing else: the link of v1 plays v2, and a spin-off of v1 is still that', async () => {
    const w = world({ phone: 1000, rest: 1000 }, { VAULT_SECRET: btoa('7'.repeat(32)) });
    const up = async (name: string, args: object): Promise<string> => { const { out } = await w.call(name, { subject: 'Tides', title: 'Tides', model: 'unknown', ...args }); await w.rest(); return out.content[0]!.text; };
    const first = await up('publish_page', { html: html('v1') }), id = /id: (pg_[a-z0-9]+)/.exec(first)![1]!, key = /[?&]k=([^\s&]+)/.exec(first)![1]!;
    const spin = /id: (pg_[a-z0-9]+)/.exec(await up('publish_page', { title: 'Shore', html: html('spin'), made_from: `${id}@1` }))![1]!;
    const link = async (): Promise<[number, string]> => { const r = await w.web(`/play/${id}?k=${encodeURIComponent(key)}`, {}, null); return [r.status, /<h1>(\w+)<\/h1>/.exec(await r.text())?.[1] ?? '']; };
    const kept = (): object[] => w.raw.prepare('SELECT id, link_gen, remixed_from, remixed_version FROM pages WHERE id IN (?, ?) ORDER BY id').all(id, spin).map((r) => ({ ...r })), was = kept();
    expect(was).toContainEqual({ id: spin, link_gen: 1, remixed_from: id, remixed_version: 1 });
    expect(await link()).toEqual([200, 'v1']);
    await up('update_page', { id, html: html('v2'), change_description: 'Play it together' }); await pressKeep(w.env, id); await w.rest();
    w.raw.prepare("UPDATE page_versions SET capabilities = '[\"room\"]' WHERE page_id = ? AND version = 2").run(id); // what publishing will write
    expect((w.raw.prepare('SELECT capabilities AS c FROM page_versions WHERE page_id = ? ORDER BY version').all(id) as { c: string | null }[]).map((v) => capabilitiesOf(v.c))).toEqual([[], ['room']]);
    expect([await link(), kept()]).toEqual([[200, 'v2'], was]);
  });
});

describe('what is kept of a room', () => {
  it('goes with its page, with the account it counted on, and with its page\'s maker', async () => {
    const { db, raw, rooms } = base();
    raw.prepare("INSERT INTO rooms (id, page_id, version, person_id, people, pace, purse, opened_at, until) VALUES ('rm_x', 'pg_g_2', 1, 'g_1', 4, 'turns', 'own', 1, 2)").run();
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
    expect((raw.prepare('PRAGMA table_info(rooms)').all() as { name: string }[]).map((c) => c.name)).toEqual(['id', 'page_id', 'version', 'person_id', 'people', 'pace', 'purse', 'opened_at', 'until', 'closed_at']);
  });
});

describe('the numbers a room is held to', () => {
  it('fit in one another', () => {
    expect(ROOM.idle_ms).toBeLessThan(FREE_ROOMS.life_ms);
    expect(FREE_ROOMS.life_ms).toBeLessThanOrEqual(ROOM.life_ms);
    expect(ROOM.token_ms).toBeLessThan(ROOM.idle_ms);
    expect(FREE_ROOMS.life_ms / 60_000).toBeLessThanOrEqual(FREE_ROOMS.minutes_day);
    expect(PACES.turns.frames_s).toBeLessThan(PACES.moving.frames_s);
    for (const p of Object.values(PACES)) expect(p.frames_burst).toBeGreaterThanOrEqual(p.frames_s);
  });

  it('end a room the moment its last player leaves, and one nobody came into before anybody could have played', () => {
    expect(ROOM.empty_ms).toBe(0);
    expect(ROOM.token_ms).toBeLessThanOrEqual(60_000); // the least a room is counted for
  });

  it('keep what is so of a player light, whatever the page is', () => {
    const { frames_s } = PACES.moving, beat = ROOM.bytes_s / frames_s;
    for (const p of Object.values(PACES)) expect(ROOM.bytes_s / p.frames_s).toBeLessThanOrEqual(ROOM.frame_bytes);
    // All of it at its widest still goes in one beat: whom it is for (a bit a seat), its length, its kind, a bit a number, and five bytes each.
    expect(ROOM.people).toBeLessThanOrEqual(8);
    expect(1 + 2 + 1 + STATE.numbers / 8 + STATE.numbers * 5).toBeLessThanOrEqual(beat);
    // Somebody far off is heard of again before their picture has to stop, and everybody is told all of it again within seconds.
    expect(STATE.far_beats).toBeLessThanOrEqual(STATE.behind_beats + STATE.guess_beats);
    expect(STATE.behind_beats).toBeGreaterThanOrEqual(2);
    expect(STATE.whole_beats).toBeGreaterThan(STATE.far_beats);
    expect(STATE.whole_beats / frames_s).toBeLessThanOrEqual(5);
  });

  it('let the shared minutes out day by day: a room on the first day, all of them on the last, and never more', () => {
    for (const [month, last] of [['2027-01', 31], ['2027-02', 28], ['2028-02', 29], ['2027-04', 30]] as const) {
      const by = Array.from({ length: last }, (_, i) => freeSoFar(Date.parse(`${month}-${String(i + 1).padStart(2, '0')}T23:59:59Z`)));
      expect(by[0]).toBeGreaterThanOrEqual(FREE_ROOMS.life_ms / 60_000);
      expect(by.at(-1)).toBe(FREE_ROOMS.minutes_month);
      expect(by).toEqual([...by].sort((a, b) => a - b));
    }
  });
});
