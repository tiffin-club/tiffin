import { describe, expect, it } from 'vitest';
import { briefPage } from '../src/make/brief.js';
import { CONTRACTS, dataFaults, shapeFaults } from '../src/track/character.js';

/* Blocks (owner 12-09): a brief is more than a list. A subject whose sources carry a fixture, a table or numbers gets
 * the module for it. A block is data the sources gave, never a slot: no data, no block. */
const SOURCES = [{ kind: 'feed', url: 'https://news.club.example/rss', gives: ['headlines'] }] as never;
const NOW = Date.parse('2026-12-09T12:00:00Z');
const item = (n: number) => ({ title: `Seoul beat Ulsan ${n}`, why: 'It decides who leads at the winter break.', source: 'https://news.club.example/a/' + n, at: '2026-12-08', area: 'Results', weight: 3 - (n % 3) });
const BASE = { asOf: '2026-12-09', lede: 'Seoul beat Ulsan 2–1 and went top', context: 'A late penalty decided it.', since: 'first', parts: ['Fixtures', 'Results', 'Table'], items: [item(1), item(2), item(3)] };
const MATCH = { type: 'hero_match', home: 'FC Seoul', away: 'Ulsan HD', competition: 'K League 1', status: 'final', score: { home: 2, away: 1 }, at: '2026-12-08', source: 'https://news.club.example/a/1' };
const TABLE = { type: 'standings_mini', title: 'K League 1', rows: [['FC Seoul', 38, 71], ['Ulsan HD', 38, 69], ['Jeonbuk', 38, 66], ['Pohang', 38, 60]].map(([name, played, points], i) => ({ name, played, points, mine: i === 0 })), source: 'https://news.club.example/table' };
const METRICS = { type: 'metric_strip', metrics: [{ label: 'Goals', value: '61', delta: '+3' }, { label: 'Clean sheets', value: '14' }], source: 'https://news.club.example/stats' };
const at = (data: object) => dataFaults('tracking', data, SOURCES, NOW).map((f) => `${f.code} ${f.at}`);

describe('blocks in a tracking brief’s data', () => {
  it('are optional: a brief with none holds as it did', () => {
    expect(at(BASE)).toEqual([]);
    expect(at({ ...BASE, blocks: [] })).toEqual([]);
  });
  it('take a match, a small table and a strip of numbers, each from an agreed source', () => {
    expect(at({ ...BASE, blocks: [MATCH, TABLE, METRICS] })).toEqual([]);
  });
  it('are sent back where they are not what they say they are', () => {
    expect(at({ ...BASE, blocks: [{ ...MATCH, type: 'banner' }] })).toEqual(['SHALLOW blocks.0.type']);
    expect(at({ ...BASE, blocks: [{ ...MATCH, source: 'https://elsewhere.example/x' }] })).toEqual(['UNSOURCED blocks.0.source']);
    expect(at({ ...BASE, blocks: [{ ...MATCH, score: undefined }] })).toEqual(['SHALLOW blocks.0.score']);
    expect(at({ ...BASE, blocks: [{ ...TABLE, rows: TABLE.rows.slice(0, 3) }] })).toEqual(['SHALLOW blocks.0.rows']);
    expect(at({ ...BASE, blocks: [{ ...METRICS, metrics: [{ label: 'Goals', value: '61' }] }] })).toEqual(['SHALLOW blocks.0.metrics']);
    expect(at({ ...BASE, blocks: [MATCH, TABLE, METRICS, MATCH, MATCH] })).toEqual(['SHALLOW blocks']);
  });
  it('are told to the maker with the shape of the data', () => {
    expect(CONTRACTS.tracking.data).toContain('"blocks"');
  });
  it('do not trip the shape of the page: blocks of different types sit in one list, and a day with none says []', () => {
    expect(shapeFaults({ ...BASE, blocks: [MATCH, TABLE] }, { ...BASE, blocks: [METRICS] })).toEqual([]);
    expect(shapeFaults({ ...BASE, blocks: [MATCH] }, { ...BASE, blocks: [] })).toEqual([]);
  });
});

describe('briefPage draws the blocks', () => {
  const html = briefPage('FC Seoul', 'en');
  it('with a module for each type, from the data’s words only', () => {
    for (const t of ['hero_match', 'standings_mini', 'metric_strip']) expect(html).toContain(t);
    expect(html).toContain('data.blocks');
  });
  it('keeps a score behind a tap until the reader asks for it', () => {
    expect(html).toMatch(/class="[^"]*veil|'veil/);
    expect(html).toContain('aria-pressed');
  });
});
