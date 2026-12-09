// A browser's translation (Chrome, Safari) reaches the app's own page, never a page playing sandboxed with no origin.
// So the page's words are mirrored into the app, where the browser translates them, and come back into the page.
//   node tests/translate.e2e.mjs        (npm run e2e runs it too)
// A translation extension does one thing to the DOM: it rewrites text in place, often wrapped in <font>. That is
// what this test does to the mirror, in a real Chromium, with the real bridge inside a real sandboxed frame.
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright');
const { bridgeModule } = await import('../scripts/build-bridge.mjs');

const APP = 'https://app.test';
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const MIRROR = buildSync({ entryPoints: [new URL('../web/src/words.ts', import.meta.url).pathname], bundle: true, format: 'iife', globalName: 'Words', write: false }).outputFiles[0].text;
const SANDBOX = `sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src blob: data:; frame-ancestors ${APP}`;
const fail = (m) => { throw new Error(m); };

const PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>Tide</title><style>.gone{display:none}</style></head><body>
  <h1 id="a">Low tide, first light</h1>
  <p id="b">
    Next low tide
  </p>
  <p id="c" translate="no">Tide&nbsp;Co.</p>
  <p id="d" class="gone">Not shown</p>
  <p id="e">&lt;img src=x onerror=alert(1)&gt;</p>
  <p id="f"></p>
  <p id="g">one<br>two<br>three<br>four<br>five</p>
  <script>var x = "Not words";</script>
</body></html>`;

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext();
  await ctx.route(APP + '/', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="en"><body>
    <div class="words" aria-hidden="true"></div><iframe id="f" sandbox="allow-scripts allow-pointer-lock" src="/play/tide"></iframe>
    <script>${MIRROR}
      window.said = []; window.heard = 0;
      addEventListener('message', (e) => { if (e.data && e.data.tiffin === 'words') window.heard++; });
      Words.mirrorWords(document.querySelector('.words'), () => [document.getElementById('f').contentWindow]);
    </script></body></html>` }));
  await ctx.route(APP + '/play/tide', (r) => r.fulfill({ body: PAGE.replace('<head>', `<head><script>${BRIDGE}</script>`), headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } }));
  const app = await ctx.newPage();
  await app.goto(APP + '/');
  const inside = () => app.frames().find((f) => f.url().endsWith('/play/tide'));
  const mirror = () => app.evaluate(() => [...document.querySelectorAll('.words p')].map((p) => p.textContent));
  const shown = (id) => inside().evaluate((i) => document.getElementById(i).textContent, id);

  // 1. The page's visible words are in the app, as text and nothing else: not script, not what is hidden or marked not to translate.
  await app.waitForFunction(() => document.querySelectorAll('.words p').length >= 8, null, { timeout: 5000 });
  const words = await mirror();
  if (JSON.stringify(words) !== JSON.stringify(['Low tide, first light', 'Next low tide', '<img src=x onerror=alert(1)>', 'one', 'two', 'three', 'four', 'five']))
    fail('the mirror is not the visible words: ' + JSON.stringify(words));
  if (await app.evaluate(() => document.querySelectorAll('.words img').length)) fail('a page\'s words became markup in the app');
  if ((await app.evaluate(() => document.querySelector('.words section').lang)) !== 'ko') fail('the mirror does not carry the page\'s language');

  // 2. The browser translates the mirror (in place, wrapped in <font>, as Chrome does); the page shows the translation, spacing kept.
  await app.evaluate(() => {
    const [a, b] = document.querySelectorAll('.words p');
    a.firstChild.nodeValue = '썰물, 첫 빛';
    b.innerHTML = '<font style="vertical-align: inherit;"><font style="vertical-align: inherit;">다음 썰물</font></font>';
  });
  await inside().waitForFunction(() => document.getElementById('a').textContent === '썰물, 첫 빛', null, { timeout: 5000 });
  if ((await shown('b')) !== '\n    다음 썰물\n  ') fail('the translation did not keep the page\'s spacing: ' + JSON.stringify(await shown('b')));
  if ((await shown('c')) !== 'Tide Co.') fail('a part marked translate=no was changed');

  // 3. What the page does with its own words once translated is not undone, and the translation is not mirrored again.
  const heard = await app.evaluate(() => window.heard);
  await app.waitForTimeout(1200);
  if ((await app.evaluate(() => window.heard)) !== heard) fail('a translation came back to the app as new words');

  // 4. Turning the translation off (the browser puts the original back) puts the original back in the page.
  await app.evaluate(() => {
    const [a, b] = document.querySelectorAll('.words p');
    a.textContent = 'Low tide, first light'; b.textContent = 'Next low tide';
  });
  await inside().waitForFunction(() => document.getElementById('a').textContent === 'Low tide, first light', null, { timeout: 5000 });
  if ((await shown('b')) !== '\n    Next low tide\n  ') fail('the original did not come back to the page: ' + JSON.stringify(await shown('b')));

  // 5. Words the page changes itself reach the app, and an old translation never overwrites them.
  await app.evaluate(() => { const a = document.querySelector('.words p'); a.firstChild.nodeValue = '썰물, 첫 빛'; });
  await inside().waitForFunction(() => document.getElementById('a').textContent === '썰물, 첫 빛', null, { timeout: 5000 });
  await inside().evaluate(() => { document.getElementById('a').textContent = 'High tide, noon'; });
  await app.waitForFunction(() => document.querySelector('.words p').textContent === 'High tide, noon', null, { timeout: 5000 });
  await app.waitForTimeout(600);
  if ((await shown('a')) !== 'High tide, noon') fail('an old translation overwrote the page\'s new words: ' + (await shown('a')));

  // 6. A page that rewrites a word every frame is not mirrored (a translator would never keep up).
  await inside().evaluate(() => { let n = 0; setInterval(() => { document.getElementById('f').textContent = 'Tick ' + n++; }, 40); });
  await app.waitForTimeout(3200);
  if ((await mirror()).some((w) => /^Tick \d+$/.test(w))) fail('a text that changes every frame is in the mirror');

  // 7. A frame the app does not hold is not heard: only the pages it plays are mirrored.
  const before = (await mirror()).length;
  await app.evaluate(() => { const o = document.createElement('iframe'); o.srcdoc = '<script>parent.postMessage({tiffin:"words",words:[[1,"stranger"]]},"*")</script>'; document.body.append(o); });
  await app.waitForTimeout(500);
  if ((await mirror()).length !== before || (await mirror()).includes('stranger')) fail('a frame the app does not play was mirrored');
  console.log('translate e2e ok');
} finally {
  await browser.close();
}
