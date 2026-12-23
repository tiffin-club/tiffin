import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pagesOf } from '../src/page/bundle.js';
import { chaptersOf } from '../src/page/chapters.js';
import { lineOfMagazines, magazinesOf } from '../web/src/magazine.js';
import { lineOfLinked } from '../web/src/mine-open.js';
import { d1 } from './d1.js';

/*
 * QA audit 12-23: reloading a chapter's own address (?p=pg_3s4j412w501k4m576p, 05 of 18) left "This work" with Previous
 * disabled and Next on 09 — chapters 06-08 skipped. Mine's feed is what the shelf's line is built from, and it keeps only
 * the newest 12 chapters of a tiffin; the page a link names also comes without its `made`, so it sorted before its own 01.
 * A work opened by its address now goes along its tiffin's chapters (chaptersOf), as one opened from its cover does.
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const id = (i: number): string => `pg_c${String(i).padStart(2, '0')}`;

describe('a chapter reloaded by its address goes along its tiffin in order', () => {
  it('Mine\'s feed keeps 12 chapters of a tiffin, so its line cannot hold all 18; the tiffin\'s own chapters can', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'Kiwon', 1)").run();
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_case', 'p1', 'case', '재무사례분석 1/8', 1, 1)").run();
    const page = raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES (?, 'tr_case', 'p1', ?, ?, ?)");
    for (let i = 1; i <= 18; i++) page.run(id(i), `0${i} · 챕터`, i * 10, i * 10);

    // The Mine feed's list: the newest 12 only (pagesOf PAGES_A_TIFFIN) — 05 is left out, and so is 06, 07, 08.
    const mine = await pagesOf(db, 'p1', '');
    expect(mine.map((p) => p.id)).toEqual(Array.from({ length: 12 }, (_, i) => id(18 - i)));
    const shelf = lineOfMagazines(magazinesOf(mine)).map((p) => p.id);
    expect(shelf).not.toContain(id(5));

    // The tiffin's chapters, as Mine's cover and the Chapters sheet ask for them: all 18, first to latest, each with `made`.
    const whole = await chaptersOf(db, 'tr_case', 'p1', '');
    expect(whole?.chapters.map((c) => c.id)).toEqual(Array.from({ length: 18 }, (_, i) => id(i + 1)));
    expect(whole!.chapters[4]).toMatchObject({ id: id(5), made: 50 });
  });

  it('swaps the shelf\'s capped line for the tiffin\'s chapters once they are in, and never for a work opened from a shelf', () => {
    const chapters = Array.from({ length: 18 }, (_, i) => ({ id: id(i + 1) }));
    const line = lineOfLinked({ line: 'uploads', id: id(5), linked: true }, chapters);
    expect(line?.map((c) => c.id)).toEqual(chapters.map((c) => c.id));
    // The chapter on stage has its neighbours back: 04 before, 06 after.
    const at = line!.findIndex((c) => c.id === id(5));
    expect([line![at - 1]!.id, line![at + 1]!.id]).toEqual([id(4), id(6)]);
    // Opened from a shelf (Lounge, Mine's shelves): its line is its own.
    expect(lineOfLinked({ line: 'uploads', id: id(5) }, chapters)).toBeNull();
    expect(lineOfLinked({ line: 'lounge', id: id(5) }, chapters)).toBeNull();
    // Already along the chapters, or a page not among them: nothing to swap.
    expect(lineOfLinked({ line: chapters, id: id(5), linked: true }, chapters)).toBeNull();
    expect(lineOfLinked({ line: 'uploads', id: 'pg_gone', linked: true }, chapters)).toBeNull();
  });

  it('the app opens an addressed page as linked, and the chapter load replaces its line with lineOfLinked', () => {
    expect(app).toMatch(/setFocused\(\{ line: shelf, id: want, mine: shelf !== 'lounge', linked: true \}\)/);
    expect(app).toMatch(/chaptersIn\(tr\)\.then\(\(s\) => \{[\s\S]{0,300}lineOfLinked\(f, s\.chapters\)/);
  });
});
