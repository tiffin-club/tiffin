import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { draftOf, forgetDrafts, keepDraft, KEPT_MS, MANY, MOST } from '../web/src/draft.js';

/* What was written to have a work changed and not sent (web/src/draft.ts). In a browser: tests/draft.e2e.mjs. */
let disk: Map<string, string>, full: boolean;
const [A, B] = ['pg_aaaaaaaaaaaa', 'pg_bbbbbbbbbbbb'];
/** The app opened anew: only what is on the disk is left. */
const again = async (): Promise<typeof import('../web/src/draft.js')> => { vi.resetModules(); return import('../web/src/draft.js'); };
beforeEach(() => {
  disk = new Map(); full = false;
  vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('full'); disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); } });
  forgetDrafts();
});

describe('what was written and not sent', () => {
  it('is there when the app is opened anew, each with its own work', async () => {
    keepDraft(A, 'Make the sea warmer'); keepDraft(B, 'Bigger '); keepDraft(A, 'Make the sea colder');
    const m = await again(); expect([m.draftOf(A), m.draftOf(B), m.draftOf('pg_other')]).toEqual(['Make the sea colder', 'Bigger ', '']);
  });
  it('is gone once it is sent or taken out, and the others stay', async () => {
    keepDraft(A, 'one'); keepDraft(B, 'two'); keepDraft(A, '  ');
    const m = await again(); expect([m.draftOf(A), m.draftOf(B)]).toEqual(['', 'two']);
  });
  it('waits a week from when it was last written, of the last works only, and no longer than may be said', () => {
    keepDraft(A, 'one', 0); expect([draftOf(A, KEPT_MS - 1), draftOf(A, KEPT_MS)]).toEqual(['one', '']);
    for (let i = 0; i <= MANY; i++) keepDraft('pg_' + i, 'x'.repeat(MOST + 5), 10);
    expect([draftOf('pg_0', 10), draftOf('pg_' + MANY, 10).length]).toEqual(['', MOST]);
  });
  it('is there while the app is open where the device keeps nothing, and is nothing where something else stands in its place', () => {
    full = true; keepDraft(A, 'one'); expect(draftOf(A)).toBe('one');
    full = false; forgetDrafts(); for (const x of ['{', '7', '[7,["pg_aaaaaaaaaaaa"]]']) { disk.set('tiffin.drafts', x); expect(draftOf(A)).toBe(''); }
  });
  it('goes as they sign out and with their data', () => {
    keepDraft(A, 'one'); forgetDrafts(); expect([draftOf(A), disk.size]).toEqual(['', 0]);
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/onLogout=\{[^\n]*forgetDrafts\(\)/); expect(app).toMatch(/onDelete=\{[^\n]*forgetDrafts\(\)/);
  });
});
