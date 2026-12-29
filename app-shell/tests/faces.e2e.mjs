// The faces of a person's AIs over the field (web/src/Faces.tsx): they come out of its glass as it draws out, the one it goes to first and
// largest; a finger that goes over them makes the one under it large, and the one it is let go on is the one.
//   vite build && node tests/faces.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const { ana, ben, sql, connect, put, done } = await two(8841);
try {
  sql(`INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_2', 'ChatGPT', '[]', 0);`);
  for (const p of [ana, ben]) {
    const app = p.app, faces = app.locator('.tk-picks > button'), names = () => faces.evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')));
    connect(p); sql(`INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${p.name}-2', 'refresh', id, 'c_2', ${Date.now() + 9e7} FROM people WHERE email = '${p.email}'`);
    const id = await put(p, 'Paper boats', work('Paper boats', '#1F4B5A', '#fff')); await p.play(id); const say = app.locator('.focus-say'); await say.waitFor(); await app.waitForTimeout(1200);
    await app.evaluate(() => { window.seen = []; const t = performance.now(), f = () => { const g = document.querySelector('.say-draws path'), b = document.querySelector('.tk-picks'); if (g && b) seen.push([g.getAttribute('d').split('Z').length - 1, [...b.querySelectorAll('button')].filter((e) => +getComputedStyle(e).opacity > .5).length]); if (performance.now() - t < 2500) requestAnimationFrame(f); }; f(); });
    await say.click(); await app.locator('.tk-picks').waitFor(); await app.waitForTimeout(900); await p.shot('1-faces');
    const seen = await app.evaluate(() => seen); check(seen.some(([n]) => n === 1) && seen.at(-1)[0] === 2, `one glass with the field, then two (${[...new Set(seen.map(([n]) => n))]})`); check(seen[0][1] < seen.at(-1)[1], 'and the faces come one after the other');
    const bar = await app.locator('.tk-bar').boundingBox(), drop = await app.locator('.tk-picks').boundingBox(), size = (await names()).length, mid = async (i) => { const b = await faces.nth(i).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    check(Math.abs(bar.y - drop.y - drop.height - 12) < 1 && Math.abs(bar.x + bar.width - drop.x - drop.width) < 1, 'it stands 12 px over the field, at its right end'); check(size === 4, `every AI has a face, connected or not (${await names()})`);
    const wide = await faces.evaluateAll((l) => l.map((e) => Math.round(e.querySelector('.by-ai').getBoundingClientRect().width))); check(wide.join() === '48,42,37,33', `from the largest (${wide})`); check(await faces.first().getAttribute('aria-pressed') === 'true', 'which is the one it goes to');
    const [, was] = await names(); await app.mouse.move(...await mid(0)); await app.mouse.down(); await app.mouse.move(...await mid(1), { steps: 6 }); await app.waitForTimeout(450);
    const big = await faces.nth(1).locator('.by-ai').evaluate((e) => e.getBoundingClientRect().width); check(Math.abs(big - 56) < 1.5, `under the finger it is large (${big})`); await p.shot('2-over'); await app.mouse.up();
    await until(async () => (await names())[0] === was, 'the one it was let go on is the one'); check(await app.locator('.tk-line textarea').evaluate((e) => e === document.activeElement), 'and the field keeps the keys'); await app.waitForTimeout(400); await p.shot('3-other');
    // By keys, and with something else to press over them.
    await faces.nth(1).focus(); await app.keyboard.press('Enter'); await until(async () => (await names())[0] !== was, 'a key picks as well');
    await put(p, 'Another', work('Another', '#7A3B2E', '#fff')); await app.keyboard.press('Escape'); await app.locator('.tk').waitFor({ state: 'detached' }); await app.reload(); await say.waitFor(); await app.waitForTimeout(1200); await say.click();
    const chip = app.locator('.tk-chip', { hasText: 'Put another work with it' }); await chip.waitFor(); await app.waitForTimeout(800); const c = await chip.boundingBox(), d = await app.locator('.tk-picks').boundingBox(); check(c.y + c.height <= d.y - 8, 'what can be said at once stands over the faces'); await p.shot('4-chips');
    await chip.click(); await app.locator('.tk-picks .seconds').waitFor(); check(true, 'and can be pressed'); check(!p.errors.length, 'nothing threw ' + p.errors.join(' '));
  }
} catch (e) { console.error(e.message); process.exitCode = 1; for (const p of [ana, ben]) await p.app.screenshot({ path: `${process.env.SHOTS ?? '/tmp'}/faces-fail-${p.name}.png` }).catch(() => {}); } finally { await done(); }
