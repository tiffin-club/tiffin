import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { curatorOf } from '../src/store/curator.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';

/*
 * Owner 12-18 (VC Lounge D5): a store tiffin, and every fork of it, carries its curator's mark by shape: their face at the
 * page's foot. As under a comment, only a first name and their picture leave the server.
 */
describe('the curator\'s mark', () => {
  it('names the curator by first name and picture only', () => {
    expect(curatorOf('Kiwon Choi', 'https://lh3.googleusercontent.com/a/x')).toEqual({ by: { name: 'Kiwon', picture: 'https://lh3.googleusercontent.com/a/x' } });
    expect(curatorOf('', '')).toEqual({});
    expect(curatorOf(null, null)).toEqual({});
  });

  it('is on every page of a store tiffin in the Lounge, and on its forks in Mine', async () => {
    const { db, raw } = d1();
    raw.exec(`INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_k', 'k@example.com', 'Kiwon Choi', 'https://lh3.googleusercontent.com/a/x', 1)`);
    raw.exec(`INSERT INTO tiffins (id, origin, name, made_by, data, made_at) VALUES ('mejuri-com', 'https://www.mejuri.com', 'Mejuri', 'g_k', '{"host":"www.mejuri.com","mark":"Mejuri","pieces":["Ring","Necklace"]}', 1)`);
    const r = await stores(new Request('https://staging.tiffin.club/api/feed?tab=lounge'), { DB: db } as never, []);
    const pages = ((await r!.json()) as { pages: { id: string; by?: unknown }[] }).pages;
    expect(pages.map((p) => [p.id, p.by])).toEqual(['t-mejuri-com', 't-mejuri-com.1', 't-mejuri-com.2'].map((id) => [id, { name: 'Kiwon', picture: 'https://lh3.googleusercontent.com/a/x' }]));
    const fork = readFileSync(new URL('../src/store/fork.ts', import.meta.url), 'utf8');
    expect(fork).toMatch(/LEFT JOIN tiffins t ON t\.id = f\.tiffin_id LEFT JOIN people c ON c\.id = t\.made_by/);
    expect(fork).toMatch(/\.\.\.cover\(0\), \.\.\.by \}/);
  });

  it('is a face at the foot, named for a screen reader, that stays with the names (nothing steps them back, owner 12-19)', () => {
    const rail = readFileSync(new URL('../web/src/Rail.tsx', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(rail).toMatch(/\{p\.by && <i className="by" role="img" aria-label=\{`Curated by \$\{p\.by\.name\}`\}/);
    expect(css).toMatch(/\.info \.from \.by \{[^}]*border-radius: 50%/);
    expect(css).not.toMatch(/data-calm/);
  });
});
