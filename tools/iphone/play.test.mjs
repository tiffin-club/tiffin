import assert from 'node:assert/strict';
import test from 'node:test';
import { frames, table } from './play.mjs';
test('frames: how many a second, the longest between two, and what is over 50 ms in all', () => {
  assert.deepEqual(frames([0, 16, 32, 132, 148]), { fps: 27, worst: 100, stuck: 50 });
  assert.deepEqual(frames([5]), { fps: 0, worst: 0, stuck: 0 }); assert.deepEqual(frames([]), { fps: 0, worst: 0, stuck: 0 });
});
test('each work is a line, and each way of opening it stands beside the others; one that failed is left out', () => {
  const r = (how, drew, kb) => ({ how, id: 'pg_a', drew, own: { fps: 60, worst: 20 }, open: { stuck: 9 }, down: 12, move: null, kb });
  const out = table([r('alone', 1000, 300), r('main', 3000, 900), r('main', 2000, 700), { how: 'main', id: 'pg_a', bad: 'x' }, { how: 'alone', id: 'pg_b', bad: 'x' }], ['pg_a', 'pg_b'], ['alone', 'main']);
  assert.match(out, /\| pg_a \| 1000 \/ 2500 \| 60 \/ 60 \| 20 \/ 20 \| 9 \/ 9 \| 12 \/ 12 \| - \/ - \| 300 \/ 800 \|/);
  assert.match(out, /\| pg_b \| - \/ - /);
});
