// The WebKit pass of the release took every iPhone class blank under the header for days and still said PASS (12-11):
// it measured overflow only. These are that release's SE capture (before #354) and the one after the fix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { blank } from './blank.mjs';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));

test('a capture with nothing under the header is blank', () => {
  assert.equal(blank(fixture('blank-se-dark.png')), true);
});

test('a capture with the page painted is not', () => {
  assert.equal(blank(fixture('painted-se-dark.png')), false);
});

// Release 51362688163 (12-23): the Lounge opened on a work's own title screen, and the Duo's captures were said to be blank.
test('a dark stage with one small title on it is not blank, on the widest screen too', () => {
  assert.equal(blank(fixture('title-duo-dark.png')), false);
});

/** A dark RGB PNG of the smallest class, `lit` saying which pixels are white. */
function capture(lit, w = 750, h = 1334) {
  const raw = Buffer.alloc((w * 3 + 1) * h, 15);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) if (lit(x, y)) raw.fill(240, y * (w * 3 + 1) + 1 + x * 3, y * (w * 3 + 1) + 4 + x * 3); }
  const part = (kind, data) => { const n = Buffer.alloc(4); n.writeUInt32BE(data.length); return Buffer.concat([n, Buffer.from(kind), data, Buffer.alloc(4)]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.alloc(8), part('IHDR', head), part('IDAT', deflateSync(raw)), part('IEND', Buffer.alloc(0))]);
}
test('a dark stage with only a spinner or a line on it is still blank', () => {
  assert.equal(blank(capture(() => false)), true);
  assert.equal(blank(capture((x, y) => { const r = Math.hypot(x - 375, y - 600); return r > 30 && r < 36; })), true);
  assert.equal(blank(capture((x, y) => y > 600 && y < 604 && x > 100 && x < 650)), true);
});

test('the release runs it on every WebKit capture', () => {
  const yml = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
  assert.match(yml, /node tiffin\/tools\/iphone\/blank\.mjs iphone\/webkit-light iphone\/webkit-dark iphone\/duo-webkit-light iphone\/duo-webkit-dark/);
});
