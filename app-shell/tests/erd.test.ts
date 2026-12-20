import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { d1 } from './d1.js';

/*
 * docs/ERD.md is tiffin's canonical ERD (Campsite #338: the picture is checked against CREATE TABLE). Its Tables
 * section names every table the migrations make, each with exactly its columns in order.
 */
describe('the canonical ERD', () => {
  it('lists every table and every column the migrations make, and nothing else', () => {
    const { raw } = d1();
    const real = Object.fromEntries((raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[])
      .map(({ name }) => [name, (raw.prepare(`PRAGMA table_info(${name})`).all() as { name: string }[]).map((c) => c.name)]));
    const doc = readFileSync(new URL('../../docs/ERD.md', import.meta.url), 'utf8');
    const tables = doc.slice(doc.indexOf('## Tables'), doc.indexOf('\n## ', doc.indexOf('## Tables') + 1));
    const listed = Object.fromEntries([...tables.matchAll(/^\| `([a-z_]+)` \| ((?:`[a-z0-9_]+`(?:, )?)+) \|/gm)].map((m) => [m[1]!, [...m[2]!.matchAll(/`([a-z0-9_]+)`/g)].map((c) => c[1]!)]));
    expect(listed).toEqual(real);
  });
});
