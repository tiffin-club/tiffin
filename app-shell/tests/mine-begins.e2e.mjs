// Mine with nothing of the person's own: a work of the Lounge to make theirs from, what was made from it, and what they played.
//   npm run build && node tests/mine-begins.e2e.mjs
import { check, two, until, work } from './two.mjs';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const t = await two(Number(process.env.PORT ?? 8975)), { ana, ben, sql } = t;
try {
  const put = async (title) => (await ana.j('/api/pages', 'POST', { title, subject: title, color: '#22605a', html: work(title, '#22605a', '#fff'), assets: [{ name: 'front.png', base64: PNG }], cover: 'front.png' })).id;
  const ids = []; for (const n of ['Paper house', 'House in snow', 'Tide clock']) ids.push(await put(n));
  const [house, snow, tide] = ids, now = Date.now();
  ids.forEach((id, i) => sql(`UPDATE pages SET lounge_at = ${now + i * 1000}, link_gen = 1, remix_ok = 1${id === snow ? `, remixed_from = '${house}', remixed_version = 1` : ''} WHERE id = '${id}'`));
  {
    const p = ben.app; await p.evaluate((id) => localStorage.setItem('tiffin.today.read', JSON.stringify({ [id]: Date.now() })), tide);
    for (const size of [{ width: 390, height: 844 }, { width: 1100, height: 800 }]) {
      const at = `${size.width}: `; await p.setViewportSize(size); await p.goto(t.BASE + '/'); await p.getByRole('button', { name: 'Mine', exact: true }).first().click();
      const make = p.locator('.beg-make'); await make.waitFor(); const few = p.locator('.beg-line button'); await until(async () => (await few.count()) === 2, at + 'the work and what was made from it');
      check((await p.locator('.beg-of').innerText()).includes('Paper house') && await p.locator('.pile-back').count() === 1, at + 'it begins with the work most was made from, that behind it');
      check((await p.locator('section[aria-label="Played"] button').getAttribute('aria-label')) === 'Tide clock' && await p.locator('section[aria-label="Saved"]').count() === 0, at + 'Played is there, and no row with nothing in it');
      check(await p.locator('.mshelves').evaluate((e) => e.scrollWidth <= e.clientWidth), at + 'nothing goes past its side');
      if (size.width < 700) { await until(async () => (await p.locator('.covers > .ambient > *').count()) > 0, at + 'its light is the ground'); await p.waitForTimeout(1500); await ben.shot('begins'); }
      await few.nth(1).click(); check((await p.locator('.beg-of').innerText()).includes('House in snow') && await few.nth(1).getAttribute('aria-pressed') === 'true', at + 'another of them comes to the front');
      await make.click(); await until(async () => (await ben.stage())?.id === snow, at + 'that work plays'); await p.getByRole('textbox', { name: /^Say what to change in House in snow/ }).waitFor();
      check(true, at + 'and takes what they would change');
    }
  }
  {
    // Wide, it lies on the bench as one of theirs would, what was made from it under it, and Played in the shelf.
    const p = ben.app, box = (s) => p.locator(s).first().boundingBox().then((b) => [b.x, b.y, b.width, b.height].map(Math.round).join()); await p.setViewportSize({ width: 1440, height: 900 }); await p.goto(t.BASE + '/'); await p.getByRole('button', { name: 'Mine', exact: true }).first().click(); await p.locator('.beg-frame').waitFor(); await until(async () => await p.locator('.bench-row').count() === 1, 'what was made from it, under it'); await p.waitForTimeout(700);
    check(await box('.beg-frame') === '64,96,549,439', `framed on the bench: ${await box('.beg-frame')}`); const played = (await box('.beg-row button')).split(',').map(Number); check(played[0] === 677 && played[2] > 200, `Played beside it, with room around each: ${played}`); await ben.shot('bench-none');
    await p.locator('.bench-row').click(); check((await p.locator('.beg-of').innerText()).includes('House in snow'), 'one of them on the bench'); await p.locator('.bench-row').click(); check((await p.locator('.beg-of').innerText()).includes('Paper house'), 'pressed again, the first');
    await p.locator('.beg-make').click(); await until(async () => (await ben.stage())?.id === house, 'Make yours: it plays'); await p.getByRole('textbox', { name: /^Say what to change in Paper house/ }).waitFor();
  }
  const p = ben.app; await p.setViewportSize({ width: 390, height: 844 }); await ben.j('/api/pages', 'POST', { title: 'My first tide', subject: 'My first tide', color: '#0b2a3c', html: work('My first tide', '#0b2a3c', '#fff') });
  await p.goto(t.BASE + '/'); await p.getByRole('button', { name: 'Mine', exact: true }).first().click(); await p.locator('.pile[data-hero] .pile-play', { hasText: 'Play' }).waitFor();
  check(await p.locator('.beg-make').count() === 0 && await p.locator('section[aria-label="Played"]').count() === 1, 'a first work of their own stands in its place, with Played under it');
  await p.setViewportSize({ width: 1440, height: 900 }); await p.locator('.bench-frame').waitFor(); await p.waitForTimeout(700); check(await p.locator('.bench-shelf section[aria-label="Played"] button').count() === 1, 'wide, it lies on the bench, and Played stands in the shelf'); await ben.shot('bench-one');
  check(ben.errors.length === 0, `no error of its own ${ben.errors.join(' ')}`);
} finally { await t.done(); }
