import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { judgeCalls, judgeLounge, judgePrivate, judgeSignIn, openEach, SIZES } from './signed-out.mjs';

test('the Lounge signed out: plays, Lounge lit, nothing locked', () => {
  assert.deepEqual(judgeLounge({ shut: null, lit: 'Lounge', playing: true, signIns: 0 }), []);
  assert.equal(judgeLounge({ shut: 'private', lit: 'Lounge', playing: false, signIns: 1 }).length, 3);
  // A Lounge with no work yet has none to play.
  assert.deepEqual(judgeLounge({ shut: null, lit: 'Lounge', playing: false, signIns: 0 }, 0), []);
});

test('the sign-in, first: one way in, one press past it, the app under it out of reach', () => {
  assert.deepEqual(judgeSignIn({ ways: 1, closes: true, under: true, over: 0 }), []);
  assert.equal(judgeSignIn({ ways: 0, closes: false, under: false, over: 12 }).length, 4);
});

test("a private page's link signed out: its own card, no tab lit, nothing behind, one sign-in", () => {
  assert.deepEqual(judgePrivate({ shut: 'private', lit: null, behind: false, signIns: 1 }), []);
  // The screen of 12-21: the Lounge tab lit and the Lounge blurred behind the lock.
  assert.deepEqual(judgePrivate({ shut: 'private', lit: 'Lounge', behind: true, signIns: 1 }), ['the Lounge tab is lit over it', 'a Lounge page shows behind it']);
});

test('the release runs the check signed out on a private page that is still there', async () => {
  const { readFileSync } = await import('node:fs');
  const wf = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
  const id = wf.match(/PRIVATE: (pg_[a-z0-9]+)/)?.[1];
  assert.ok(id, 'the step names a private page');
  // pg_2n204l3s6u4l4f5k08 was deleted on staging and answered as missing (12-21), so it judged nothing.
  assert.notEqual(id, 'pg_2n204l3s6u4l4f5k08');
  assert.match(wf, /node tools\/iphone\/signed-out\.mjs https:\/\/staging\.tiffin\.club --private "\$PRIVATE" --engine webkit/);
});

test('P0-3: a Lounge page\'s calls signed out answer no 4xx, at the audit\'s two sizes', () => {
  assert.deepEqual(judgeCalls([]), []);
  assert.deepEqual(judgeCalls([{ status: 401, method: 'GET', path: '/api/pages/pg_x/load' }]), ['401 GET /api/pages/pg_x/load']);
  assert.deepEqual(SIZES.map((s) => [s.width, s.height]), [[390, 844], [1440, 900]]);
});

test('the Lounge pages count only their own calls, not the private link\'s deliberate 403', () => {
  const src = readFileSync(new URL('./signed-out.mjs', import.meta.url), 'utf8');
  assert.match(src, /bad\.length = 0;\n\s*\}\n[^\n]*\n\s*await page\.close\(\);\n[^\n]*openEach\(ctx, base, ids/);
});

test('each Lounge page opens in a tab of its own; one that does not open is named, fails, and the rest are still opened', async () => {
  const log = [];
  const ctx = { newPage: async () => { const n = log.push([]) - 1; return {
    goto: async (u) => { log[n].push(u); if (u.endsWith('pg_b')) throw new Error('page.goto: Timeout 30000ms exceeded.\nCall log:'); },
    waitForTimeout: async () => {}, close: async () => { log[n].push('closed'); } }; } };
  assert.deepEqual(await openEach(ctx, 'https://x', ['pg_a', 'pg_b', 'pg_c']), ['pg_b did not open: page.goto: Timeout 30000ms exceeded.']);
  assert.deepEqual(log, [['https://x/?p=pg_a', 'closed'], ['https://x/?p=pg_b', 'closed'], ['https://x/?p=pg_c', 'closed']]);
});
