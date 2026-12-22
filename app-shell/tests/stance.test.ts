import { describe, expect, it } from 'vitest';
import { expertPart, giveStance, stanceOf, stancesOf } from '../src/track/stance.js';
import { KEEP } from '../src/keep/keeper.js';
import { TALK } from '../src/model/talk.js';
import { d1 } from './d1.js';

async function tiffins() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'A', 1)").run();
  for (const [id, subject] of [['tr_a', 'Watches'], ['tr_b', 'Ramen nights']] as const) raw.prepare('INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, ?, ?, ?, 1, 1)').run(id, 'p1', subject.toLowerCase(), subject);
  return db;
}

describe('a tiffin\'s stance: one expert line, kept on the tiffin, read as material by every call that speaks for it', () => {
  it('is the first one given, and a later one never replaces it', async () => {
    const db = await tiffins();
    expect(await stanceOf(db, 'tr_a')).toBeNull();
    await giveStance(db, 'tr_a', 'a watch-market analyst');
    await giveStance(db, 'tr_a', 'a jeweller');
    expect(await stanceOf(db, 'tr_a')).toBe('a watch-market analyst');
    await giveStance(db, 'tr_b', '   ');
    expect(await stanceOf(db, 'tr_b')).toBeNull();
  });
  it('goes to the keeper as "expert" and to the talk as "stances" of the tiffins that have one, apart from instructions', async () => {
    const db = await tiffins();
    await giveStance(db, 'tr_a', 'a watch-market analyst');
    expect(expertPart(await stanceOf(db, 'tr_a'))).toEqual([{ name: 'expert', text: 'a watch-market analyst' }]);
    expect(expertPart(await stanceOf(db, 'tr_b'))).toEqual([]);
    expect(await stancesOf(db, 'p1', '')).toEqual([{ name: 'stances', text: 'Watches: a watch-market analyst' }]);
    for (const told of [KEEP, TALK]) expect(told).not.toContain('watch-market analyst');
    expect(KEEP).toMatch(/When the material has "expert", you keep this tiffin as that expert/);
    expect(TALK).toMatch(/Where the material has "stances"/);
  });
  it('is no part where no tiffin has one', async () => {
    expect(await stancesOf(await tiffins(), 'p1', '')).toEqual([]);
  });
});
