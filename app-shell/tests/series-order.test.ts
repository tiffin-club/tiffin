import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pagesOf } from '../src/page/bundle.js';
import { lineOfMagazines, magazinesOf } from '../web/src/magazine.js';
import { d1 } from './d1.js';

/*
 * Review 12-23: opened by its own link, the first of a person's numbered series had its second as "Previous", and Next led
 * to another tiffin. Mine's list is newest first, and Focus went along it as it came.
 */
describe('a series in Mine is gone through first to latest', () => {
  it('01, 02, 03, then the tiffin added to before it', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'Kiwon', 1)").run();
    for (const t of ['old', 'case']) raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, 'p1', ?, ?, 1, 1)").run(`tr_${t}`, t, t);
    const page = raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES (?, ?, 'p1', ?, ?, ?)");
    for (const [id, tr, at] of [['pg_o1', 'tr_old', 10], ['pg_01', 'tr_case', 20], ['pg_02', 'tr_case', 30], ['pg_03', 'tr_case', 40]] as const) page.run(id, tr, id, at, at);
    const mine = await pagesOf(db, 'p1', '');
    expect(mine.map((p) => p.id)).toEqual(['pg_03', 'pg_02', 'pg_01', 'pg_o1']);
    expect(lineOfMagazines(magazinesOf(mine)).map((p) => p.id)).toEqual(['pg_01', 'pg_02', 'pg_03', 'pg_o1']);
  });
  it('the app goes along that line', () => {
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/id: 'uploads', label: 'Uploads', pages: lineOfMagazines\(magazinesOf\(mine\.filter/);
  });
});
