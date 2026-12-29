// The copy the glass bends: a picture that comes late is in it as soon as it has come, with nothing else touched.
//   node tests/painter.e2e.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 200, height: 200 } }), errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const say = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) process.exitCode = 1; };
const RED = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#c02010"/></svg>')}`;
await page.setContent(`<body style="margin:0;background:#fff"><div style="width:200px;height:200px;background:url('${RED}') 0 0/200px 200px"></div></body>`);
await page.evaluate(readFileSync(new URL('../src/play/painter.client.js', import.meta.url), 'utf8'));
const at = await page.evaluate(async () => {
  const paint = window.__tiffinPainter(), mid = (c) => c && [...c[0].getContext('2d').getImageData(50, 50, 1, 1).data].slice(0, 3), was = mid(paint([[0, 0, 100, 100]]));
  await new Promise((r) => setTimeout(r, 400)); return { was, then: mid(paint([[0, 0, 100, 100]])), rest: paint([[0, 0, 100, 100]]) };
});
say(at.then?.[0] > 150 && at.then[1] < 60, `the picture is in the copy once it has come: ${JSON.stringify(at)}`);
say(at.rest === null, 'and then the copy rests');
say(!errors.length, `no error ${errors}`);
await browser.close();
