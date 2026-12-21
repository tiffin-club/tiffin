import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judgeLounge, judgePrivate } from './signed-out.mjs';

test('the Lounge signed out: plays, Lounge lit, nothing locked', () => {
  assert.deepEqual(judgeLounge({ shut: null, lit: 'Lounge', playing: true, signIns: 0 }), []);
  assert.equal(judgeLounge({ shut: 'private', lit: 'Lounge', playing: false, signIns: 1 }).length, 3);
});

test("a private page's link signed out: its own card, no tab lit, nothing behind, one sign-in", () => {
  assert.deepEqual(judgePrivate({ shut: 'private', lit: null, behind: false, signIns: 1 }), []);
  // The screen of 12-21: the Lounge tab lit and the Lounge blurred behind the lock.
  assert.deepEqual(judgePrivate({ shut: 'private', lit: 'Lounge', behind: true, signIns: 1 }), ['the Lounge tab is lit over it', 'a Lounge page shows behind it']);
});
