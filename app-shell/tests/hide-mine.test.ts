import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ownerView } from '../web/src/madeby.js';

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
