// The WebKit pass of the release took every iPhone class blank under the header for days and still said PASS (12-11):
// it measured overflow only. These are that release's SE capture (before #354) and the one after the fix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blank } from './blank.mjs';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));

test('a capture with nothing under the header is blank', () => {
  assert.equal(blank(fixture('blank-se-dark.png')), true);
});

test('a capture with the page painted is not', () => {
  assert.equal(blank(fixture('painted-se-dark.png')), false);
});

test('the release runs it on every WebKit capture', () => {
  const yml = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
  assert.match(yml, /node tiffin\/tools\/iphone\/blank\.mjs iphone\/webkit-light iphone\/webkit-dark iphone\/duo-webkit-light iphone\/duo-webkit-dark/);
});
