// Up and down go along the works of the list a work was opened from, and Back puts the person where they were in it.
//   node tests/row.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8873), { ana, ben } = t;
try {
  const make = async (title) => (await ana.j('/api/pages', 'POST', { title, subject: title, color: '#23405a', html: work(title, '#23405a', '#fff') })).id;
  const ids = []; for (const name of ['First', 'Second', 'Third']) ids.push(await make(name));
  const a = ana.app, on = () => a.evaluate(() => document.querySelector('.reel .leaf[data-rel="0"] .card')?.getAttribute('aria-label') ?? null), cdp = await a.context().newCDPSession(a), phone = (a.viewportSize()?.width ?? 0) < 700;
  const turn = async (up) => {
    if (!phone) { await a.mouse.move(400, 400); await a.mouse.wheel(0, up ? 300 : -300); return a.waitForTimeout(900); }
    const y0 = up ? 600 : 300, send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y }] });
    await send('touchStart', y0); for (let i = 1; i <= 8; i++) { await send('touchMove', y0 + (up ? -36 : 36) * i); await a.waitForTimeout(16); } await send('touchEnd'); await a.waitForTimeout(900);
  };
  await a.goto(t.BASE + '/'); await a.locator('.tabs').getByText('Mine', { exact: true }).click(); await a.locator('.pile-play').waitFor();
  const list = await a.locator('.pile .pile-name b').allTextContents();
  await a.locator('.pile-play').click(); await until(async () => (await on()) === list[0], 'the first of them plays');
  await turn(true); await until(async () => (await on()) === list[1], 'up is the next of the list'); await ana.shot('next');
  await turn(true); await until(async () => (await on()) === list[2], 'and the next'); await turn(true); check((await on()) === list[2], 'the last one is the end');
  await turn(false); await until(async () => (await on()) === list[1], 'down is the one before');
  for (let i = 0; i < 3 && await on(); i++) { await a.keyboard.press('Escape'); await a.waitForTimeout(500); }
  check(!(await on()) && await a.locator('.pile-play').isVisible(), 'Back is Mine, where they were');
  check(!ana.errors.filter((e) => !/sandboxed/.test(e)).length, `no error in the app ${ana.errors}`); void ben; await t.done(); process.exit(0);
} catch (e) { console.error(e); await ana.shot('failed'); await t.done(); process.exit(1); }
