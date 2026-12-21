// Signed out on an iPhone, the Lounge and a private page's link, as a person with no session sees them (owner 12-21: on a
// private page's link the Lounge tab was lit over a locked card, "이게 로그인하라는 표시로 맞냐"). No stand-in: the real
// deployed bundle and API, with no cookie.
//   node tools/iphone/signed-out.mjs <url> --private <pg_id> [--engine chromium|webkit] [--out <dir>]
// Last line: SIGNED-OUT-CHECK: PASS|FAIL. Exit 0 pass, 1 a check failed, 2 usage.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PHONE = { name: 'iphone-16-pro', width: 390, height: 844 };

/** What the Lounge must be signed out: it plays, nothing on it is locked, and its tab is the lit one. */
export function judgeLounge(s) {
  const wrong = [];
  if (s.shut) wrong.push('the Lounge shows a shut card');
  if (s.lit !== 'Lounge') wrong.push(`the lit tab is ${s.lit ?? 'none'}, not Lounge`);
  if (!s.playing) wrong.push('no Lounge page is on stage');
  if (s.signIns) wrong.push(`the Lounge offers ${s.signIns} sign-in(s)`);
  return wrong;
}

/** What a private page's link must be signed out: its own face-down card, no tab lit, nothing of the Lounge behind, one sign-in. */
export function judgePrivate(s) {
  const wrong = [];
  if (s.shut !== 'private') wrong.push(`the stage is ${s.shut ? `shut as ${s.shut}` : 'not shut'}, not a private page's card`);
  if (s.lit) wrong.push(`the ${s.lit} tab is lit over it`);
  if (s.behind) wrong.push('a Lounge page shows behind it');
  if (s.signIns !== 1) wrong.push(`it offers ${s.signIns} sign-ins, not one`);
  return wrong;
}

async function read(page) {
  return page.evaluate(() => {
    const shut = document.querySelector('.shut');
    const lit = document.querySelector('.tabs button[aria-current]');
    const thumb = document.querySelector('.tabs .thumb');
    const behind = shut?.querySelector('.shut-behind');
    const bg = behind ? getComputedStyle(behind).backgroundImage : 'none';
    return {
      shut: shut ? shut.getAttribute('data-why') : null,
      lit: lit && thumb && getComputedStyle(thumb).opacity !== '0' ? lit.textContent : null,
      behind: bg !== 'none' && bg !== '',
      signIns: document.querySelectorAll('.locked-in').length,
      playing: !!document.querySelector('.face[data-face="lounge"][data-on] .slot, .face[data-face="lounge"][data-on] [role="region"]'),
    };
  });
}

async function main(argv) {
  const url = argv[0], at = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  const id = at('--private'), engine = at('--engine') ?? 'webkit', out = at('--out');
  if (!url || !/^pg_[a-z0-9]{12,32}$/.test(id ?? '')) { console.log('usage: signed-out.mjs <url> --private <pg_id> [--engine] [--out]'); return 2; }
  const require = createRequire(join(process.cwd(), 'package.json'));
  const pw = require('playwright-core');
  const browser = await pw[engine].launch();
  const ctx = await browser.newContext({ viewport: { width: PHONE.width, height: PHONE.height }, deviceScaleFactor: 3, isMobile: engine !== 'firefox' && engine !== 'webkit' ? true : undefined, hasTouch: true, colorScheme: 'dark' });
  const page = await ctx.newPage();
  if (out) mkdirSync(out, { recursive: true });
  const shot = async (name) => { if (out) await page.screenshot({ path: join(out, `${PHONE.name}-${name}.png`) }); };
  const settle = async () => { await page.waitForTimeout(2500); };
  let failed = 0;
  const say = (name, wrong) => { console.log(`${wrong.length ? 'FAIL' : 'PASS'} ${name}`); for (const w of wrong) console.log(`  - ${w}`); failed += wrong.length ? 1 : 0; };

  await page.goto(url, { waitUntil: 'domcontentloaded' }); await settle(); await shot('lounge');
  say('the Lounge, signed out', judgeLounge(await read(page)));
  await page.goto(`${url.replace(/\/$/, '')}/?p=${id}`, { waitUntil: 'domcontentloaded' }); await settle(); await shot('private-link');
  say("a private page's link, signed out", judgePrivate(await read(page)));
  await page.locator('.tabs button', { hasText: 'Lounge' }).click(); await settle(); await shot('private-link-then-lounge');
  say("the Lounge tab from a private page's link", judgeLounge(await read(page)));
  await browser.close();
  console.log(`SIGNED-OUT-CHECK: ${failed ? 'FAIL' : 'PASS'}`);
  return failed ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
