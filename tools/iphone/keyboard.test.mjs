// The line over a phone's keys: what tools/iphone/keyboard.mjs counts as right, and that the release runs it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aWork, CLASSES, judge, MODES, toTheLine } from './keyboard.mjs';

const box = (top, over = {}) => ({ top, bottom: top + 44, width: 44, height: 44, seen: true, ...over });
const calm = { line: { bottom: 820 } }, on = { vv: { top: 0, bottom: 500 }, line: { bottom: 490 }, field: box(440, { width: 260, height: 24, bottom: 464 }), send: box(438), back: box(12), typing: true, sideways: 0 };
const right = { calm, keys: on, long: on, after: { line: { bottom: 820 } } }, wrong = (o, k = 'keys') => judge({ ...right, [k]: { ...on, ...o } });

test('a line on the keys, with the field, Send and Back in sight, is right', () => { assert.deepEqual(judge(right), []); });
test('one that floats, goes under the keys, or loses a part is wrong', () => {
  assert.ok(wrong({ line: { bottom: 138 } }).some((w) => /stands 362px over the keys/.test(w)));
  assert.ok(wrong({ line: { bottom: 530 } }).some((w) => /30px under the keys/.test(w)));
  assert.ok(wrong({ vv: { top: 64, bottom: 500 } }).some((w) => /Back is out of sight/.test(w)));
  assert.ok(wrong({ send: box(438, { seen: false }) }, 'long').some((w) => /five lines written: Send is not what a touch/.test(w)));
  assert.ok(wrong({ send: box(438, { width: 30 }) }).some((w) => /less than a finger/.test(w)));
  assert.ok(wrong({ send: null }).some((w) => /Send is not there/.test(w)));
  assert.ok(wrong({ typing: false }).some((w) => /lost the keys/.test(w)));
  assert.ok(judge({ ...right, after: { line: { bottom: 700 } } }).some((w) => /did not return/.test(w)));
});
test('what measured nothing has not passed', () => {
  const src = readFileSync(new URL('./keyboard.mjs', import.meta.url), 'utf8');
  assert.match(src, /if \(!measured\) ok = false;/); assert.doesNotMatch(src, /SKIP/);
});
test('it is tried again where the pencil was not there yet, and gives up in the end', async () => {
  let n = 0; const page = { evaluate: async () => undefined, waitForTimeout: async () => undefined, waitForSelector: async () => undefined, click: async () => { if (++n < 3) throw new Error('Timeout'); } };
  assert.equal(await toTheLine(page), 3); n = -10; await assert.rejects(() => toTheLine(page, 2), /Timeout/);
});

test('it covers the 390x844 to 390x500 phone, two other phones and the iPhone Duo\'s inner display stood upright', () => {
  assert.ok(CLASSES.some((c) => c.width === 390 && c.height === 844 && c.keys === 500));
  assert.ok(CLASSES.some((c) => c.width === 669 && c.height === 951));
  assert.ok(CLASSES.length >= 4);
  assert.deepEqual(MODES.map((m) => m.name), ['safari', 'safari-panned', 'home-screen']);
});

test('the release runs it on staging and on hermes, in WebKit, as a job of its own (as a step of `iphone` it was cut off by that job\'s 20 minutes)', () => {
  const yml = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
  const job = /^  keyboard:\n([\s\S]*?)(?=^  [#\w]|(?![\s\S]))/m.exec(yml)?.[1] ?? '';
  assert.match(job, /needs: release/);
  assert.match(job, /for host in staging hermes/);
  assert.match(job, /node tools\/iphone\/keyboard\.mjs https:\/\/\$host\.tiffin\.club --engine webkit/);
  const iphone = /^  iphone:\n([\s\S]*?)(?=^  [#\w]|(?![\s\S]))/m.exec(yml)?.[1] ?? '';
  assert.doesNotMatch(iphone, /keyboard\.mjs/);
});

// Staging 12-22 (run 51071464203): the Lounge's first page drew 3D in software, no frame came for 5 s, and the press never found the button still.
test('the page under the line is a still one, on every scenario: what is measured is the line, not a Lounge work', async () => {
  const { STILL, isPage } = await import('./keyboard.mjs');
  for (const u of ['/play/pg_5k2f6n336k420z4g61', '/play/pg_5k2f6n336k420z4g61?tfsafe=56,0,84,20&v=1']) assert.ok(isPage(new URL(u, 'https://staging.tiffin.club')), u);
  for (const u of ['/', '/api/feed', '/play/pg_5k2f6n336k420z4g61/assets/cover.jpg', '/assets/app.js']) assert.ok(!isPage(new URL(u, 'https://staging.tiffin.club')), u);
  assert.doesNotMatch(STILL, /<script|<canvas|animation/);
  const src = readFileSync(new URL('./keyboard.mjs', import.meta.url), 'utf8');
  assert.ok(src.indexOf('ctx.route(isPage') > 0 && src.indexOf('ctx.route(isPage') < src.indexOf('await page.goto('));
});

test('the signed-out check and the iPhone classes keep the real Lounge: no page is stood in for there', () => {
  const src = readFileSync(new URL('./signed-out.mjs', import.meta.url), 'utf8');
  // The one route it has passes every call on, with the version of the app asked for.
  assert.equal(src.match(/\.route\(/g).length, 1);
  assert.doesNotMatch(src, /\.fulfill\(/);
});

test('it is measured on a work that takes words, and a host that shows none is said to have none', async () => {
  const of = (pages, may) => async (u) => ({ ok: () => true, status: () => 200, json: async () => (u.endsWith('/api/feed') ? { pages } : { may: may.includes(u.split('/').at(-2)) }) });
  assert.equal(await aWork(of([{ id: 't-shop' }, { id: 'pg_shut' }, { id: 'pg_open' }], ['pg_open']), ''), 'pg_open');
  assert.equal(await aWork(of([{ id: 't-shop' }, { id: 'weather' }], []), ''), null);
  await assert.rejects(aWork(async () => ({ ok: () => false, status: () => 500 }), ''), /answered 500/);
});
