import assert from 'node:assert/strict';
import test from 'node:test';
import { median, swapped, table } from './speed.mjs';
test('the middle of what was timed', () => { assert.equal(median([9, 1, 5]), 5); assert.equal(median([1, 3]), 2); assert.equal(median([]), null); });
test('each thing done is held against the same in the other build', () => {
  const row = (name, step, g) => ({ name, step, p: g / 2, g, s: 0, d: 1 }), [a, b] = table([row('was', 'open', 100), row('was', 'open', 300), row('now', 'open', 40), row('now', 'back', 20)]);
  assert.deepEqual([a.by.was.g, a.by.was.worst, a.by.now.g, b.by.was.n, b.by.now.g], [200, 300, 40, 0, 20]);
});
test('a work of the host plays with the scripts of the build', () => {
  const page = (b) => `<head><script>store ${b}</script><script>(()=>{'<script>';say({tiffin:"ready"}) ${b}})()</script><script>lens ${b}</script><script>glass ${b}</script>`;
  assert.equal(swapped(page('old') + '<script>its own</script>', page('new')), page('new').replace('store new', 'store old') + '<script>its own</script>');
  assert.equal(swapped('<p>none</p>', page('new')), '<p>none</p>');
});
