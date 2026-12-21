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
/** The audit's two sizes (12-21): a phone, and a laptop. */
export const SIZES = [{ ...PHONE, dpr: 3 }, { name: 'laptop', width: 1440, height: 900, dpr: 1 }];

/** What the Lounge must be signed out: it plays, nothing on it is locked, and its tab is the lit one. */
export function judgeLounge(s) {
  const wrong = [];
  if (s.shut) wrong.push('the Lounge shows a shut card');
  if (s.lit !== 'Lounge') wrong.push(`the lit tab is ${s.lit ?? 'none'}, not Lounge`);
  if (!s.playing) wrong.push('no Lounge page is on stage');
  if (s.signIns) wrong.push(`the Lounge offers ${s.signIns} sign-in(s)`);
  return wrong;
}

/** P0-3 (audit 12-21): what a Lounge page's link must be signed out: none of its calls to tiffin answered 4xx or 5xx. */
export function judgeCalls(failed) {
  return failed.map((f) => `${f.status} ${f.method} ${f.path}`);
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
  let failed = 0;
  const say = (name, wrong) => { console.log(`${wrong.length ? 'FAIL' : 'PASS'} ${name}`); for (const w of wrong) console.log(`  - ${w}`); failed += wrong.length ? 1 : 0; };
  const base = url.replace(/\/$/, '');
  for (const size of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr, hasTouch: size.width < 600, colorScheme: 'dark' });
    const page = await ctx.newPage();
    const bad = [];
    page.on('response', (r) => { const u = new URL(r.url()); if (u.origin === new URL(base).origin && u.pathname.startsWith('/api/pages/') && r.status() >= 400) bad.push({ status: r.status(), method: r.request().method(), path: u.pathname }); });
    if (out) mkdirSync(out, { recursive: true });
    const shot = async (name) => { if (out) await page.screenshot({ path: join(out, `${size.name}-${name}.png`) }); };
    const settle = async () => { await page.waitForTimeout(2500); };
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' }); await settle(); await shot('lounge');
    say(`the Lounge, signed out (${size.name})`, judgeLounge(await read(page)));
    await page.goto(`${base}/?p=${id}`, { waitUntil: 'domcontentloaded' }); await settle(); await shot('private-link');
    say(`a private page's link, signed out (${size.name})`, judgePrivate(await read(page)));
    await page.locator('.tabs button', { hasText: 'Lounge' }).click(); await settle(); await shot('private-link-then-lounge');
    say(`the Lounge tab from a private page's link (${size.name})`, judgeLounge(await read(page)));
    // Every Lounge page by its link, as the audit opened them (P0-3).
    // Only these calls count: the private link above answers 403 on purpose (NOT_PUBLIC), and that is the card it shows.
    bad.length = 0;
    const feed = await (await ctx.request.get(base + '/api/feed?tab=lounge')).json().catch(() => ({ pages: [] }));
    const ids = [...new Set((feed.pages ?? []).map((p) => p.id).filter((x) => /^pg_/.test(x)))];
    for (const [i, pid] of ids.entries()) {
      await page.goto(`${base}/?p=${pid}`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(3000);
      if (i === 0) await shot('lounge-page-link');
    }
    say(`${ids.length} Lounge pages by their links, signed out (${size.name})`, judgeCalls(bad));
    await ctx.close();
  }
  await browser.close();
  console.log(`SIGNED-OUT-CHECK: ${failed ? 'FAIL' : 'PASS'}`);
  return failed ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
