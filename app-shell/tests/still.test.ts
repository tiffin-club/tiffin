import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BARE_PLAYER } from '../../cside/box/still.mjs';

/*
 * watch_video's stills are pictures for a page (owner 12-21: C-Side brings real pictures into a tiffin). The watch page's
 * player draws its chrome over the clip (the progress bar, the buttons, the time): a still with it on is a screenshot of
 * YouTube, so it is hidden before the player is shot.
 */
const server = readFileSync(new URL('../../cside/box/server.mjs', import.meta.url), 'utf8');

describe('a clip\'s still is the clip, not the player', () => {
  it('hides the player\'s chrome and moves the pointer off it before the first still is shot', () => {
    const body = /async function stills\(page, o\) \{([\s\S]*?)\n\}/.exec(server)![1]!;
    const hidden = body.indexOf('addStyleTag({ content: BARE_PLAYER })'), off = body.indexOf('page.mouse.move(0, 0)'), shot = body.indexOf('video.screenshot(');
    expect(hidden).toBeGreaterThan(-1);
    expect(off).toBeGreaterThan(hidden);
    expect(shot).toBeGreaterThan(off);
    for (const c of ['.ytp-chrome-bottom', '.ytp-chrome-top', '.ytp-gradient-bottom', '.ytp-pause-overlay', '.ytp-watermark', '.ytp-caption-window-container']) expect(BARE_PLAYER).toContain(c);
  });

  it('asks the watch page for a large player, so a still fills a phone', () => {
    expect(readFileSync(new URL('../src/make/watch.ts', import.meta.url), 'utf8')).toMatch(/viewport: \{ width: 1920, height: 1080 \}/);
  });

  // On this machine's Chrome, where there is one: a player drawn like YouTube's, shot with and without the rule.
  const chrome = process.env.CHROMIUM_PATH ?? '/usr/bin/google-chrome';
  const runnable = existsSync(chrome) && existsSync(new URL('../../cside/box/node_modules/playwright-core', import.meta.url));
  it.skipIf(!runnable)('leaves no pixel of the chrome on the shot', async () => {
    const pw = new URL('../../cside/box/node_modules/playwright-core/index.mjs', import.meta.url).href;
    type Page = { setContent(h: string): Promise<void>; $(s: string): Promise<{ screenshot(o: object): Promise<Buffer> } | null>; evaluate(js: string): Promise<boolean>; addStyleTag(o: object): Promise<unknown> };
    const { chromium } = (await import(pw)) as { chromium: { launch(o: object): Promise<{ newPage(o: object): Promise<Page>; close(): Promise<void> }> } };
    const b = await chromium.launch({ executablePath: chrome });
    try {
      const page = await b.newPage({ viewport: { width: 640, height: 360 } });
      await page.setContent('<style>body{margin:0}#p{position:relative;width:640px;height:360px}video{width:640px;height:360px;background:#0a0;display:block}.ytp-chrome-bottom{position:absolute;left:0;right:0;bottom:0;height:48px;background:#f00}.ytp-gradient-top{position:absolute;left:0;right:0;top:0;height:40px;background:#f00}</style><div id="p"><video></video><div class="ytp-gradient-top"></div><div class="ytp-chrome-bottom"></div></div>');
      const red = async (): Promise<boolean> => {
        const png = await (await page.$('video'))!.screenshot({ type: 'png' });
        return page.evaluate(`(async function () {
          var img = new Image(); img.src = 'data:image/png;base64,${png.toString('base64')}'; await img.decode();
          var c = document.createElement('canvas'); c.width = img.width; c.height = img.height; var x = c.getContext('2d'); x.drawImage(img, 0, 0);
          var d = x.getImageData(0, 0, c.width, c.height).data;
          for (var i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 60) return true;
          return false;
        })()`);
      };
      expect(await red()).toBe(true);
      await page.addStyleTag({ content: BARE_PLAYER });
      expect(await red()).toBe(false);
    } finally { await b.close(); }
  }, 30_000);
});
