// The curtain with the keyboard up (owner 12-11): what tools/iphone/keyboard.mjs counts as right, and that the release runs it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLASSES, judge } from './keyboard.mjs';

const chip = (top, over = {}) => ({ top, bottom: top + 44, height: 44, seen: true, ...over });
const calm = { vh: 844, body: { height: 700 }, talk: { height: 556 }, compose: { height: 60 }, chips: [chip(500), chip(552), chip(552)] };
// 390x844 -> 390x500, as measured on the build before the fix (the curtain 10px short, the taps under the line) and after it.
const right = {
  vv: { top: 0, bottom: 500 }, body: { top: 0, bottom: 500 }, canopy: 0, edge: { 1: true, 195: true, 388: true },
  talk: { top: 56, bottom: 412, height: 356 }, compose: { top: 412, bottom: 472, height: 60 }, grip: { bottom: 496 },
  chips: [chip(300), chip(352), chip(352)], leak: [], sideways: 0, posture: 'compact', scene: 'hidden',
  // frames of the rise: where the visible area ended, where the curtain's body did, the talk's scroll
  rise: [{ vvH: 844, target: 844, bottom: 700, top: 0, win: true, scroll: 0 }, { vvH: 500, target: 500, bottom: 500, top: 0, win: true, scroll: 0 }, { vvH: 500, target: 500, bottom: 500, top: 0, win: true, scroll: 0 }],
  scrolled: { top: [chip(300), chip(352), chip(352)], end: [chip(300), chip(352), chip(352)] },
  after: { data: false, body: 700, canopy: 10 },
};

test('a curtain on the keys, its taps whole above the line, the talk alone giving way, is right', () => {
  assert.deepEqual(judge(calm, right), []);
});

test('a curtain 10px short of the keys, its canopy hanging under it, shows the page between', () => {
  const wrong = judge(calm, { ...right, body: { top: 0, bottom: 490 }, canopy: 10.1, edge: { 1: false, 195: false, 388: false } });
  assert.ok(wrong.some((w) => /10\.0px above the keys/.test(w)));
  assert.ok(wrong.some((w) => /canopy still hangs/.test(w)));
  assert.ok(wrong.some((w) => /keys' edge at x=1/.test(w)));
});

test('anything but the curtain reached between the visible top and the keys is the page showing through', () => {
  const wrong = judge(calm, { ...right, leak: ['3,497', '195,497'] });
  assert.ok(wrong.some((w) => /the page shows through at 3,497, 195,497/.test(w)));
});

test('taps scrolled out of the talk and under the line are cut', () => {
  const under = [chip(380), chip(432), chip(432)];
  const wrong = judge(calm, { ...right, chips: under.map((c) => ({ ...c, seen: false })), scrolled: { top: under, end: right.scrolled.end } });
  assert.ok(wrong.some((w) => /tap 1 is cut by the talk/.test(w)));
  assert.ok(wrong.some((w) => /tap 2 goes under the line/.test(w)));
  assert.ok(wrong.some((w) => /scrolled to the talk's top, tap 1/.test(w)));
});

test('the line or a tap changing size, or the talk not giving way, is wrong', () => {
  assert.ok(judge(calm, { ...right, compose: { top: 400, bottom: 484, height: 84 } }).some((w) => /the line changed height/.test(w)));
  assert.ok(judge(calm, { ...right, talk: { top: 56, bottom: 612, height: 556 } }).some((w) => /the talk did not give way/.test(w)));
  assert.ok(judge(calm, { ...right, chips: [chip(300, { height: 30 }), chip(352), chip(352)] }).some((w) => /tap 1 changed height/.test(w)));
});

test('a curtain that keeps holding the keyboard, or does not come back, is wrong', () => {
  assert.ok(judge(calm, { ...right, after: { data: true, body: 700, canopy: 10 } }).some((w) => /still holds the keyboard/.test(w)));
  assert.ok(judge(calm, { ...right, after: { data: false, body: 640, canopy: 0 } }).some((w) => /did not return/.test(w)));
});

test('a rise that carries the curtain down, stops short of the keys, or runs the talk through its history is wrong (the installed app, 12-12)', () => {
  const frame = (o) => ({ vvH: 500, target: 500, bottom: 500, top: 0, win: true, scroll: 0, ...o });
  const rise = (fs) => judge(calm, { ...right, rise: fs });
  assert.deepEqual(rise([frame({}), frame({})]), []);
  // carried with the height: the scroll moves while the body moves, and stops with it
  assert.deepEqual(rise([frame({ bottom: 700 }), frame({ bottom: 600, scroll: 80 }), frame({ scroll: 140 }), frame({ scroll: 140 }), frame({ scroll: 140 })]), []);
  assert.ok(rise([frame({ top: 300, bottom: 800 })]).some((w) => /carried 300px down/.test(w)));
  assert.ok(rise([frame({ bottom: 430 })]).some((w) => /70px short of them/.test(w)));
  assert.ok(rise([0, 40, 90, 150, 220, 260].map((scroll) => frame({ scroll }))).some((w) => /went on scrolling for 5 frames after the curtain had stopped/.test(w)));
  assert.ok(judge(calm, { ...right, scene: 'visible' }).some((w) => /the scene is visible while the keys are up/.test(w)));
  assert.deepEqual(judge(calm, { ...right, posture: 'roomy', scene: 'visible' }), []);
});

test('it covers the 390x844 to 390x500 phone, two other phones and the iPhone Duo\'s inner display stood upright', () => {
  assert.ok(CLASSES.some((c) => c.width === 390 && c.height === 844 && c.keys === 500));
  assert.ok(CLASSES.some((c) => c.width === 669 && c.height === 951));
  assert.ok(CLASSES.length >= 4);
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

// Staging 12-16 (#604): the opening mark lifted late, the app's marks stepped back before the press, and the wake strip took it.
test('waits for the opening mark to lift, then wakes the app, before it presses the talk', () => {
  const src = readFileSync(new URL('./keyboard.mjs', import.meta.url), 'utf8');
  const lifted = src.indexOf("waitForSelector('#opening', { state: 'detached'"), press = src.indexOf('await pressTalk(page)');
  const woke = src.indexOf("new PointerEvent('pointerdown'"), pressed = src.indexOf(`page.click('[aria-label="Connect your agents"]'`);
  assert.ok(lifted > 0 && lifted < press && woke > 0 && woke < pressed);
});

test('the talk is pressed again when the marks stepped back under the first press (WebKit, run 49809662387)', async () => {
  const { pressTalk } = await import('./keyboard.mjs');
  let clicks = 0, woken = 0;
  const page = {
    evaluate: async () => { woken++; },
    waitForTimeout: async () => undefined,
    click: async () => { clicks++; if (clicks < 3) throw new Error('page.click: Timeout 5000ms exceeded.'); },
  };
  assert.equal(await pressTalk(page), 3);
  assert.equal(woken, 3);
  clicks = -10;
  await assert.rejects(() => pressTalk(page, 2), /Timeout/);
});

// Staging 12-22 (run 51071464203): the Lounge's first page drew 3D in software, no frame came for 5 s, and the press never found the button still.
test('the page behind the curtain is a still one, on every scenario: what is measured is the curtain, not a Lounge work', async () => {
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
