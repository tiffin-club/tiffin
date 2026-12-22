import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { can } from '../src/authz/judge.js';

// Security review 12-21, A1: one judge for who may do what to a page; routes move to it one PR at a time.
describe('the judge', () => {
  const mine = { made_by: 'pA', origin: 'upload' };
  it('lets the owner send their page to the Lounge, and nobody else', () => {
    expect(can({ kind: 'person', person: 'pA' }, 'lounge', mine)).toEqual({ ok: true });
    expect(can({ kind: 'person', person: 'pB' }, 'lounge', mine)).toEqual({ ok: false, error: 'NOT_YOURS', status: 403 });
    expect(can({ kind: 'visitor' }, 'lounge', mine)).toEqual({ ok: false, error: 'NOT_YOURS', status: 403 });
  });
  it('never sends a journal page to the Lounge, whoever asks', () => {
    expect(can({ kind: 'person', person: 'pA' }, 'lounge', { made_by: 'pA', origin: 'journal' })).toMatchObject({ ok: false, error: 'SQUIRREL_PRIVATE', status: 409 });
    expect(can({ kind: 'person', person: 'pB' }, 'lounge', { made_by: 'pA', origin: 'journal' })).toMatchObject({ error: 'SQUIRREL_PRIVATE' });
  });
  it('is what the Lounge route asks, with no check of its own left beside it', () => {
    const src = readFileSync(new URL('../src/page/bundle.ts', import.meta.url), 'utf8');
    const route = src.slice(src.indexOf("if (what === 'lounge' && method === 'POST') {"), src.indexOf("if (what === 'export' && method === 'GET')"));
    expect(route).toMatch(/can\(\{ kind: 'person', person: p\.id \}, 'lounge', row\)/);
    expect(route).not.toMatch(/made_by/);
    expect(src).not.toMatch(/what === 'lounge' \|\| what === 'share'/);
  });
});
