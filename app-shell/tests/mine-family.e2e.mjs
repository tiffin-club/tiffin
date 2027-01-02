// A family of works in Mine, on a phone: one hand for the work and what came of it, the numbers of what opens under it, and Back to where it stood.
import { check, two } from './two.mjs';
const { BASE, ana, ben, sql, connect, done } = await two(8981);
const html = (t, h) => `<!doctype html><html lang=en><head><meta charset=utf-8><meta name=viewport content="width=device-width"><title>${t}</title></head><body style="margin:0;background:hsl(${h} 60% 40%)"><h1>${t}</h1></body></html>`;
const make = async (p, t, h) => { const r = await p.j('/api/pages', 'POST', { subject: t, title: t, color: '#1b2430', html: html(t, h) }); return r.id ?? r.page?.id; };
try {
  connect(ana); connect(ben); sql('UPDATE people SET changes_wait = 0');
  const from = (b, a, v) => sql(`UPDATE pages SET remixed_from='${a}', remixed_version=${v} WHERE id='${b}'`);
  const moth = await make(ana, 'Moth', 280), a = await make(ana, 'Night harbour', 220);
  for (const [i, w] of ['The moon stands lower', 'Warmer water'].entries()) await ana.ai('update_page', { id: a, html: html('Night harbour', 200 - i * 9), change_description: w, model: 'claude', thinking: 'high' });
  const b = await make(ben, 'Harbour in fog', 160); from(b, a, 2); const c = await make(ana, 'Fog, slower', 140); from(c, b, 1); const d = await make(ana, 'Red harbour', 350); from(d, a, 3);
  [a, b, c, d, moth].forEach((id, i) => sql(`UPDATE pages SET lounge_at=${Date.now() - i * 6e4}, link_gen=1 WHERE id='${id}'`));
  const { app } = ana, w = (n) => app.waitForTimeout(n); await app.goto(BASE + '/'); await w(3500); await app.keyboard.press('Escape'); await w(900);
  await app.locator('.tabs button', { hasText: 'Mine' }).click(); await app.locator('.pile').first().waitFor(); await w(1200);
  const names = await app.locator('.pile .pile-name b').allInnerTexts(); check(names.length === 2 && names[0] === 'Red harbour' && names[1] === 'Moth', `one hand a family, what changed last in front: ${names.join(', ')}`);
  const said = (await app.locator('.pile-n').first().evaluate((e) => e.firstChild.textContent)).trim(); check(said === '3 versions, 3 spin-offs', `its numbers: ${said}`);
  check(await app.locator('.pile-by').first().getAttribute('aria-label') === 'With Ben', 'and who else made one');
  const y = await app.locator('.pile').first().evaluate((e) => e.getBoundingClientRect().top); await app.locator('.pile-hand').first().click(); await app.locator('.tree[data-at="kin"]').waitFor(); await w(900);
  check((await app.locator('.tree .root .by').innerText()) === said, 'what opens says the same numbers'); check(await app.locator('.tree .kn').count() === 3, 'and has every one of them');
  check((await app.locator('.tree .kn b').allInnerTexts()).sort().join(', ') === 'Fog, slower, Harbour in fog, Red harbour', 'each by its name'); if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/mine-family.png` });
  await app.keyboard.press('Escape'); await app.locator('.tree').waitFor({ state: 'detached' }); await w(600); check(await app.locator('.pile').first().evaluate((e) => e.getBoundingClientRect().top) === y, 'Back: it stands where it stood'); check(!ana.errors.length, 'no errors');
} finally { await done(); }
