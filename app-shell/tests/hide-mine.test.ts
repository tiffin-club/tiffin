import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ownerView } from '../web/src/madeby.js';
import { hiddenOf } from '../src/page/chapters.js';
import { d1 } from './d1.js';

// Hide from Mine (owner 12-21, D3): out of Mine alone, back with one tap from More.
describe('hide from Mine', () => {
  it('tells More its owner hid it', () => {
    expect(ownerView({ ok: true, own: { title: 'a', hidden: true } }, null)).toEqual({ made: null, hidden: true });
    expect(ownerView({ ok: true, own: { title: 'a' } }, null)).toEqual({ made: null });
    expect(ownerView({ ok: true }, null)).toBeNull();
  });
  it('keeps hiding out of Mine alone, in its own column', () => {
    const sql = readFileSync(new URL('../migrations/0056_mine_hidden.sql', import.meta.url), 'utf8');
    expect(sql).toMatch(/ALTER TABLE pages ADD COLUMN mine_hidden_at INTEGER/);
    const chapters = readFileSync(new URL('../src/page/chapters.ts', import.meta.url), 'utf8');
    expect(chapters).toMatch(/p\.mine_hidden_at IS NULL OR t\.person_id != \?1/);
  });
});

// D3 (owner 12-21, approved review): what is hidden from Mine is listed in Profile → Hidden, and comes back from there.
describe('Profile → Hidden', () => {
  it("lists the person's own pages hidden from Mine, newest hidden first, and nothing deleted, someone else's, or left behind by a remake", async () => {
    const { db, raw } = d1();
    for (const p of ['g_1', 'g_2']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 1)").run(p, p + '@x.example', p);
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_1', 'k', 'Tides', 1, 1)").run();
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_2', 'g_2', 'k', 'Theirs', 1, 1)").run();
    const page = (id: string, tr: string, by: string, set: string) => {
      raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, cover, made_at, updated_at) VALUES (?, ?, ?, ?, '#123456', ?, 1, 1)").run(id, tr, by, id, id === 'pg_b' ? 'tiffin-front.jpg' : null);
      if (set) raw.prepare(`UPDATE pages SET ${set} WHERE id = ?`).run(id);
    };
    page('pg_a', 'tr_1', 'g_1', 'mine_hidden_at = 10');
    page('pg_b', 'tr_1', 'g_1', 'mine_hidden_at = 20');
    page('pg_shown', 'tr_1', 'g_1', '');
    page('pg_gone', 'tr_1', 'g_1', 'mine_hidden_at = 30, deleted_at = 31');
    page('pg_remade', 'tr_1', 'g_1', 'hidden_at = 40');
    page('pg_theirs', 'tr_2', 'g_2', 'mine_hidden_at = 50');
    expect(await hiddenOf(db, 'g_1', '')).toEqual([
      { id: 'pg_b', title: 'pg_b', tiffin: 'Tides', color: '#123456', cover: '/play/pg_b/assets/tiffin-front.jpg' },
      { id: 'pg_a', title: 'pg_a', tiffin: 'Tides', color: '#123456' },
    ]);
  });
  it('is a row of the Settings under My Tiffins, each page with one button that shows it in Mine again, and Mine fetched again after', () => {
    const tsx = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
    expect(tsx).toMatch(/label="Hidden" chevron onClick=\{\(\) => setPage\('hidden'\)\}/);
    expect(tsx).toMatch(/\{page === 'hidden' && <Hidden onShown=\{p\.onMineChanged\} \/>\}/);
    const hidden = readFileSync(new URL('../web/src/Hidden.tsx', import.meta.url), 'utf8');
    expect(hidden).toMatch(/api\.hidePage\(h\.id, false\)/);
    expect(hidden).toMatch(/aria-label=\{`Show \$\{h\.title\} in Mine`\}/);
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/onMineChanged=\{\(\) => void mineTiffins\(\)\.then\(setCovers\)\}/);
  });
});
