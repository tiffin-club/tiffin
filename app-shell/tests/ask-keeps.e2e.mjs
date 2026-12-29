// A work come to from the Lounge stays on the screen under the field to an AI, and plays on once that is closed, on a phone and at a desk:
// its frame is the card's own, lent to the reel (web/src/lent.ts), and the button that draws out into the field (web/src/grows.ts) leaves it be.
//   vite build && node tests/ask-keeps.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8896), { ana, ben, sql, BASE } = t;
try {
  for (const [n, c] of [['Harbour', '#22605a'], ['Lamp', '#b98a2f']]) { const { id } = await ana.j('/api/pages', 'POST', { title: n, subject: n, color: c, html: work(n, c, '#fff') }); sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1, remix_ok = 1 WHERE id = '${id}'`); }
  for (const [who, on] of [[ana, 'a phone'], [ben, 'a desk']]) {
    const p = who.app, name = on.slice(2); p.setDefaultTimeout(8000);
    const ask = p.locator('.focus-say:visible, .beside-talk > button:visible').first(), field = p.locator('.tk-bar');
    // How far the work on the stage has moved: it stands still where it does not play, and starts again where it was loaded anew.
    const moved = async (id) => { for (const f of p.frames()) if (f.url().includes(id)) { const at = await f.evaluate(() => [performance.timeOrigin, Number(document.querySelector('svg')?.getAnimations()[0]?.currentTime ?? 0)]).catch(() => null); if (at) return at; } return [0, 0]; };
    await p.goto(BASE + '/'); await until(() => p.locator('.card').count(), 'the Lounge'); await p.waitForTimeout(1200); await p.locator('.card').first().click(); await ask.waitFor(); await p.waitForTimeout(1500);
    const was = await until(() => who.stage(), `${on}: a work on the stage`); check(await p.locator('.card-live[data-lent]').count() === 1, `${on}: its frame is the card's own`); const [born] = await moved(was.id); await who.shot(`${name}-1-work`);
    for (const time of ['once', 'again']) {
      await ask.click(); await field.waitFor(); await p.waitForTimeout(900); await who.shot(`${name}-2-asked-${time}`);
      check((await who.stage())?.id === was.id, `${on}, ${time}: under the field the work is there`);
      await p.locator('.tk-back').click(); await field.waitFor({ state: 'detached' }); await p.waitForTimeout(900); await who.shot(`${name}-3-closed-${time}`);
      check((await who.stage())?.id === was.id, `${on}, ${time}: the field closed, it is there still`);
      const a = await moved(was.id); await p.waitForTimeout(400); const b = await moved(was.id); check(a[0] === born && b[1] > a[1], `${on}, ${time}: and plays on, never loaded anew`);
    }
    check(!who.errors.length, `${on}: no error in the app ${who.errors}`);
  }
  console.log('ask-keeps: ok'); await t.done(); process.exit(0);
} catch (e) { console.error(e); await Promise.all([ana, ben].map((x) => x.shot('failed'))); await t.done(); process.exit(1); }
