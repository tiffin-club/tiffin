import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pagesOf } from '../src/page/bundle.js';
import { chaptersOf } from '../src/page/chapters.js';
import { world } from './squirrel-world.js';

/*
 * QA audit 12-23: Profile → Open journal fired /api/squirrel/journal (200) and asked the feeds again, and then nothing:
 * no Focus, no word. The handler put the page back through the Mine feed (wanted/loaded → shelfOfOpened), and that feed is
 * capped (60 tiffins, 120 pages), so when the journal's tiffin stood past the cap the page was not in `mine`; the shelf
 * picked was Lounge, the page was not in it, and Focus closed in the same breath. It now opens on the journal's own
 * chapters, asked by its tiffin (chaptersOf), as a cover in Mine does, and says so when the tiffin has no such page.
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');

describe('Profile → Open journal opens the journal in Focus', () => {
  it('opens on the journal tiffin\'s chapters, which hold the page past the Mine feed\'s cap', async () => {
    const w = await world();
    const a = (await (await w.go('/api/squirrel/journal', 'POST', {})).json()) as { page: string; tiffin: string };
    // Sixty-five newer tiffins: Mine's feed lists the newest 60 tiffins and 120 pages (src/page/bundle.ts), so the journal is not in it.
    const track = w.raw.prepare('INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, ?, ?, ?, ?, ?)');
    const page = w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES (?, ?, ?, 'Newer', ?, ?)");
    for (let i = 0; i < 65; i++) {
      track.run(`tr_n${i}`, w.person, `n${i}`, `Newer ${i}`, 9e12 + i, 9e12 + i);
      page.run(`pg_newer${String(i).padStart(4, '0')}`, `tr_n${i}`, w.person, 9e12 + i, 9e12 + i);
    }
    // Where the old handler looked: `mine.find(page)` is undefined → shelf 'lounge' → Focus closed by itself, no word.
    const mine = await pagesOf(w.db, w.person, '');
    expect(mine.some((p) => p.id === a.page)).toBe(false);
    // What the handler opens now: the journal tiffin's own chapters (chaptersOf), which hold the page.
    const whole = await chaptersOf(w.db, a.tiffin, w.person, '');
    expect(whole?.chapters.map((c) => c.id)).toContain(a.page);
    expect(whole?.chapters.every((c) => c.tr === a.tiffin)).toBe(true);
  });

  it('asks the journal for its page and its tiffin, and opens Focus on the chapters (not through the feed)', () => {
    expect(profile).toMatch(/p\.onJournal\(j\.page, j\.tiffin \?\? ''\)/);
    expect(profile).toMatch(/else p\.onSay\('That did not go through'\)/);
    expect(app).toMatch(/onJournal=\{\(id, tr\) => \{ setProfile\(false\); atHome\(\); void chaptersIn\(tr\)\.then\(\(s\) => \{ const found = s\?\.chapters\.find\(\(c\) => c\.id === id\); if \(!s \|\| !found\) \{ notify\(\{ title: 'That page is gone' \}\); return; \} setFocused\(\{ line: lineWith\(found, s\.chapters\), id, mine: true \}\); \}\);/);
    expect(app).not.toMatch(/onJournal=\{\(id\) => \{ setProfile\(false\); wanted\.current/);
  });

  it('a template remixed into Mine still opens through the feed, as before', () => {
    expect(profile).toMatch(/<Templates onRemixed=\{p\.onRemixed\} onSay=\{p\.onSay\} \/>/);
    expect(profile).toMatch(/onRemixed: \(page: string\) => void;/);
    expect(app).toMatch(/onRemixed=\{\(id\) => \{ setProfile\(false\); wanted\.current = shelfless\.current = id; setLoaded\(false\); setFresh\(\(f\) => f \+ 1\); \}\}/);
  });
});
