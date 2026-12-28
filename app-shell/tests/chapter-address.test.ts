import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pagesOf } from '../src/page/bundle.js';
import { chaptersOf } from '../src/page/chapters.js';
import { alongTiffin } from '../web/src/mine-open.js';
import { d1 } from './d1.js';

/*
 * A chapter opened by its own address (QA audit 12-23: 05 of 18, reloaded, had no work before it and led on to 09). The feed
 * brings twelve chapters a tiffin; its own list brings them all, and Focus goes along that one once it is in.
 */
const id = (i: number): string => `pg_c${String(i).padStart(2, '0')}`;

describe('a chapter opened by its address', () => {
  it('has the chapters before and after it beside it, which the feed alone does not bring', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@example.com', 'A', 1)").run();
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'p1', 'case', 'Case', 1, 1)").run();
    for (let i = 1; i <= 18; i++) raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES (?, 'tr_1', 'p1', ?, ?, ?)").run(id(i), `Chapter ${i}`, i * 10, i * 10);
    expect((await pagesOf(db, 'p1', '')).map((p) => p.id)).not.toContain(id(5));
    const { chapters } = (await chaptersOf(db, 'tr_1', 'p1', ''))!;
    const f = alongTiffin<{ id: string }, { line: string | { id: string }[]; id: string; mine?: boolean }>({ line: 'uploads', id: id(5) }, chapters), line = f.line as { id: string }[], at = line.findIndex((c) => c.id === id(5));
    expect([line[at - 1]!.id, line[at + 1]!.id, line.length, f.mine]).toEqual([id(4), id(6), 18, true]);
  });
  it('leaves alone a work of the Lounge, one already along its chapters, and one they do not hold', () => {
    const chapters = [{ id: id(1) }, { id: id(2) }];
    for (const f of [{ line: 'lounge', id: id(1) }, { line: chapters, id: id(1), mine: true }, { line: 'uploads', id: 'pg_gone' }]) expect(alongTiffin(f, chapters)).toBe(f);
  });
  it('is asked of every tiffin that comes in while Focus is open', () => {
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/chaptersIn\(tr\)\.then\(\(s\) => \{[^\n]*if \(live\) \{ setWhole\(s\); setFocused\(\(f\) => f && alongTiffin/);
  });
});
