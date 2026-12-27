import { ROOT, OUT, HOME, chat, cards, APP_URI, launch, EAR, ear, page } from './lib.mjs';
const b = await launch(), view = cards(HOME).find((p) => p.uri === APP_URI);
for (const [kind, theme, size] of [['webaudio', 'light', [1200, 860]], ['audio', 'dark', [1200, 860]], ['video', 'light', [390, 844]], ['detached', 'dark', [390, 844]]]) {
  const ctx = await b.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, deviceScaleFactor: 1 });
  await ctx.addInitScript(EAR);
  await ctx.exposeFunction('tool', () => ({ structuredContent: page(kind) }));
  await ctx.route(HOME + '/**', (r) => r.fulfill({ status: 404, body: '' }));
  const pg = await ctx.newPage(); await pg.close();
  const c = await chat(ctx, view, { theme, maxHeight: 640, before: 'Make me a page of the tide where I grew up', after: 'It is in your Mine, private.', result: null });
  await c.page.mouse.click(5, 5); // the person has already pressed something in the chat, as they had to say a word
  await c.page.evaluate(() => window.give({ structuredContent: { page: 'pg_000000000001', title: 'Low tide' } }));
  await c.view.locator('#stage iframe.on').waitFor(); await c.page.waitForTimeout(1200);
  console.log(kind, theme, 'inline', JSON.stringify(await ear(c.view)));
  await c.page.screenshot({ path: `${OUT}/card-${kind}-${theme}-inline.png` });
  await c.view.getByRole('button', { name: 'Play Low tide' }).click(); await c.page.waitForTimeout(900);
  console.log(kind, theme, 'full', JSON.stringify(await ear(c.view)));
  await c.page.screenshot({ path: `${OUT}/card-${kind}-${theme}-full.png` });
  await ctx.close();
}
await b.close();
