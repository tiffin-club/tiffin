import assert from 'node:assert/strict';
import test from 'node:test';
import { median, table } from './speed.mjs';
test('the middle of what was timed', () => { assert.equal(median([9, 1, 5]), 5); assert.equal(median([1, 3]), 2); assert.equal(median([]), null); });
test('each thing done is held against the same in the other build', () => {
  const row = (name, step, g) => ({ name, step, p: g / 2, g, s: 0, d: 1 }), [a, b] = table([row('was', 'open', 100), row('was', 'open', 300), row('now', 'open', 40), row('now', 'back', 20)]);
  assert.deepEqual([a.by.was.g, a.by.was.worst, a.by.now.g, b.by.was.n, b.by.now.g], [200, 300, 40, 0, 20]);
});
