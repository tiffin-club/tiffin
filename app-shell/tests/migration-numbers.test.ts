import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * wrangler keeps a migration as applied by its file's name and runs them in the names' order. Two of one number, from two
 * PRs merged side by side, run in an order nobody chose. 0013, 0014 and 0017 came that way and touch different tables;
 * they are never renamed, as a new name would run them again on a database that has them.
 */
const BEFORE = ['0013', '0014', '0017'];

describe('the migrations', () => {
  const files = readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort();
  it('each have a number of their own, of four digits', () => {
    expect(files.filter((f) => !/^\d{4}_[a-z0-9_]+\.sql$/.test(f))).toEqual([]);
    const numbers = files.map((f) => f.slice(0, 4)), twice = [...new Set(numbers.filter((n, i) => numbers.indexOf(n) !== i))];
    expect(twice).toEqual(BEFORE);
  });
  it('take nothing away, so the version before still runs on the database after them: it serves part of the traffic during a release, and all of it after one goes back', () => {
    const takes = /\bdrop\s+(table|column)\b|\brename\s+(to|column)\b/i;
    expect(files.filter((f) => takes.test(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8').replace(/--.*$/gm, '')))).toEqual([]);
    expect([takes.test('ALTER TABLE pages DROP COLUMN sample'), takes.test('ALTER TABLE pages ADD COLUMN sample TEXT')]).toEqual([true, false]);
  });
  it('keep the names they were applied under', () => {
    expect(files.filter((f) => BEFORE.includes(f.slice(0, 4)))).toEqual(['0013_cache.sql', '0013_hermes.sql', '0014_page_seen.sql', '0014_talk.sql', '0017_app_paused.sql', '0017_latency.sql']);
  });
});
